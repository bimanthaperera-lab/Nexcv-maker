import type {
  LoginInput,
  LogoutAllResponse,
  RegisterInput,
  UserProfile,
} from '@nexcv/shared';
import bcrypt from 'bcryptjs';

import type { Env } from '../config/env.js';
import {
  toUserProfile,
  type StoredUserRecord,
  type UserRepository,
} from '../repositories/userRepository.js';
import { AppError } from '../utils/appError.js';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt.js';

export interface AuthSessionResult {
  user: UserProfile;
  accessToken: string;
  refreshToken: string;
}

const PROD_BCRYPT_ROUNDS = 12;
const TEST_BCRYPT_ROUNDS = 4;

export class AuthService {
  private readonly userRepo: UserRepository;
  private readonly env: Env;
  private readonly bcryptRounds: number;

  constructor(userRepo: UserRepository, env: Env) {
    this.userRepo = userRepo;
    this.env = env;
    this.bcryptRounds =
      env.NODE_ENV === 'test' ? TEST_BCRYPT_ROUNDS : PROD_BCRYPT_ROUNDS;
  }

  async register(input: RegisterInput): Promise<AuthSessionResult> {
    const email = input.email.trim().toLowerCase();
    const existing = await this.userRepo.findByEmail(email);
    if (existing) {
      throw new AppError(409, 'CONFLICT', 'An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, this.bcryptRounds);
    const created = await this.userRepo.create({
      name: input.name.trim(),
      email,
      passwordHash,
      plan: 'free',
      role: 'user',
    });

    return this.buildSession(created);
  }

  async login(input: LoginInput): Promise<AuthSessionResult> {
    const email = input.email.trim().toLowerCase();
    const user = await this.userRepo.findByEmail(email);
    if (!user || !user.passwordHash) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid email or password');
    }

    const passwordValid = await bcrypt.compare(input.password, user.passwordHash);
    if (!passwordValid) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid email or password');
    }

    if (user.isSuspended) {
      throw new AppError(403, 'FORBIDDEN', 'Account suspended');
    }

    return this.buildSession(user);
  }

  async refresh(refreshToken: string | undefined): Promise<AuthSessionResult> {
    if (!refreshToken || refreshToken.trim().length === 0) {
      throw new AppError(401, 'UNAUTHORIZED', 'Refresh token is required');
    }

    const payload = verifyRefreshToken(refreshToken, this.env);
    const rotated = await this.userRepo.rotateTokenVersionIfMatches(
      payload.userId,
      payload.tokenVersion,
    );

    if (!rotated) {
      const existing = await this.userRepo.findById(payload.userId);
      if (existing?.isSuspended) {
        throw new AppError(403, 'FORBIDDEN', 'Account suspended');
      }
      throw new AppError(401, 'UNAUTHORIZED', 'Session has expired or been revoked');
    }

    return this.buildSession(rotated);
  }

  async logout(options: { userId?: string; refreshToken?: string }): Promise<void> {
    let targetUserId = options.userId;

    if (!targetUserId && options.refreshToken) {
      try {
        const payload = verifyRefreshToken(options.refreshToken, this.env);
        targetUserId = payload.userId;
      } catch {
        // Ignore invalid/expired token on logout; cookies will still be cleared
      }
    }

    if (targetUserId) {
      await this.userRepo.incrementTokenVersion(targetUserId);
    }
  }

  async logoutAll(userId: string): Promise<LogoutAllResponse> {
    const updatedVersion = await this.userRepo.incrementTokenVersion(userId);
    if (updatedVersion === null) {
      throw new AppError(401, 'UNAUTHORIZED', 'User account no longer exists');
    }

    return {
      loggedOut: true,
      revokedAllSessions: true,
    };
  }

  async getCurrentUser(userId: string): Promise<UserProfile> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'User account no longer exists');
    }
    if (user.isSuspended) {
      throw new AppError(403, 'FORBIDDEN', 'Account suspended');
    }
    return toUserProfile(user);
  }

  private buildSession(record: StoredUserRecord): AuthSessionResult {
    const accessToken = signAccessToken(
      {
        id: record.id,
        role: record.role,
        plan: record.plan,
        tv: record.tokenVersion,
      },
      this.env,
    );
    const refreshToken = signRefreshToken(record.id, record.tokenVersion, this.env);
    return {
      user: toUserProfile(record),
      accessToken,
      refreshToken,
    };
  }
}
