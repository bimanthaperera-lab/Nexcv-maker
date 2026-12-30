import type {
  AdminDeleteUserResponse,
  AdminResetQuotaResponse,
  AdminRevokeSessionsResponse,
  AdminUpdateUserInput,
  AdminUserListQuery,
  AdminUserQuotaSnapshot,
  AdminUserSummary,
  PaginationMeta,
} from '@nexcv/shared';

import type { CvRepository } from '../repositories/cvRepository.js';
import {
  getCurrentUtcMonthKey,
  type UsageQuotaRecord,
  type UsageQuotaRepository,
} from '../repositories/usageQuotaRepository.js';
import {
  toUserProfile,
  type StoredUserRecord,
  type UserRepository,
} from '../repositories/userRepository.js';
import { AppError } from '../utils/appError.js';
import { cleanupAllOwnedUserPhotos } from '../utils/uploadCleanup.js';

const MAX_LIST_LIMIT = 100;
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;

export interface AdminUsersServiceDeps {
  userRepo: UserRepository;
  cvRepo: CvRepository;
  usageQuotaRepo: UsageQuotaRepository;
  uploadDir?: string;
}

export interface ListAdminUsersResult {
  items: AdminUserSummary[];
  pagination: PaginationMeta;
}

function toQuotaSnapshot(
  monthKey: string,
  record?: UsageQuotaRecord,
): AdminUserQuotaSnapshot {
  return {
    monthKey,
    pdfExportCount: record?.pdfExportCount ?? 0,
    aiSummaryCount: record?.aiSummaryCount ?? 0,
    aiBulletsCount: record?.aiBulletsCount ?? 0,
  };
}

function toAdminUserSummary(
  user: StoredUserRecord,
  cvCount: number,
  monthKey: string,
  quota?: UsageQuotaRecord,
): AdminUserSummary {
  return {
    ...toUserProfile(user),
    cvCount,
    currentMonthQuota: toQuotaSnapshot(monthKey, quota),
  };
}

export class AdminUsersService {
  private readonly userRepo: UserRepository;
  private readonly cvRepo: CvRepository;
  private readonly usageQuotaRepo: UsageQuotaRepository;
  private readonly uploadDir: string | undefined;

  constructor(deps: AdminUsersServiceDeps) {
    this.userRepo = deps.userRepo;
    this.cvRepo = deps.cvRepo;
    this.usageQuotaRepo = deps.usageQuotaRepo;
    this.uploadDir = deps.uploadDir;
  }

  async listUsers(query: AdminUserListQuery): Promise<ListAdminUsersResult> {
    const page = Math.max(1, Math.floor(query.page || DEFAULT_PAGE));
    const pageSize = Math.min(
      MAX_LIST_LIMIT,
      Math.max(1, Math.floor(query.limit || DEFAULT_LIMIT)),
    );
    const monthKey = getCurrentUtcMonthKey();

    const { items: users, totalItems } = await this.userRepo.listAdminUsers({
      ...query,
      page,
      limit: pageSize,
    });

    const userIds = users.map((user) => user.id);
    const [cvCounts, quotas] =
      userIds.length > 0
        ? await Promise.all([
            this.cvRepo.countByUserIds(userIds),
            this.usageQuotaRepo.findByUserIdsAndMonth(userIds, monthKey),
          ])
        : [{}, {}];

    const items = users.map((user) =>
      toAdminUserSummary(user, cvCounts[user.id] ?? 0, monthKey, quotas[user.id]),
    );

    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / pageSize);

