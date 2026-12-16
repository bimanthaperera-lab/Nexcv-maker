import type { CvContent, CvDesign, CvDocument } from '@nexcv/shared';
import mongoose from 'mongoose';

import { CvModel, type CvDoc } from '../models/Cv.js';

export interface CreateCvRecordInput {
  userId: string;
  title: string;
  templateSlug: string | null;
  design: CvDesign;
  content: CvContent;
}

export interface UpdateCvRecordInput {
  title?: string;
  templateSlug?: string | null;
  design?: CvDesign;
  content?: CvContent;
  isPublic?: boolean;
}

export interface CvRepository {
  isValidId(id: string): boolean;
  listByUser(userId: string, limit?: number): Promise<CvDocument[]>;
  findByIdForUser(id: string, userId: string): Promise<CvDocument | null>;
  create(input: CreateCvRecordInput): Promise<CvDocument>;
  updateForUser(
    id: string,
    userId: string,
    input: UpdateCvRecordInput,
  ): Promise<CvDocument | null>;
  deleteForUser(id: string, userId: string): Promise<boolean>;
}

function toCvDocument(doc: CvDoc): CvDocument {
  return {
    id: String(doc._id),
    userId: String(doc.userId),
    title: doc.title,
    templateSlug: doc.templateSlug ?? null,
    design: {
      accentColor: doc.design.accentColor,
      fontFamily: doc.design.fontFamily,
      fontScale: doc.design.fontScale,
      lineHeight: doc.design.lineHeight,
      sectionGap: doc.design.sectionGap,
      sectionOrder: [...doc.design.sectionOrder],
      hiddenSections: [...doc.design.hiddenSections],
    },
    content: doc.content,
    isPublic: doc.isPublic,
    shareSlug: doc.shareSlug ?? null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export class MongooseCvRepository implements CvRepository {
  isValidId(id: string): boolean {
    return mongoose.isValidObjectId(id);
  }

  async listByUser(userId: string, limit = 100): Promise<CvDocument[]> {
    if (!mongoose.isValidObjectId(userId)) {
      return [];
    }
    const docs = await CvModel.find({ userId })
      .sort({ updatedAt: -1 })
      .limit(Math.min(limit, 100));
    return docs.map(toCvDocument);
  }

  async findByIdForUser(id: string, userId: string): Promise<CvDocument | null> {
    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(userId)) {
      return null;
    }
    const doc = await CvModel.findOne({ _id: id, userId });
    return doc ? toCvDocument(doc) : null;
  }

  async create(input: CreateCvRecordInput): Promise<CvDocument> {
    const doc = await CvModel.create({
      userId: input.userId,
      title: input.title,
      templateSlug: input.templateSlug,
      design: input.design,
      content: input.content,
      isPublic: false,
      shareSlug: null,
    });
    return toCvDocument(doc);
  }

  async updateForUser(
    id: string,
    userId: string,
    input: UpdateCvRecordInput,
  ): Promise<CvDocument | null> {
    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(userId)) {
      return null;
    }
    const updateDoc: Record<string, unknown> = {};
    if (input.title !== undefined) updateDoc.title = input.title;
    if (input.templateSlug !== undefined) updateDoc.templateSlug = input.templateSlug;
    if (input.design !== undefined) updateDoc.design = input.design;
    if (input.content !== undefined) updateDoc.content = input.content;
    if (input.isPublic !== undefined) updateDoc.isPublic = input.isPublic;

    const doc = await CvModel.findOneAndUpdate(
      { _id: id, userId },
      { $set: updateDoc },
      { new: true, runValidators: true },
    );
    return doc ? toCvDocument(doc) : null;
  }

  async deleteForUser(id: string, userId: string): Promise<boolean> {
    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(userId)) {
      return false;
    }
    const result = await CvModel.deleteOne({ _id: id, userId });
    return result.deletedCount === 1;
  }
}
