import mongoose, { Schema, type Document, type Model } from 'mongoose';

export type UserPlan = 'free' | 'pro';
export type UserRole = 'user' | 'admin';

export interface UserAttrs {
  name: string;
  email: string;
  passwordHash: string;
  plan: UserPlan;
  role: UserRole;
  isSuspended: boolean;
  tokenVersion: number;
  avatarUrl: string | null;
}

export interface UserDoc extends Document, UserAttrs {
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserDoc>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 255,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    plan: {
      type: String,
      enum: ['free', 'pro'],
      default: 'free',
      required: true,
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
      required: true,
    },
    isSuspended: {
      type: Boolean,
      default: false,
      required: true,
      index: true,
    },
    tokenVersion: {
      type: Number,
      default: 0,
      required: true,
      min: 0,
    },
    avatarUrl: {
      type: String,
      default: null,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export const UserModel: Model<UserDoc> =
  (mongoose.models.User as Model<UserDoc> | undefined) ??
  mongoose.model<UserDoc>('User', userSchema);
