import { z } from 'zod';

const DEV_JWT_ACCESS_SECRET = 'dev-access-secret-change-in-production';
const DEV_JWT_REFRESH_SECRET = 'dev-refresh-secret-change-in-production';
const DEV_JWT_FALLBACK_SECRETS = new Set<string>([
  DEV_JWT_ACCESS_SECRET,
  DEV_JWT_REFRESH_SECRET,
]);
const MIN_DEV_JWT_SECRET_LENGTH = 16;
const MIN_PROD_JWT_SECRET_LENGTH = 32;

const optionalNonEmptyString = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value && value.length > 0 ? value : undefined));

export const PdfEngineSchema = z.enum(['puppeteer']);
export type PdfEngine = z.infer<typeof PdfEngineSchema>;

export const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
    MONGODB_URI: optionalNonEmptyString,
    JWT_ACCESS_SECRET: z
      .string()
      .min(MIN_DEV_JWT_SECRET_LENGTH)
      .default(DEV_JWT_ACCESS_SECRET),
    JWT_REFRESH_SECRET: z
      .string()
      .min(MIN_DEV_JWT_SECRET_LENGTH)
      .default(DEV_JWT_REFRESH_SECRET),
    JWT_ACCESS_EXPIRES_IN: z.string().min(1).default('15m'),
    JWT_REFRESH_EXPIRES_IN: z.string().min(1).default('7d'),
    PDF_ENGINE: PdfEngineSchema.default('puppeteer'),
    UPLOAD_DIR: z.string().min(1).default('uploads'),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') {
      return;
    }

    const secretFields = [
      { key: 'JWT_ACCESS_SECRET', value: env.JWT_ACCESS_SECRET },
      { key: 'JWT_REFRESH_SECRET', value: env.JWT_REFRESH_SECRET },
    ] as const;

    for (const { key, value } of secretFields) {
      const trimmed = value.trim();
      if (trimmed.length === 0 || DEV_JWT_FALLBACK_SECRETS.has(trimmed)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key],
          message: `${key} must be explicitly configured to a non-default secret in production`,
        });
        continue;
      }

      if (trimmed.length < MIN_PROD_JWT_SECRET_LENGTH) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key],
          message: `${key} must be at least ${MIN_PROD_JWT_SECRET_LENGTH} characters in production`,
        });
      }
    }

    const accessTrimmed = env.JWT_ACCESS_SECRET.trim();
    const refreshTrimmed = env.JWT_REFRESH_SECRET.trim();
    if (accessTrimmed.length > 0 && accessTrimmed === refreshTrimmed) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_REFRESH_SECRET'],
        message: 'JWT_REFRESH_SECRET must differ from JWT_ACCESS_SECRET in production',
      });
    }
  });

export type Env = z.infer<typeof EnvSchema>;

export function parseEnv(rawEnv: NodeJS.ProcessEnv = process.env): Env {
  const result = EnvSchema.safeParse(rawEnv);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return result.data;
}
