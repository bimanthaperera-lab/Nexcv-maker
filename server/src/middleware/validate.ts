import type { Request, RequestHandler } from 'express';
import type { ZodError, ZodType } from 'zod';

import { AppError } from '../utils/appError.js';

export interface ValidationSchemas {
  body?: ZodType<unknown>;
  query?: ZodType<unknown>;
  params?: ZodType<unknown>;
}

export function formatZodError(
  error: ZodError,
  fallbackKey = '_root',
): Record<string, string[]> {
  const details: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join('.') : fallbackKey;
    const existing = details[key];
    if (existing) {
      existing.push(issue.message);
    } else {
      details[key] = [issue.message];
    }
  }

  return details;
}

function mergeDetails(
  target: Record<string, string[]>,
  source: Record<string, string[]>,
): void {
  for (const [key, messages] of Object.entries(source)) {
    const existing = target[key];
    if (existing) {
      existing.push(...messages);
    } else {
      target[key] = [...messages];
    }
  }
}

export function validateRequest(schemas: ValidationSchemas): RequestHandler {
  return (req, _res, next) => {
    const details: Record<string, string[]> = {};

    if (schemas.params) {
      const parsed = schemas.params.safeParse(req.params);
      if (!parsed.success) {
        mergeDetails(details, formatZodError(parsed.error, 'params'));
      } else {
        req.params = parsed.data as Request['params'];
      }
    }

    if (schemas.query) {
      const parsed = schemas.query.safeParse(req.query);
      if (!parsed.success) {
        mergeDetails(details, formatZodError(parsed.error, 'query'));
      } else {
        req.query = parsed.data as Request['query'];
      }
    }

    if (schemas.body) {
      const parsed = schemas.body.safeParse(req.body);
      if (!parsed.success) {
        mergeDetails(details, formatZodError(parsed.error, 'body'));
      } else {
        req.body = parsed.data;
      }
    }

    if (Object.keys(details).length > 0) {
      next(new AppError(422, 'VALIDATION_ERROR', 'Validation failed', details));
      return;
    }

    next();
  };
}
