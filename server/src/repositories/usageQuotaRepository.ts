import mongoose from 'mongoose';

import { UsageQuotaModel, type UsageQuotaDoc } from '../models/UsageQuota.js';

export interface UsageQuotaRecord {
  userId: string;
  monthKey: string;
  aiSummaryCount: number;
  aiBulletsCount: number;
  pdfExportCount: number;
}

export interface UsageQuotaMonthTotals {
  pdfExportCount: number;
  aiSummaryCount: number;
  aiBulletsCount: number;
}

export interface UsageQuotaRepository {
  findByUserIdsAndMonth(
    userIds: string[],
    monthKey: string,
  ): Promise<Record<string, UsageQuotaRecord>>;
  aggregateMonthTotals(monthKey: string): Promise<UsageQuotaMonthTotals>;
  resetUserMonthQuota(userId: string, monthKey: string): Promise<UsageQuotaRecord>;
  deleteManyByUserId(userId: string): Promise<number>;
}

interface QuotaTotalsAggRow {
  pdfExportCount: number;
  aiSummaryCount: number;
  aiBulletsCount: number;
}

export function getCurrentUtcMonthKey(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function toRecord(doc: UsageQuotaDoc): UsageQuotaRecord {
  return {
    userId: String(doc.userId),
    monthKey: doc.monthKey,
    aiSummaryCount: doc.aiSummaryCount,
    aiBulletsCount: doc.aiBulletsCount,
    pdfExportCount: doc.pdfExportCount,
  };
}

export class MongooseUsageQuotaRepository implements UsageQuotaRepository {
  async findByUserIdsAndMonth(
    userIds: string[],
    monthKey: string,
  ): Promise<Record<string, UsageQuotaRecord>> {
    if (userIds.length === 0) {
      return {};
    }

    const validIds = Array.from(
      new Set(userIds.filter((id) => mongoose.isValidObjectId(id))),
    );
    if (validIds.length === 0) {
      return {};
    }

    const docs = await UsageQuotaModel.find({
      userId: { $in: validIds },
      monthKey,
    });

    const records: Record<string, UsageQuotaRecord> = {};
    for (const doc of docs) {
      records[String(doc.userId)] = toRecord(doc);
    }
    return records;
  }

  async aggregateMonthTotals(monthKey: string): Promise<UsageQuotaMonthTotals> {
    const [row] = await UsageQuotaModel.aggregate<QuotaTotalsAggRow>([
      { $match: { monthKey } },
      {
        $group: {
          _id: null,
          pdfExportCount: { $sum: '$pdfExportCount' },
          aiSummaryCount: { $sum: '$aiSummaryCount' },
          aiBulletsCount: { $sum: '$aiBulletsCount' },
        },
      },
    ]);

    return {
      pdfExportCount: row?.pdfExportCount ?? 0,
      aiSummaryCount: row?.aiSummaryCount ?? 0,
      aiBulletsCount: row?.aiBulletsCount ?? 0,
    };
  }

  async resetUserMonthQuota(userId: string, monthKey: string): Promise<UsageQuotaRecord> {
    if (!mongoose.isValidObjectId(userId)) {
      throw new Error('Invalid userId for usage quota reset');
    }

    const doc = await UsageQuotaModel.findOneAndUpdate(
      { userId, monthKey },
      {
        $set: {
          aiSummaryCount: 0,
          aiBulletsCount: 0,
          pdfExportCount: 0,
        },
        $setOnInsert: {
          userId,
          monthKey,
        },
      },
      { new: true, upsert: true, runValidators: true },
    );

    if (!doc) {
      return {
        userId,
        monthKey,
        aiSummaryCount: 0,
        aiBulletsCount: 0,
        pdfExportCount: 0,
      };
    }

    return toRecord(doc);
  }

  async deleteManyByUserId(userId: string): Promise<number> {
    if (!mongoose.isValidObjectId(userId)) {
      return 0;
    }
    const result = await UsageQuotaModel.deleteMany({ userId });
    return result.deletedCount ?? 0;
  }
}
