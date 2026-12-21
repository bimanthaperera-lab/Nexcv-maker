import type { AdminUserListQuery, UserProfile } from '@nexcv/shared';
import { Types } from 'mongoose';

import { UserModel, type UserDoc, type UserPlan, type UserRole } from '../models/User.js';

const OBJECT_ID_HEX_REGEX = /^[0-9a-fA-F]{24}$/;
const MAX_LIST_LIMIT = 100;
const MAX_SEARCH_LENGTH = 120;

export interface StoredUserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  plan: UserPlan;
  role: UserRole;
  isSuspended: boolean;
  tokenVersion: number;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUserRecordInput {
  name: string;
  email: string;
  passwordHash: string;
  plan: UserPlan;
  role: UserRole;
}

export interface AdminUserListResult {
  items: StoredUserRecord[];
  totalItems: number;
}

export interface AdminUserStats {
  total: number;
  active: number;
  suspended: number;
  admins: number;
  freePlan: number;
  proPlan: number;
}

export interface UpdateUserRoleAndPlanInput {
  role?: UserRole;
  plan?: UserPlan;
}

export interface UserRepository {
  isValidId(id: string): boolean;
  findByEmail(email: string): Promise<StoredUserRecord | null>;
  findById(id: string): Promise<StoredUserRecord | null>;
  findByIdWithPassword(id: string): Promise<StoredUserRecord | null>;
  create(input: CreateUserRecordInput): Promise<StoredUserRecord>;
  incrementTokenVersion(id: string): Promise<number | null>;
  rotateTokenVersionIfMatches(
    id: string,
    expectedVersion: number,
  ): Promise<StoredUserRecord | null>;
  listAdminUsers(query: AdminUserListQuery): Promise<AdminUserListResult>;
  countStats(): Promise<AdminUserStats>;
  listRecentSignups(limit: number): Promise<StoredUserRecord[]>;
  countActiveAdmins(): Promise<number>;
  updateName(id: string, name: string): Promise<StoredUserRecord | null>;
  updatePasswordAndIncrementTokenVersion(
    id: string,
    passwordHash: string,
  ): Promise<StoredUserRecord | null>;
  updateRoleAndPlan(
    id: string,
    patch: UpdateUserRoleAndPlanInput,
  ): Promise<StoredUserRecord | null>;
  setSuspended(id: string, suspended: boolean): Promise<StoredUserRecord | null>;
  deleteById(id: string): Promise<boolean>;
}

