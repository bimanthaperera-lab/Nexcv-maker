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
  countTotal(): Promise<number>;
  countByUserIds(userIds: string[]): Promise<Record<string, number>>;
  findPhotoUrlsByUserId(userId: string): Promise<string[]>;
  findReferencedPhotoUrls(photoUrls: string[]): Promise<string[]>;
  hasPhotoUrlForUser(userId: string, photoUrl: string): Promise<boolean>;
  isPhotoUrlReferencedElsewhere(photoUrl: string, excludeCvId: string): Promise<boolean>;
  deleteManyByUserId(userId: string): Promise<number>;
}

interface CvCountAggRow {
  _id: mongoose.Types.ObjectId;
  count: number;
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

  async countTotal(): Promise<number> {
    return CvModel.countDocuments({});
  }

  async countByUserIds(userIds: string[]): Promise<Record<string, number>> {
    if (userIds.length === 0) {
      return {};
    }

    const validObjectIds = Array.from(
      new Set(userIds.filter((id) => mongoose.isValidObjectId(id))),
    ).map((id) => new mongoose.Types.ObjectId(id));

    if (validObjectIds.length === 0) {
      return {};
    }

    const rows = await CvModel.aggregate<CvCountAggRow>([
      { $match: { userId: { $in: validObjectIds } } },
      { $group: { _id: '$userId', count: { $sum: 1 } } },
    ]);

    const counts: Record<string, number> = {};
    for (const row of rows) {
      counts[String(row._id)] = row.count;
    }
    return counts;
  }

  async findPhotoUrlsByUserId(userId: string): Promise<string[]> {
    if (!mongoose.isValidObjectId(userId)) {
      return [];
    }
    const docs = await CvModel.find({ userId })
      .select({ 'content.personal.photoUrl': 1 })
      .lean();
    const urls: string[] = [];
    for (const doc of docs) {
      const photoUrl = doc.content?.personal?.photoUrl;
      if (typeof photoUrl === 'string' && photoUrl.trim().length > 0) {
        urls.push(photoUrl);
      }
    }
    return urls;
  }

  async findReferencedPhotoUrls(photoUrls: string[]): Promise<string[]> {
    const uniqueUrls = Array.from(
      new Set(
        photoUrls.filter(
          (url): url is string => typeof url === 'string' && url.trim().length > 0,
        ),
      ),
    );
    if (uniqueUrls.length === 0) {
      return [];
    }
    const referenced: unknown[] = await CvModel.distinct('content.personal.photoUrl', {
      'content.personal.photoUrl': { $in: uniqueUrls },
    });
    return referenced.filter((value): value is string => typeof value === 'string');
  }

  async hasPhotoUrlForUser(userId: string, photoUrl: string): Promise<boolean> {
    if (!mongoose.isValidObjectId(userId) || photoUrl.trim().length === 0) {
      return false;
    }
    const exists = await CvModel.exists({
      userId,
      'content.personal.photoUrl': photoUrl,
    });
    return exists !== null;
  }

  async isPhotoUrlReferencedElsewhere(
    photoUrl: string,
    excludeCvId: string,
  ): Promise<boolean> {
    if (photoUrl.trim().length === 0) {
      return false;
    }
    const filter: Record<string, unknown> = {
      'content.personal.photoUrl': photoUrl,
    };
    if (mongoose.isValidObjectId(excludeCvId)) {
      filter._id = { $ne: excludeCvId };
    }
    const exists = await CvModel.exists(filter);
    return exists !== null;
  }

  async deleteManyByUserId(userId: string): Promise<number> {
    if (!mongoose.isValidObjectId(userId)) {
      return 0;
    }
    const result = await CvModel.deleteMany({ userId });
    return result.deletedCount ?? 0;
  }
}
