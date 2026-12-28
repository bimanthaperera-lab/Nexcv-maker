import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import express from 'express';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { errorHandler } from '../src/middleware/errorHandler.js';
import { AppError } from '../src/utils/appError.js';
import {
  INVALID_PHOTO_FILENAME_MESSAGE,
  SAFE_OWNER_ID_REGEX,
  assertCanonicalCvPhotoFilename,
  assertSafeOwnerUserId,
  extractCanonicalPhotoFilename,
  isEnoentError,
  isPathInsideDir,
  isPhotoFilenameOwnedBy,
  resolveContainedExistingRegularFile,
  resolveContainedUploadDestination,
} from '../src/utils/uploadPathSafety.js';

const VALID_UUID = '550e8400-e29b-41d4-a716-446655440000';
const VALID_OWNER = '507f1f77bcf86cd799439011';
const VALID_PNG_NAME = `${VALID_OWNER}_${VALID_UUID}.png`;

function expectAppErrorSync(
  fn: () => unknown,
  statusCode: number,
  code: string,
  message: string,
): void {
  let caught: unknown;
  try {
    fn();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(AppError);
  const appError = caught as AppError;
  expect(appError.statusCode).toBe(statusCode);
  expect(appError.code).toBe(code);
  expect(appError.message).toBe(message);
}

async function expectAppErrorAsync(
  promise: Promise<unknown>,
  statusCode: number,
  code: string,
  message: string,
): Promise<void> {
  let caught: unknown;
  try {
    await promise;
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(AppError);
  const appError = caught as AppError;
  expect(appError.statusCode).toBe(statusCode);
  expect(appError.code).toBe(code);
  expect(appError.message).toBe(message);
}

describe('uploadPathSafety (TC-UPL-006)', () => {
  let tempRoot: string;
  let uploadDir: string;

  beforeEach(async () => {
    tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'nexcv-path-safety-'));
    uploadDir = path.join(tempRoot, 'uploads');
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await fs.rm(tempRoot, { recursive: true, force: true });
  });

  describe('SAFE_OWNER_ID_REGEX & assertSafeOwnerUserId', () => {
    it.each(['507f1f77bcf86cd799439011', 'user-123', 'Admin-A1'])(
      'accepts safe ownerUserId "%s"',
      (ownerId) => {
        expect(SAFE_OWNER_ID_REGEX.test(ownerId)).toBe(true);
        expect(assertSafeOwnerUserId(ownerId)).toBe(ownerId);
      },
    );

    it.each([
      '../evil',
      '..\\evil',
      'user/1',
      'user\\1',
      'user_1',
      'user 1',
      '',
      null,
      undefined,
      123,
    ])('rejects unsafe ownerUserId %j with 400 BAD_REQUEST', (unsafeId) => {
      expectAppErrorSync(
        () => assertSafeOwnerUserId(unsafeId),
        400,
        'BAD_REQUEST',
        'Invalid user identifier',
      );
    });
  });

  describe('assertCanonicalCvPhotoFilename', () => {
    it.each([
      `${VALID_OWNER}_${VALID_UUID}.jpg`,
      `${VALID_OWNER}_${VALID_UUID}.png`,
      `${VALID_OWNER}_${VALID_UUID}.webp`,
      `user-abc-1_${VALID_UUID}.jpg`,
    ])('accepts canonical filename "%s"', (filename) => {
      expect(assertCanonicalCvPhotoFilename(filename)).toBe(filename);
    });

    it.each([
      '../../.env',
      '..\\..\\.env',
      '%2e%2e%2fpackage.json',
      'nested/file.png',
      'a\\b.png',
      '',
      `${VALID_OWNER}_${VALID_UUID}.png\0.jpg`,
      `${VALID_OWNER}_avatar.png`,
      `${VALID_OWNER}_not-a-uuid.jpg`,
      `${VALID_OWNER}_${VALID_UUID.toUpperCase()}.png`,
      `${VALID_OWNER}_${VALID_UUID}.PNG`,
      `${VALID_OWNER}_${VALID_UUID}.JPG`,
      `${VALID_OWNER}_${VALID_UUID}.svg`,
      `${VALID_OWNER}_${VALID_UUID}.html`,
      `${VALID_OWNER}_${VALID_UUID}.jpeg`,
      `${VALID_OWNER}_${VALID_UUID}.exe`,
      null,
      undefined,
      42,
    ])('rejects non-canonical or traversal filename %j with 400 BAD_REQUEST', (bad) => {
      expectAppErrorSync(
        () => assertCanonicalCvPhotoFilename(bad),
        400,
        'BAD_REQUEST',
        INVALID_PHOTO_FILENAME_MESSAGE,
      );
    });
  });

  describe('isPhotoFilenameOwnedBy', () => {
    it('returns true only when filename starts with exact <ownerUserId>_ prefix', () => {
      expect(isPhotoFilenameOwnedBy(VALID_PNG_NAME, VALID_OWNER)).toBe(true);
      expect(isPhotoFilenameOwnedBy(`user-1_${VALID_UUID}.jpg`, 'user-1')).toBe(true);
    });

    it('returns false for other users, prefix collisions, or invalid owner IDs', () => {
      expect(isPhotoFilenameOwnedBy(`user-10_${VALID_UUID}.png`, 'user-1')).toBe(false);
      expect(isPhotoFilenameOwnedBy(`other_${VALID_UUID}.png`, 'user-1')).toBe(false);
      expect(isPhotoFilenameOwnedBy(`_${VALID_UUID}.png`, '')).toBe(false);
      expect(isPhotoFilenameOwnedBy(`../evil_${VALID_UUID}.png`, '../evil')).toBe(false);
    });
  });

  describe('extractCanonicalPhotoFilename', () => {
    it.each(['jpg', 'png', 'webp'])(
      'extracts canonical filename from /uploads/<owner>_<uuid>.%s',
      (ext) => {
        const filename = `${VALID_OWNER}_${VALID_UUID}.${ext}`;
        expect(extractCanonicalPhotoFilename(`/uploads/${filename}`)).toBe(filename);
      },
    );

    it.each([
      `/api/v1/uploads/${VALID_PNG_NAME}`,
      `https://example.com/uploads/${VALID_PNG_NAME}`,
      '/uploads/../../.env',
      '/uploads/%2e%2e%2fpackage.json',
      `/uploads/${VALID_OWNER}_avatar.png`,
      `/uploads/${VALID_OWNER}_${VALID_UUID}.svg`,
      `/uploads/${VALID_OWNER}_${VALID_UUID}.PNG`,
      `/uploads/nested/${VALID_PNG_NAME}`,
      '',
    ])('returns null for non-canonical URL "%s"', (url) => {
      expect(extractCanonicalPhotoFilename(url)).toBeNull();
    });
  });

  describe('isPathInsideDir & isEnoentError', () => {
    it('enforces strict containment without prefix or same-directory bypasses', () => {
      const base = path.join(tempRoot, 'uploads');
      expect(isPathInsideDir(base, path.join(base, VALID_PNG_NAME))).toBe(true);
      expect(isPathInsideDir(base, base)).toBe(false);
      expect(isPathInsideDir(base, path.join(tempRoot, 'uploads-evil', VALID_PNG_NAME))).toBe(
        false,
      );
      expect(isPathInsideDir(base, path.join(tempRoot, '.env'))).toBe(false);
      expect(isPathInsideDir('', path.join(base, VALID_PNG_NAME))).toBe(false);
      expect(isPathInsideDir(base, '')).toBe(false);
    });

    it('detects ENOENT errors accurately', () => {
      expect(isEnoentError({ code: 'ENOENT' })).toBe(true);
      expect(isEnoentError(Object.assign(new Error('missing'), { code: 'ENOENT' }))).toBe(true);
      expect(isEnoentError({ code: 'EACCES' })).toBe(false);
      expect(isEnoentError(new Error('other'))).toBe(false);
      expect(isEnoentError(null)).toBe(false);
      expect(isEnoentError('ENOENT')).toBe(false);
    });
  });

  describe('resolveContainedUploadDestination', () => {
    it('creates uploadDir and returns resolved target path inside realBaseDir', async () => {
      const targetPath = await resolveContainedUploadDestination(uploadDir, VALID_PNG_NAME);
      const realUploadDir = await fs.realpath(uploadDir);

      expect(targetPath).toBe(path.join(realUploadDir, VALID_PNG_NAME));
      expect(isPathInsideDir(realUploadDir, targetPath)).toBe(true);
    });

    it('rejects traversal filenames before creating uploadDir', async () => {
      await expectAppErrorAsync(
        resolveContainedUploadDestination(uploadDir, '../../.env'),
        400,
        'BAD_REQUEST',
        INVALID_PHOTO_FILENAME_MESSAGE,
      );

      await expect(fs.access(uploadDir)).rejects.toMatchObject({ code: 'ENOENT' });
    });
  });

  describe('resolveContainedExistingRegularFile', () => {
    it('returns realTargetPath for a regular file inside UPLOAD_DIR', async () => {
      await fs.mkdir(uploadDir, { recursive: true });
      const filePath = path.join(uploadDir, VALID_PNG_NAME);
      await fs.writeFile(filePath, Buffer.from('png-bytes'));

      const resolved = await resolveContainedExistingRegularFile(uploadDir, VALID_PNG_NAME);
      const expected = await fs.realpath(filePath);

      expect(resolved).toBe(expected);
    });

    it('returns null when UPLOAD_DIR or target file does not exist', async () => {
      expect(await resolveContainedExistingRegularFile(uploadDir, VALID_PNG_NAME)).toBeNull();

      await fs.mkdir(uploadDir, { recursive: true });
      expect(await resolveContainedExistingRegularFile(uploadDir, VALID_PNG_NAME)).toBeNull();
    });

    it('returns null for traversal or non-canonical filenames', async () => {
      await fs.mkdir(uploadDir, { recursive: true });
      await fs.writeFile(path.join(tempRoot, '.env'), 'SECRET=1');
      await fs.writeFile(path.join(uploadDir, `${VALID_OWNER}_avatar.png`), 'legacy');

      expect(await resolveContainedExistingRegularFile(uploadDir, '../../.env')).toBeNull();
      expect(
        await resolveContainedExistingRegularFile(uploadDir, `${VALID_OWNER}_avatar.png`),
      ).toBeNull();
    });

    it('supports legacy safe filenames when allowLegacySafeFilename is enabled while still blocking traversal', async () => {
      await fs.mkdir(uploadDir, { recursive: true });
      const legacyPath = path.join(uploadDir, `${VALID_OWNER}_avatar.png`);
      await fs.writeFile(legacyPath, 'legacy');

      const resolved = await resolveContainedExistingRegularFile(
        uploadDir,
        `${VALID_OWNER}_avatar.png`,
        { allowLegacySafeFilename: true },
      );
      expect(resolved).toBe(await fs.realpath(legacyPath));

      expect(
        await resolveContainedExistingRegularFile(uploadDir, '../outside.png', {
          allowLegacySafeFilename: true,
        }),
      ).toBeNull();
      expect(
        await resolveContainedExistingRegularFile(uploadDir, `${VALID_OWNER}_evil.svg`, {
          allowLegacySafeFilename: true,
        }),
      ).toBeNull();
    });

    it('returns null when a directory matches the canonical filename', async () => {
      await fs.mkdir(path.join(uploadDir, VALID_PNG_NAME), { recursive: true });

      expect(await resolveContainedExistingRegularFile(uploadDir, VALID_PNG_NAME)).toBeNull();
    });

    it('returns null when a symlink inside UPLOAD_DIR points to an outside file', async () => {
      await fs.mkdir(uploadDir, { recursive: true });
      const outsideFile = path.join(tempRoot, 'outside-secret.png');
      await fs.writeFile(outsideFile, 'secret-content');
      const symlinkPath = path.join(uploadDir, VALID_PNG_NAME);

      let symlinkCreated = false;
      try {
        await fs.symlink(outsideFile, symlinkPath);
        symlinkCreated = true;
      } catch (error) {
        const code =
          typeof error === 'object' && error !== null && 'code' in error
            ? (error as { code?: unknown }).code
            : undefined;
        if (code !== 'EPERM' && code !== 'EACCES') {
          throw error;
        }
      }

      if (symlinkCreated) {
        expect(await resolveContainedExistingRegularFile(uploadDir, VALID_PNG_NAME)).toBeNull();
      } else {
        await fs.writeFile(symlinkPath, 'placeholder');
        vi.spyOn(fs, 'lstat').mockResolvedValueOnce({
          isSymbolicLink: () => true,
          isFile: () => false,
        } as Awaited<ReturnType<typeof fs.lstat>>);

        expect(await resolveContainedExistingRegularFile(uploadDir, VALID_PNG_NAME)).toBeNull();
      }
    });
  });

  describe('errorHandler URIError handling', () => {
    it('maps URIError to 400 BAD_REQUEST with consumer-safe message', async () => {
      const app = express();
      app.get('/uploads/:filename', (req, res) => {
        res.status(200).json({ filename: req.params.filename });
      });
      app.get('/uri-error', (_req, _res, next) => {
        next(new URIError("Failed to decode param '%E0%A4%A'"));
      });
      app.use(errorHandler);

      const directRes = await request(app).get('/uri-error');
      expect(directRes.status).toBe(400);
      expect(directRes.body).toEqual({
        success: false,
        error: {
          code: 'BAD_REQUEST',
          message: 'Invalid request path.',
        },
      });
      expect(JSON.stringify(directRes.body)).not.toContain('Failed to decode param');

      const malformedRes = await request(app).get('/uploads/%E0%A4%A');
      expect(malformedRes.status).toBe(400);
      expect(malformedRes.body).toEqual({
        success: false,
        error: {
          code: 'BAD_REQUEST',
          message: 'Invalid request path.',
        },
      });
    });
  });
});
