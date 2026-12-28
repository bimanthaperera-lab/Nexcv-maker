export const CV_SECTION_KEYS = [
  'personal',
  'summary',
  'experience',
  'education',
  'skills',
  'projects',
  'certifications',
  'languages',
  'references',
] as const;

export const FONT_FAMILIES = [
  'Inter',
  'Plus Jakarta Sans',
  'Source Sans 3',
  'IBM Plex Sans',
  'Merriweather',
  'Playfair Display',
  'JetBrains Mono',
  'Lato',
] as const;

export const ERROR_CODES = [
  'VALIDATION_ERROR',
  'BAD_REQUEST',
  'UNAUTHORIZED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'PAYLOAD_TOO_LARGE',
  'RATE_LIMITED',
  'QUOTA_EXCEEDED',
  'SERVICE_UNAVAILABLE',
  'INTERNAL_ERROR',
] as const;

export type FontFamily = (typeof FONT_FAMILIES)[number];
export type ErrorCode = (typeof ERROR_CODES)[number];
