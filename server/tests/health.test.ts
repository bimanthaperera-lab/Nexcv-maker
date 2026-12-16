import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { validateRequest } from '../src/middleware/validate.js';
import { asyncHandler } from '../src/utils/asyncHandler.js';

describe('Health endpoint & error routing', () => {
  it('returns 200 with ok status and puppeteer pdfEngine by default', async () => {
    const env = parseEnv({ NODE_ENV: 'test' });
    const app = createApp(env);

    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toEqual({
      status: 'ok',
      pdfEngine: 'puppeteer',
      timestamp: expect.any(String),
    });
    expect(Number.isNaN(Date.parse(response.body.data.timestamp))).toBe(false);
  });

  it('returns 404 with NOT_FOUND error envelope for unknown routes', async () => {
    const env = parseEnv({ NODE_ENV: 'test' });
    const app = createApp(env);

    const response = await request(app).get('/api/v1/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: expect.any(String),
      },
    });
  });
});

describe('Request validation & error handling middleware', () => {
  it('returns 422 VALIDATION_ERROR with field details on invalid body', async () => {
    const testApp = express();
    testApp.use(express.json());
    testApp.post(
      '/echo',
      validateRequest({
        body: z.object({ email: z.string().email() }),
      }),
      asyncHandler((req, res) => {
        res.status(200).json({ success: true, data: req.body });
      }),
    );
    testApp.use(errorHandler);

    const response = await request(testApp)
      .post('/echo')
      .send({ email: 'not-an-email' });

    expect(response.status).toBe(422);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toHaveProperty('email');
  });

  it('maps unexpected thrown errors to 500 without leaking stack traces', async () => {
    const testApp = express();
    testApp.get(
      '/boom',
      asyncHandler(async () => {
        throw new Error('sensitive database connection string');
      }),
    );
    testApp.use(errorHandler);

    const response = await request(testApp).get('/boom');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      },
    });
  });
});

describe('Environment configuration validation', () => {
  it('throws in production when JWT secrets are missing', () => {
    expect(() => parseEnv({ NODE_ENV: 'production' })).toThrow(
      /Invalid environment configuration/,
    );
  });

  it('throws in production when JWT secrets match dev fallback defaults', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
        JWT_ACCESS_SECRET: 'dev-access-secret-change-in-production',
        JWT_REFRESH_SECRET: 'dev-refresh-secret-change-in-production',
      }),
    ).toThrow(/Invalid environment configuration/);
  });

  it('throws in production when a JWT secret is shorter than 32 characters', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
        JWT_ACCESS_SECRET: 'a'.repeat(31),
        JWT_REFRESH_SECRET: 'b'.repeat(32),
      }),
    ).toThrow(/Invalid environment configuration/);
  });

  it('throws in production when JWT secrets are empty or whitespace-only', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
        JWT_ACCESS_SECRET: '',
        JWT_REFRESH_SECRET: '',
      }),
    ).toThrow(/Invalid environment configuration/);

    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
        JWT_ACCESS_SECRET: ' '.repeat(32),
        JWT_REFRESH_SECRET: 'b'.repeat(32),
      }),
    ).toThrow(/Invalid environment configuration/);
  });

  it('throws in production when JWT access and refresh secrets are identical', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
        JWT_ACCESS_SECRET: 'a'.repeat(32),
        JWT_REFRESH_SECRET: 'a'.repeat(32),
      }),
    ).toThrow(/Invalid environment configuration/);
  });

  it('succeeds in production with distinct 32+ character JWT secrets', () => {
    const env = parseEnv({
      NODE_ENV: 'production',
      JWT_ACCESS_SECRET: 'a'.repeat(32),
      JWT_REFRESH_SECRET: 'b'.repeat(32),
    });

    expect(env.NODE_ENV).toBe('production');
    expect(env.JWT_ACCESS_SECRET).toBe('a'.repeat(32));
    expect(env.JWT_REFRESH_SECRET).toBe('b'.repeat(32));
  });

  it('allows default JWT secrets in development', () => {
    const env = parseEnv({ NODE_ENV: 'development' });

    expect(env.NODE_ENV).toBe('development');
    expect(env.JWT_ACCESS_SECRET.length).toBeGreaterThanOrEqual(16);
    expect(env.JWT_REFRESH_SECRET.length).toBeGreaterThanOrEqual(16);
  });

  it('defaults PDF_ENGINE to puppeteer and UPLOAD_DIR to uploads', () => {
    const env = parseEnv({ NODE_ENV: 'test' });

    expect(env.PDF_ENGINE).toBe('puppeteer');
    expect(env.UPLOAD_DIR).toBe('uploads');
  });

  it('rejects unsupported PDF_ENGINE values', () => {
    expect(() =>
      parseEnv({ NODE_ENV: 'test', PDF_ENGINE: 'aws-lambda' }),
    ).toThrow(/Invalid environment configuration/);
  });
});
