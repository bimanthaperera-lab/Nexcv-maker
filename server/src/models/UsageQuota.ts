import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export interface UsageQuotaAttrs {
  userId: Types.ObjectId;
  monthKey: string;
  aiSummaryCount: number;
  aiBulletsCount: number;
  pdfExportCount: number;
}

export interface UsageQuotaDoc extends Document, UsageQuotaAttrs {
  createdAt: Date;
  updatedAt: Date;
}

const usageQuotaSchema = new Schema<UsageQuotaDoc>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    monthKey: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}$/,
    },
    aiSummaryCount: {
      type: Number,
      default: 0,
      min: 0,
      required: true,
    },
    aiBulletsCount: {
      type: Number,
      default: 0,
      min: 0,
      required: true,
    },
    pdfExportCount: {
      type: Number,
      default: 0,
      min: 0,
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

usageQuotaSchema.index({ userId: 1, monthKey: 1 }, { unique: true });

export const UsageQuotaModel: Model<UsageQuotaDoc> =
  (mongoose.models.UsageQuota as Model<UsageQuotaDoc> | undefined) ??
  mongoose.model<UsageQuotaDoc>('UsageQuota', usageQuotaSchema);
