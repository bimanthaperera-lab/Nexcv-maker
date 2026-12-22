import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { CreateTemplateInputSchema, type CreateTemplateInput } from '@nexcv/shared';
import { config as loadDotenv } from 'dotenv';

import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { parseEnv } from '../config/env.js';
import { STARTER_TEMPLATES } from '../data/starterTemplates.js';
import {
  MongooseTemplateRepository,
  type TemplateRepository,
} from '../repositories/templateRepository.js';

export interface SeedTemplatesSummary {
  total: number;
  created: number;
  updated: number;
  slugs: string[];
}

function validateTemplatesForSeeding(
  templates: readonly CreateTemplateInput[],
): CreateTemplateInput[] {
  const seenSlugs = new Set<string>();
  for (const rawTemplate of templates) {
    const normalizedSlug = rawTemplate.slug.trim().toLowerCase();
    if (seenSlugs.has(normalizedSlug)) {
      throw new Error(`Duplicate starter template slug detected: "${normalizedSlug}"`);
    }
    seenSlugs.add(normalizedSlug);
  }

  return templates.map((rawTemplate) => CreateTemplateInputSchema.parse(rawTemplate));
}

export async function seedStarterTemplates(
  templateRepo: TemplateRepository,
  templates: readonly CreateTemplateInput[] = STARTER_TEMPLATES,
): Promise<SeedTemplatesSummary> {
  const parsedTemplates = validateTemplatesForSeeding(templates);

  let created = 0;
  let updated = 0;
  const slugs: string[] = [];

  for (const parsed of parsedTemplates) {
    const result = await templateRepo.upsertBySlug(parsed);
    if (result.created) {
      created += 1;
    } else {
      updated += 1;
    }
    slugs.push(result.template.slug);
  }

  return {
    total: slugs.length,
    created,
    updated,
    slugs,
  };
}

function isDirectExecution(): boolean {
  const entryPath = process.argv[1];
  if (!entryPath) {
    return false;
  }

  const resolvedEntry = path.resolve(entryPath);
  const currentFile = fileURLToPath(import.meta.url);
  if (process.platform === 'win32') {
    return resolvedEntry.toLowerCase() === currentFile.toLowerCase();
  }
  return resolvedEntry === currentFile;
}

async function runCli(): Promise<void> {
  loadDotenv();
  const env = parseEnv();
  if (!env.MONGODB_URI) {
    throw new Error('MONGODB_URI must be set before running seed:templates');
  }

  await connectDatabase(env.MONGODB_URI);
  try {
    const repo = new MongooseTemplateRepository();
    const summary = await seedStarterTemplates(repo);
    process.stdout.write(
      `[nexcv-seed] Starter templates seeded: total=${summary.total} created=${summary.created} updated=${summary.updated} slugs=[${summary.slugs.join(', ')}]\n`,
    );
  } finally {
    await disconnectDatabase();
  }
}

if (isDirectExecution()) {
  runCli().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`[nexcv-seed] Failed to seed starter templates: ${message}\n`);
    process.exit(1);
  });
}
