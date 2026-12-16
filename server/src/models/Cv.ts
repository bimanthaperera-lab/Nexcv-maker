import {
  CV_SECTION_KEYS,
  FONT_FAMILIES,
  createDefaultCvDesign,
  createEmptyCvContent,
  type CvContent,
  type CvDesign,
} from '@nexcv/shared';
import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export interface CvAttrs {
  userId: Types.ObjectId;
  title: string;
  templateSlug: string | null;
  design: CvDesign;
  content: CvContent;
  isPublic: boolean;
  shareSlug: string | null;
}

export interface CvDoc extends Document, CvAttrs {
  createdAt: Date;
  updatedAt: Date;
}

const cvDesignSchema = new Schema<CvDesign>(
  {
    accentColor: { type: String, required: true, default: '#2563EB' },
    fontFamily: { type: String, enum: FONT_FAMILIES, required: true, default: 'Inter' },
    fontScale: { type: Number, required: true, default: 1, min: 0.8, max: 1.3 },
    lineHeight: { type: Number, required: true, default: 1.45, min: 1.1, max: 2.0 },
    sectionGap: { type: Number, required: true, default: 16, min: 4, max: 40 },
    sectionOrder: {
      type: [String],
      required: true,
      default: () => [...CV_SECTION_KEYS],
    },
    hiddenSections: {
      type: [String],
      required: true,
      default: () => [],
    },
  },
  { _id: false },
);

const cvSchema = new Schema<CvDoc>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    templateSlug: {
      type: String,
      default: null,
      trim: true,
      maxlength: 100,
    },
    design: {
      type: cvDesignSchema,
      required: true,
      default: () => createDefaultCvDesign(),
    },
    content: {
      type: Schema.Types.Mixed,
      required: true,
      default: () => createEmptyCvContent(),
    },
    isPublic: {
      type: Boolean,
      default: false,
      required: true,
    },
    shareSlug: {
      type: String,
      default: null,
      trim: true,
      maxlength: 120,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

cvSchema.index({ userId: 1, updatedAt: -1 });
cvSchema.index(
  { shareSlug: 1 },
  { unique: true, partialFilterExpression: { shareSlug: { $type: 'string' } } },
);

export const CvModel: Model<CvDoc> =
  (mongoose.models.Cv as Model<CvDoc> | undefined) ??
  mongoose.model<CvDoc>('Cv', cvSchema);
