import type { AdminRecentSignup, AdminStatsResponse } from '@nexcv/shared';

import type { CvRepository } from '../repositories/cvRepository.js';
import type { TemplateRepository } from '../repositories/templateRepository.js';
import {
  getCurrentUtcMonthKey,
  type UsageQuotaRepository,
} from '../repositories/usageQuotaRepository.js';
import type { StoredUserRecord, UserRepository } from '../repositories/userRepository.js';

const RECENT_SIGNUPS_LIMIT = 5;

export interface AdminStatsServiceDeps {
  userRepo: UserRepository;
  cvRepo: CvRepository;
  templateRepo: TemplateRepository;
  usageQuotaRepo: UsageQuotaRepository;
}

function toRecentSignup(user: StoredUserRecord): AdminRecentSignup {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    plan: user.plan,
    role: user.role,
    isSuspended: user.isSuspended,
    createdAt: user.createdAt,
  };
}

export class AdminStatsService {
  private readonly userRepo: UserRepository;
  private readonly cvRepo: CvRepository;
  private readonly templateRepo: TemplateRepository;
  private readonly usageQuotaRepo: UsageQuotaRepository;

  constructor(deps: AdminStatsServiceDeps) {
    this.userRepo = deps.userRepo;
    this.cvRepo = deps.cvRepo;
    this.templateRepo = deps.templateRepo;
    this.usageQuotaRepo = deps.usageQuotaRepo;
  }

  async getDashboardStats(): Promise<AdminStatsResponse> {
    const monthKey = getCurrentUtcMonthKey();

    const [users, totalCvs, templates, monthTotals, recentUsers] = await Promise.all([
      this.userRepo.countStats(),
      this.cvRepo.countTotal(),
      this.templateRepo.countStats(),
      this.usageQuotaRepo.aggregateMonthTotals(monthKey),
      this.userRepo.listRecentSignups(RECENT_SIGNUPS_LIMIT),
    ]);

    return {
      users,
      cvs: {
        total: totalCvs,
      },
      templates,
      monthlyUsage: {
        monthKey,
        pdfExportCount: monthTotals.pdfExportCount,
        aiSummaryCount: monthTotals.aiSummaryCount,
        aiBulletsCount: monthTotals.aiBulletsCount,
      },
      recentSignups: recentUsers.map(toRecentSignup),
    };
  }
}