    return {
      items,
      pagination: {
        page,
        pageSize,
        totalItems,
        totalPages,
      },
    };
  }

  async updateUser(
    actorId: string,
    targetId: string,
    input: AdminUpdateUserInput,
  ): Promise<AdminUserSummary> {
    const target = await this.requireTargetUser(targetId);

    if (actorId === target.id && input.role === 'user') {
      throw new AppError(
        400,
        'BAD_REQUEST',
        'You cannot demote your own administrator account',
      );
    }

    if (target.role === 'admin' && !target.isSuspended && input.role === 'user') {
      const activeAdmins = await this.userRepo.countActiveAdmins();
      if (activeAdmins <= 1) {
        throw new AppError(
          400,
          'BAD_REQUEST',
          'Cannot demote the last active administrator',
        );
      }
    }

    const updated = await this.userRepo.updateRoleAndPlan(target.id, input);
    if (!updated) {
      throw new AppError(404, 'NOT_FOUND', 'User not found');
    }

    return this.enrichUser(updated);
  }

  async setUserSuspended(
    actorId: string,
    targetId: string,
    suspended: boolean,
  ): Promise<AdminUserSummary> {
    const target = await this.requireTargetUser(targetId);

    if (actorId === target.id && suspended) {
      throw new AppError(400, 'BAD_REQUEST', 'You cannot suspend your own account');
    }

    if (target.role === 'admin' && !target.isSuspended && suspended) {
      const activeAdmins = await this.userRepo.countActiveAdmins();
      if (activeAdmins <= 1) {
        throw new AppError(
          400,
          'BAD_REQUEST',
          'Cannot suspend the last active administrator',
        );
      }
    }

    const updated = await this.userRepo.setSuspended(target.id, suspended);
    if (!updated) {
      throw new AppError(404, 'NOT_FOUND', 'User not found');
    }

    return this.enrichUser(updated);
  }

  async revokeUserSessions(targetId: string): Promise<AdminRevokeSessionsResponse> {
    const target = await this.requireTargetUser(targetId);
    const tokenVersion = await this.userRepo.incrementTokenVersion(target.id);
    if (tokenVersion === null) {
      throw new AppError(404, 'NOT_FOUND', 'User not found');
    }

    return {
      userId: target.id,
      revoked: true,
      tokenVersion,
    };
  }

  async resetUserMonthlyQuota(targetId: string): Promise<AdminResetQuotaResponse> {
    const target = await this.requireTargetUser(targetId);
    const monthKey = getCurrentUtcMonthKey();
    const record = await this.usageQuotaRepo.resetUserMonthQuota(target.id, monthKey);

    return {
      userId: target.id,
      quota: toQuotaSnapshot(monthKey, record),
    };
  }

  async deleteUser(actorId: string, targetId: string): Promise<AdminDeleteUserResponse> {
    const target = await this.requireTargetUser(targetId);

    if (actorId === target.id) {
      throw new AppError(400, 'BAD_REQUEST', 'You cannot delete your own account');
    }

    if (target.role === 'admin' && !target.isSuspended) {
      const activeAdmins = await this.userRepo.countActiveAdmins();
      if (activeAdmins <= 1) {
        throw new AppError(
          400,
          'BAD_REQUEST',
          'Cannot delete the last active administrator',
        );
      }
    }

    if (!target.isSuspended) {
      throw new AppError(
        400,
        'BAD_REQUEST',
        'Suspend this account before deleting it permanently',
      );
    }

    const photoUrls = await this.cvRepo.findPhotoUrlsByUserId(target.id);

    const deleted = await this.userRepo.deleteById(target.id);
    if (!deleted) {
      throw new AppError(404, 'NOT_FOUND', 'User not found');
    }

    const [deletedCvsCount, deletedQuotasCount] = await Promise.all([
      this.cvRepo.deleteManyByUserId(target.id),
      this.usageQuotaRepo.deleteManyByUserId(target.id),
    ]);

    if (this.uploadDir) {
      try {
        await cleanupAllOwnedUserPhotos(
          this.uploadDir,
          target.id,
          photoUrls,
          this.cvRepo,
        );
      } catch (error) {
        const code =
          typeof error === 'object' && error !== null && 'code' in error
            ? String((error as { code?: unknown }).code)
            : 'UNKNOWN';
        console.warn('[adminUsersService] Post-delete photo cleanup failed', {
          code,
        });
      }
    }

    return {
      deleted: true,
      userId: target.id,
      deletedCvsCount,
      deletedQuotasCount,
    };
  }

  private async requireTargetUser(targetId: string): Promise<StoredUserRecord> {
    if (!this.userRepo.isValidId(targetId)) {
      throw new AppError(400, 'BAD_REQUEST', 'Invalid user ID');
    }
    const target = await this.userRepo.findById(targetId);
    if (!target) {
      throw new AppError(404, 'NOT_FOUND', 'User not found');
    }
    return target;
  }

  private async enrichUser(user: StoredUserRecord): Promise<AdminUserSummary> {
    const monthKey = getCurrentUtcMonthKey();
    const [cvCounts, quotas] = await Promise.all([
      this.cvRepo.countByUserIds([user.id]),
      this.usageQuotaRepo.findByUserIdsAndMonth([user.id], monthKey),
    ]);
    return toAdminUserSummary(user, cvCounts[user.id] ?? 0, monthKey, quotas[user.id]);
  }
}
