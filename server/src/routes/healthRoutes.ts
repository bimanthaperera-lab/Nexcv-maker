import type { ApiSuccess } from '@nexcv/shared';
import { Router } from 'express';

import type { Env, PdfEngine } from '../config/env.js';

export interface HealthStatus {
  status: 'ok';
  pdfEngine: PdfEngine;
  timestamp: string;
}

export function createHealthRouter(env: Pick<Env, 'PDF_ENGINE'>): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    const response: ApiSuccess<HealthStatus> = {
      success: true,
      data: {
        status: 'ok',
        pdfEngine: env.PDF_ENGINE,
        timestamp: new Date().toISOString(),
      },
    };
    res.status(200).json(response);
  });

  return router;
}
