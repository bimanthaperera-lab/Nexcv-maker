import type { ApiErrorResponse } from '@nexcv/shared';
import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

import { AppError } from '../utils/appError.js';
import { formatZodError } from './validate.js';

function isMalformedJsonError(err: unknown): boolean {
  return (
    err instanceof SyntaxError &&
    'status' in err &&
    (err as { status?: unknown }).status === 400
  );
}

function isMongoDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === 11000
  );
}

function isMongooseCastError(err: unknown): boolean {
  return err instanceof Error && err.name === 'CastError';
}

export const errorHandler: ErrorRequestHandler = (
  err: unknown,
  _req,
  res,
  _next,
): void => {
  if (err instanceof AppError) {
    const response: ApiErrorResponse = {
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    };
    res.status(err.statusCode).json(response);
    return;
  }

  if (err instanceof ZodError) {
    const response: ApiErrorResponse = {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details: formatZodError(err),
      },
    };
    res.status(422).json(response);
    return;
  }

  if (isMalformedJsonError(err)) {
    const response: ApiErrorResponse = {
      success: false,
      error: {
        code: 'BAD_REQUEST',
        message: 'Malformed JSON request body',
      },
    };
    res.status(400).json(response);
    return;
  }

  if (isMongooseCastError(err)) {
    const response: ApiErrorResponse = {
      success: false,
      error: {
        code: 'BAD_REQUEST',
        message: 'Invalid resource identifier',
      },
    };
    res.status(400).json(response);
    return;
  }

  if (isMongoDuplicateKeyError(err)) {
    const response: ApiErrorResponse = {
      success: false,
      error: {
        code: 'CONFLICT',
        message: 'A record with this unique identifier already exists',
      },
    };
    res.status(409).json(response);
    return;
  }

  const response: ApiErrorResponse = {
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
    },
  };
  res.status(500).json(response);
};
