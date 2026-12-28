import {
  PLAN_MONTHLY_LIMITS,
  type AccountQuotaSummaryResponse,
  type ChangePasswordInput,
  type DeleteAccountInput,
  type DeleteAccountResponse,
  type UpdateAccountInput,
  type UpdateAccountResponse,
  type UserProfile,
} from '@nexcv/shared';
import bcrypt from 'bcryptjs';

import type { Env } from '../config/env.js';
import type { CvRepository } from '../repositories/cvRepository.js';
import {
  getCurrentUtcMonthKey,
  type UsageQuotaRepository,
} from '../repositories/usageQuotaRepository.js';
import { toUserProfile, type UserRepository } from '../repositories/userRepository.js';
import { AppError } from '../utils/appError.js';
import { signAccessToken, signRefreshToken } from '../utils/jwt.js';
import { cleanupAllOwnedUserPhotos } from '../utils/uploadCleanup.js';

const PROD_BCRYPT_ROUNDS = 12;
const TEST_BCRYPT_ROUNDS = 4;

export interface ChangePasswordResult {
  user: UserProfile;
  accessToken: string;
  refreshToken: string;
}

export interface AccountServiceDeps {
  userRepo: UserRepository;
  cvRepo?: CvRepository;
  usageQuotaRepo: UsageQuotaRepository;
  env?: Env;
}

export class AccountService {
  private readonly userRepo: UserRepository;
  private readonly cvRepo: CvRepository | undefined;
  private readonly usageQuotaRepo: UsageQuotaRepository;
  private readonly env: Env | undefined;

  constructor(deps: AccountServiceDeps) {
    this.userRepo = deps.userRepo;
    this.cvRepo = deps.cvRepo;
    this.usageQuotaRepo = deps.usageQuotaRepo;
    this.env = deps.env;
  }

  async getAccountSummary(userId: string): Promise<AccountQuotaSummaryResponse> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'User account no longer exists');
    }
    if (user.isSuspended) {
      throw new AppError(403, 'FORBIDDEN', 'Account suspended');
    }

    const monthKey = getCurrentUtcMonthKey();
    const quotas = await this.usageQuotaRepo.findByUserIdsAndMonth([user.id], monthKey);
    const quota = quotas[user.id];

    return {
      user: toUserProfile(user),
      quota: {
        monthKey,
        pdfExportCount: quota?.pdfExportCount ?? 0,
        aiSummaryCount: quota?.aiSummaryCount ?? 0,
        aiBulletsCount: quota?.aiBulletsCount ?? 0,
        limits: { ...PLAN_MONTHLY_LIMITS[user.plan] },
      },
    };
  }

  async updateDisplayName(
    userId: string,
    input: UpdateAccountInput,
  ): Promise<UpdateAccountResponse> {
    const updated = await this.userRepo.updateName(userId, input.name.trim());
    if (!updated) {
      throw new AppError(401, 'UNAUTHORIZED', 'User account no longer exists');
    }

    return {
      user: toUserProfile(updated),
    };
  }

  async changePassword(
    userId: string,
    input: ChangePasswordInput,
  ): Promise<ChangePasswordResult> {
    if (!this.env) {
      throw new Error('AccountService requires env to change password');
    }

    const user = await this.userRepo.findByIdWithPassword(userId);
    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'User account no longer exists');
    }
    if (user.isSuspended) {
      throw new AppError(403, 'FORBIDDEN', 'Account suspended');
    }

    const passwordMatches =
      Boolean(user.passwordHash) &&
      (await bcrypt.compare(input.currentPassword, user.passwordHash));
    if (!passwordMatches) {
      throw new AppError(400, 'BAD_REQUEST', 'Current password is incorrect');
    }

    const rounds =
      this.env.NODE_ENV === 'test' ? TEST_BCRYPT_ROUNDS : PROD_BCRYPT_ROUNDS;
    const newHash = await bcrypt.hash(input.newPassword, rounds);

    const updated = await this.userRepo.updatePasswordAndIncrementTokenVersion(
      userId,
      newHash,
    );
    if (!updated) {
      throw new AppError(401, 'UNAUTHORIZED', 'User account no longer exists');
    }

    const accessToken = signAccessToken(
      {
        id: updated.id,
        role: updated.role,
        plan: updated.plan,
        tv: updated.tokenVersion,
      },
      this.env,
    );
    const refreshToken = signRefreshToken(updated.id, updated.tokenVersion, this.env);

    return {
      user: toUserProfile(updated),
      accessToken,
      refreshToken,
    };
  }

  async deleteAccount(
    userId: string,
    input: DeleteAccountInput,
  ): Promise<DeleteAccountResponse> {
    if (!this.cvRepo || !this.env) {
      throw new Error('AccountService requires cvRepo and env to delete account');
    }

    const user = await this.userRepo.findByIdWithPassword(userId);
    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'User account no longer exists');
    }
    if (user.isSuspended) {
      throw new AppError(403, 'FORBIDDEN', 'Account suspended');
    }

    const passwordMatches =
      Boolean(user.passwordHash) && (await bcrypt.compare(input.password, user.passwordHash));
    if (!passwordMatches) {
      throw new AppError(400, 'BAD_REQUEST', 'Current password is incorrect');
    }

    if (user.role === 'admin' && !user.isSuspended) {
      const activeAdmins = await this.userRepo.countActiveAdmins();
      if (activeAdmins <= 1) {
        throw new AppError(400, 'BAD_REQUEST', 'Cannot delete the last active admin account');
      }
    }

    const photoUrls = await this.cvRepo.findPhotoUrlsByUserId(userId);
    const deleted = await this.userRepo.deleteById(userId);
    if (!deleted) {
      throw new AppError(401, 'UNAUTHORIZED', 'User account no longer exists');
    }

    const [deletedCvsCount, deletedQuotasCount] = await Promise.all([
      this.cvRepo.deleteManyByUserId(userId),
      this.usageQuotaRepo.deleteManyByUserId(userId),
    ]);

    let deletedPhotoFilesCount = 0;
    try {
      deletedPhotoFilesCount = await cleanupAllOwnedUserPhotos(
        this.env.UPLOAD_DIR,
        userId,
        photoUrls,
        this.cvRepo,
      );
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : 'UNKNOWN';
      console.warn('[accountService] Post-delete photo cleanup failed', { code });
    }

    return {
      deleted: true,
      userId,
      deletedCvsCount,
      deletedQuotasCount,
      deletedPhotoFilesCount,
    };
  }
}
