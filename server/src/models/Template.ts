import {
  FONT_FAMILIES,
  type TemplateCategory,
  type TemplateDefaultDesign,
  type TemplateTier,
} from '@nexcv/shared';
import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface TemplateAttrs {
  slug: string;
  name: string;
  description: string;
  category: TemplateCategory;
  tier: TemplateTier;
  version: string;
  previewImageUrl: string | null;
  tags: string[];
  defaultDesign: TemplateDefaultDesign;
  html: string;
  css: string;
  isActive: boolean;
}

export interface TemplateDoc extends Document, TemplateAttrs {
  createdAt: Date;
  updatedAt: Date;
}

const defaultDesignSchema = new Schema<TemplateDefaultDesign>(
  {
    accentColor: { type: String, required: true, default: '#2563EB' },
    fontFamily: { type: String, enum: FONT_FAMILIES, required: true, default: 'Inter' },
    fontScale: { type: Number, required: true, default: 1, min: 0.8, max: 1.3 },
    lineHeight: { type: Number, required: true, default: 1.45, min: 1.1, max: 2.0 },
    sectionGap: { type: Number, required: true, default: 16, min: 4, max: 40 },
  },
  { _id: false },
);

const templateSchema = new Schema<TemplateDoc>(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 100,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    category: {
      type: String,
      enum: ['ats', 'modern', 'tech', 'executive'],
      default: 'ats',
      required: true,
    },
    tier: {
      type: String,
      enum: ['free', 'pro'],
      default: 'free',
      required: true,
    },
    version: {
      type: String,
      required: true,
      default: '1.0.0',
      trim: true,
      maxlength: 32,
    },
    previewImageUrl: {
      type: String,
      default: null,
      maxlength: 500,
    },
    tags: {
      type: [String],
      default: () => [],
    },
    defaultDesign: {
      type: defaultDesignSchema,
      required: true,
      default: () => ({
        accentColor: '#2563EB',
        fontFamily: 'Inter',
        fontScale: 1,
        lineHeight: 1.45,
        sectionGap: 16,
      }),
    },
    html: {
      type: String,
      required: true,
      maxlength: 200_000,
    },
    css: {
      type: String,
      default: '',
      maxlength: 100_000,
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

templateSchema.index({ isActive: 1, category: 1, updatedAt: -1 });

export const TemplateModel: Model<TemplateDoc> =
  (mongoose.models.Template as Model<TemplateDoc> | undefined) ??
  mongoose.model<TemplateDoc>('Template', templateSchema);
