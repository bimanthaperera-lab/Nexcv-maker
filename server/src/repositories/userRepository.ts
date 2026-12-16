import type { UserProfile } from '@nexcv/shared';
import mongoose from 'mongoose';

import { UserModel, type UserDoc, type UserPlan, type UserRole } from '../models/User.js';

export interface StoredUserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  plan: UserPlan;
  role: UserRole;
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

export interface UserRepository {
  findByEmail(email: string): Promise<StoredUserRecord | null>;
  findById(id: string): Promise<StoredUserRecord | null>;
  create(input: CreateUserRecordInput): Promise<StoredUserRecord>;
  incrementTokenVersion(id: string): Promise<number | null>;
  rotateTokenVersionIfMatches(
    id: string,
    expectedVersion: number,
  ): Promise<StoredUserRecord | null>;
}

function toRecord(doc: UserDoc): StoredUserRecord {
  return {
    id: String(doc._id),
    name: doc.name,
    email: doc.email,
    passwordHash: doc.passwordHash ?? '',
    plan: doc.plan,
    role: doc.role,
    tokenVersion: doc.tokenVersion,
    avatarUrl: doc.avatarUrl ?? null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function toUserProfile(record: StoredUserRecord): UserProfile {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    plan: record.plan,
    role: record.role,
    avatarUrl: record.avatarUrl,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export class MongooseUserRepository implements UserRepository {
  async findByEmail(email: string): Promise<StoredUserRecord | null> {
    const doc = await UserModel.findOne({ email: email.toLowerCase() }).select('+passwordHash');
    return doc ? toRecord(doc) : null;
  }

  async findById(id: string): Promise<StoredUserRecord | null> {
    if (!mongoose.isValidObjectId(id)) {
      return null;
    }
    const doc = await UserModel.findById(id);
    return doc ? toRecord(doc) : null;
  }

  async create(input: CreateUserRecordInput): Promise<StoredUserRecord> {
    const doc = await UserModel.create({
      name: input.name,
      email: input.email.toLowerCase(),
      passwordHash: input.passwordHash,
      plan: input.plan,
      role: input.role,
      tokenVersion: 0,
      avatarUrl: null,
    });
    return toRecord(doc);
  }

  async incrementTokenVersion(id: string): Promise<number | null> {
    if (!mongoose.isValidObjectId(id)) {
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
    if (!mongoose.isValidObjectId(id)) {
      return null;
    }
    const doc = await UserModel.findOneAndUpdate(
      { _id: id, tokenVersion: expectedVersion },
      { $inc: { tokenVersion: 1 } },
      { new: true },
    );
    return doc ? toRecord(doc) : null;
  }
}
