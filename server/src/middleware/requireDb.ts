import type { RequestHandler } from 'express';
import mongoose from 'mongoose';

import { AppError } from '../utils/appError.js';

const MONGO_CONNECTED_STATE = 1;

export function createRequireDb(bypassCheck = false): RequestHandler {
  return (_req, _res, next) => {
    if (bypassCheck || mongoose.connection.readyState === MONGO_CONNECTED_STATE) {
      next();
      return;
    }
    next(
      new AppError(
        503,
        'SERVICE_UNAVAILABLE',
        'Database connection is unavailable. Configure MONGODB_URI and start MongoDB.',
      ),
    );
  };
}