interface UserStatsAggRow {
  total: number;
  suspended: number;
  admins: number;
  freePlan: number;
  proPlan: number;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toRecord(doc: UserDoc): StoredUserRecord {
  return {
    id: String(doc._id),
    name: doc.name,
    email: doc.email,
    passwordHash: doc.passwordHash ?? '',
    plan: doc.plan,
    role: doc.role,
    isSuspended: Boolean(doc.isSuspended ?? false),
    tokenVersion: doc.tokenVersion,
    avatarUrl: doc.avatarUrl ?? null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function toUserProfile(
  record: Omit<StoredUserRecord, 'isSuspended'> & { isSuspended?: boolean },
): UserProfile {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    plan: record.plan,
    role: record.role,
    isSuspended: Boolean(record.isSuspended ?? false),
    avatarUrl: record.avatarUrl,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export class MongooseUserRepository implements UserRepository {
  isValidId(id: string): boolean {
    return Types.ObjectId.isValid(id) && OBJECT_ID_HEX_REGEX.test(id);
  }

  async findByEmail(email: string): Promise<StoredUserRecord | null> {
    const doc = await UserModel.findOne({ email: email.toLowerCase() }).select('+passwordHash');
    return doc ? toRecord(doc) : null;
  }

  async findById(id: string): Promise<StoredUserRecord | null> {
    if (!this.isValidId(id)) {
      return null;
    }
    const doc = await UserModel.findById(id);
    return doc ? toRecord(doc) : null;
  }

  async findByIdWithPassword(id: string): Promise<StoredUserRecord | null> {
    if (!this.isValidId(id)) {
      return null;
    }
    const doc = await UserModel.findById(id).select('+passwordHash');
    return doc ? toRecord(doc) : null;
  }

  async create(input: CreateUserRecordInput): Promise<StoredUserRecord> {
    const doc = await UserModel.create({
      name: input.name,
      email: input.email.toLowerCase(),
      passwordHash: input.passwordHash,
      plan: input.plan,
      role: input.role,
      isSuspended: false,
      tokenVersion: 0,
      avatarUrl: null,
    });
    return toRecord(doc);
  }

  async incrementTokenVersion(id: string): Promise<number | null> {
    if (!this.isValidId(id)) {
      return null;
    }
    const doc = await UserModel.findByIdAndUpdate(
      id,
      { $inc: { tokenVersion: 1 } },
      { new: true },
    );
    return doc ? doc.tokenVersion : null;
  }

  async rotateTokenVersionIfMatches(
    id: string,
    expectedVersion: number,
  ): Promise<StoredUserRecord | null> {
    if (!this.isValidId(id)) {
      return null;
    }
    const doc = await UserModel.findOneAndUpdate(
      { _id: id, tokenVersion: expectedVersion, isSuspended: { $ne: true } },
      { $inc: { tokenVersion: 1 } },
      { new: true },
    );
    return doc ? toRecord(doc) : null;
  }

  async listAdminUsers(query: AdminUserListQuery): Promise<AdminUserListResult> {
    const filter: Record<string, unknown> = {};
    if (query.role) {
      filter.role = query.role;
    }
    if (query.plan) {
      filter.plan = query.plan;
    }
    if (query.status === 'active') {
      filter.isSuspended = { $ne: true };
    } else if (query.status === 'suspended') {
      filter.isSuspended = true;
    }

    const trimmedSearch = query.search?.trim().slice(0, MAX_SEARCH_LENGTH);
    if (trimmedSearch) {
      const searchRegex = new RegExp(escapeRegex(trimmedSearch), 'i');
      filter.$or = [{ name: searchRegex }, { email: searchRegex }];
    }

    const page = Math.max(1, Math.floor(query.page || 1));
    const limit = Math.min(MAX_LIST_LIMIT, Math.max(1, Math.floor(query.limit || 20)));
    const skip = (page - 1) * limit;

    const [docs, totalItems] = await Promise.all([
      UserModel.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit),
      UserModel.countDocuments(filter),
    ]);

    return {
      items: docs.map(toRecord),
      totalItems,
    };
  }

  async countStats(): Promise<AdminUserStats> {
    const [row] = await UserModel.aggregate<UserStatsAggRow>([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          suspended: { $sum: { $cond: [{ $eq: ['$isSuspended', true] }, 1, 0] } },
          admins: { $sum: { $cond: [{ $eq: ['$role', 'admin'] }, 1, 0] } },
          freePlan: { $sum: { $cond: [{ $eq: ['$plan', 'free'] }, 1, 0] } },
          proPlan: { $sum: { $cond: [{ $eq: ['$plan', 'pro'] }, 1, 0] } },
        },
      },
    ]);

    const total = row?.total ?? 0;
    const suspended = row?.suspended ?? 0;
    return {
      total,
      active: total - suspended,
      suspended,
      admins: row?.admins ?? 0,
      freePlan: row?.freePlan ?? 0,
      proPlan: row?.proPlan ?? 0,
    };
  }

  async listRecentSignups(limit: number): Promise<StoredUserRecord[]> {
    const safeLimit = Math.min(MAX_LIST_LIMIT, Math.max(1, Math.floor(limit)));
    const docs = await UserModel.find({})
      .sort({ createdAt: -1, _id: -1 })
      .limit(safeLimit);
    return docs.map(toRecord);
  }

  async countActiveAdmins(): Promise<number> {
    return UserModel.countDocuments({ role: 'admin', isSuspended: { $ne: true } });
  }

  async updateName(id: string, name: string): Promise<StoredUserRecord | null> {
    if (!this.isValidId(id)) {
      return null;
    }
    const doc = await UserModel.findByIdAndUpdate(
      id,
      { $set: { name } },
      { new: true, runValidators: true },
    );
    return doc ? toRecord(doc) : null;
  }

  async updatePasswordAndIncrementTokenVersion(
    id: string,
    passwordHash: string,
  ): Promise<StoredUserRecord | null> {
    if (!this.isValidId(id)) {
      return null;
    }
    const doc = await UserModel.findByIdAndUpdate(
      id,
      { $set: { passwordHash }, $inc: { tokenVersion: 1 } },
      { new: true, runValidators: true },
    );
    return doc ? toRecord(doc) : null;
  }

  async updateRoleAndPlan(
    id: string,
    patch: UpdateUserRoleAndPlanInput,
  ): Promise<StoredUserRecord | null> {
    if (!this.isValidId(id)) {
      return null;
    }

    const updateDoc: Partial<Pick<UserDoc, 'role' | 'plan'>> = {};
    if (patch.role !== undefined) {
      updateDoc.role = patch.role;
    }
    if (patch.plan !== undefined) {
      updateDoc.plan = patch.plan;
    }

    if (Object.keys(updateDoc).length === 0) {
      return this.findById(id);
    }

    const doc = await UserModel.findByIdAndUpdate(
      id,
      { $set: updateDoc },
      { new: true, runValidators: true },
    );
    return doc ? toRecord(doc) : null;
  }

  async setSuspended(id: string, suspended: boolean): Promise<StoredUserRecord | null> {
    if (!this.isValidId(id)) {
      return null;
    }

    const update = suspended
      ? { $set: { isSuspended: true }, $inc: { tokenVersion: 1 } }
      : { $set: { isSuspended: false } };

    const doc = await UserModel.findByIdAndUpdate(id, update, {
      new: true,
      runValidators: true,
    });
    return doc ? toRecord(doc) : null;
  }

  async deleteById(id: string): Promise<boolean> {
    if (!this.isValidId(id)) {
      return false;
    }
    const result = await UserModel.deleteOne({ _id: id });
    return result.deletedCount === 1;
  }
}
