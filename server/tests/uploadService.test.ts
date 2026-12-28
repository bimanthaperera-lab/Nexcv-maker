import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import {
  CV_PHOTO_FILENAME_REGEX,
  CV_PHOTO_URL_REGEX,
  createDefaultCvDesign,
  createEmptyCvContent,
} from '@nexcv/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { UploadService } from '../src/services/uploadService.js';
import { AppError } from '../src/utils/appError.js';
import { deleteOwnedUploadFiles } from '../src/utils/uploadCleanup.js';
import { InMemoryCvRepository } from './helpers/inMemoryRepos.js';

const VALID_JPEG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01,
  0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xd9,
]);

const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49,
  0x48, 0x44, 0x52,
]);

const VALID_WEBP = Buffer.from([
  0x52, 0x49, 0x46, 0x46, // RIFF
  0x24, 0x00, 0x00, 0x00, // size
  0x57, 0x45, 0x42, 0x50, // WEBP
  0x56, 0x50, 0x38, 0x20, // VP8
  0x18, 0x00, 0x00, 0x00,
]);

async function expectAppError(
  promise: Promise<unknown>,
  expectedStatus: number,
  expectedCode: string,
  forbiddenSubstrings: string[] = [],
): Promise<AppError> {
  let caught: unknown;
  try {
    await promise;
  } catch (error) {
    caught = error;
  }

  expect(caught).toBeInstanceOf(AppError);
  const appError = caught as AppError;
  expect(appError.statusCode).toBe(expectedStatus);
  expect(appError.code).toBe(expectedCode);

  for (const forbidden of forbiddenSubstrings) {
    expect(appError.message).not.toContain(forbidden);
  }

  return appError;
}

async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

describe('UploadService', () => {
  let tempRoot: string;
  let uploadDir: string;
  let service: UploadService;

  beforeEach(async () => {
    tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'nexcv-upload-svc-'));
    uploadDir = path.join(tempRoot, 'uploads');
    service = new UploadService(uploadDir);
  });

  afterEach(async () => {
    await fs.rm(tempRoot, { recursive: true, force: true });
  });

  describe('saveCvPhoto (TC-UPL-001)', () => {
    it.each([
      { label: 'JPEG', buffer: VALID_JPEG, expectedExt: 'jpg' },
      { label: 'PNG', buffer: VALID_PNG, expectedExt: 'png' },
      { label: 'WebP', buffer: VALID_WEBP, expectedExt: 'webp' },
    ])(
      'stores valid $label bytes under <userId>_<uuid>.$expectedExt and works with deleteOwnedUploadFiles',
      async ({ buffer, expectedExt }) => {
        const userId = '507f1f77bcf86cd799439011';

        const result = await service.saveCvPhoto(userId, buffer);

        expect(result.filename).toMatch(CV_PHOTO_FILENAME_REGEX);
        expect(result.photoUrl).toMatch(CV_PHOTO_URL_REGEX);
        expect(result.photoUrl).toBe(`/uploads/${result.filename}`);
        expect(result.filename.startsWith(`${userId}_`)).toBe(true);
        expect(result.filename.endsWith(`.${expectedExt}`)).toBe(true);

        const storedBytes = await fs.readFile(path.join(uploadDir, result.filename));
        expect(storedBytes.equals(buffer)).toBe(true);

        const deletedCount = await deleteOwnedUploadFiles(uploadDir, userId, [
          result.photoUrl,
        ]);
        expect(deletedCount).toBe(1);
        expect(await pathExists(path.join(uploadDir, result.filename))).toBe(false);
      },
    );

    it('generates a unique UUID filename on every call for the same user and payload', async () => {
      const userId = 'user-42';

      const first = await service.saveCvPhoto(userId, VALID_PNG);
      const second = await service.saveCvPhoto(userId, VALID_PNG);

      expect(first.filename).not.toBe(second.filename);
      expect(first.photoUrl).not.toBe(second.photoUrl);

      const entries = await fs.readdir(uploadDir);
      expect(entries).toHaveLength(2);
      expect(entries).toContain(first.filename);
      expect(entries).toContain(second.filename);
    });
  });

  describe('saveCvPhoto rejection & zero side effects (TC-UPL-003)', () => {
    it.each([
      { label: 'SVG payload', buffer: Buffer.from('<svg onload="alert(1)"></svg>', 'utf8') },
      {
        label: 'HTML payload',
        buffer: Buffer.from('<!DOCTYPE html><script>alert(1)</script>', 'utf8'),
      },
      { label: 'empty buffer', buffer: Buffer.alloc(0) },
      { label: 'plain text', buffer: Buffer.from('not an image', 'utf8') },
    ])(
      'rejects spoofed $label with 400 BAD_REQUEST and creates no uploadDir or files',
      async ({ buffer }) => {
        await expectAppError(
          service.saveCvPhoto('user-123', buffer),
          400,
          'BAD_REQUEST',
          [uploadDir, tempRoot],
        );

        expect(await pathExists(uploadDir)).toBe(false);
      },
    );

    it('writes zero files when uploadDir already exists and payload is invalid', async () => {
      await fs.mkdir(uploadDir, { recursive: true });

      await expectAppError(
        service.saveCvPhoto('user-123', Buffer.from('<svg></svg>', 'utf8')),
        400,
        'BAD_REQUEST',
        [uploadDir, tempRoot],
      );

      expect(await fs.readdir(uploadDir)).toEqual([]);
    });

    it.each(['../evil', 'user/1', 'user\\1', 'user_1', 'user 1', ''])(
      'rejects unsafe ownerUserId "%s" with 400 BAD_REQUEST and zero disk side effects',
      async (unsafeUserId) => {
        const err = await expectAppError(
          service.saveCvPhoto(unsafeUserId, VALID_PNG),
          400,
          'BAD_REQUEST',
          [uploadDir, tempRoot],
        );
        expect(err.message).toBe('Invalid user identifier');
        expect(await pathExists(uploadDir)).toBe(false);
      },
    );
  });

  describe('readCvPhoto (TC-UPL-005)', () => {
    it.each([
      { label: 'JPEG', buffer: VALID_JPEG, expectedMime: 'image/jpeg' },
      { label: 'PNG', buffer: VALID_PNG, expectedMime: 'image/png' },
      { label: 'WebP', buffer: VALID_WEBP, expectedMime: 'image/webp' },
    ])(
      'reads stored $label with exact bytes and strict MIME type $expectedMime',
      async ({ buffer, expectedMime }) => {
        const saved = await service.saveCvPhoto('user-abc-1', buffer);

        const loaded = await service.readCvPhoto(saved.filename);

        expect(loaded.contentType).toBe(expectedMime);
        expect(loaded.buffer.equals(buffer)).toBe(true);
      },
    );

    it.each([
      '../secret.png',
      '..\\secret.png',
      'sub/user-1_550e8400-e29b-41d4-a716-446655440000.png',
      'photo.svg',
      'photo.html',
      'user-1_not-a-uuid.png',
      'user-1_550e8400-e29b-41d4-a716-446655440000.svg',
      'user-1_550e8400-e29b-41d4-a716-446655440000.jpeg',
      '',
    ])(
      'rejects traversal or non-canonical filename "%s" with 404 NOT_FOUND',
      async (badFilename) => {
        const err = await expectAppError(
          service.readCvPhoto(badFilename),
          404,
          'NOT_FOUND',
          [uploadDir, tempRoot],
        );
        expect(err.message).toBe('Photo not found');
      },
    );

    it('returns 404 NOT_FOUND without leaking uploadDir when uploadDir does not exist', async () => {
      const missingName = 'user-1_550e8400-e29b-41d4-a716-446655440000.png';

      const err = await expectAppError(
        service.readCvPhoto(missingName),
        404,
        'NOT_FOUND',
        [uploadDir, tempRoot],
      );
      expect(err.message).toBe('Photo not found');
    });

    it('returns 404 NOT_FOUND when a canonical filename does not exist on disk', async () => {
      await fs.mkdir(uploadDir, { recursive: true });
      const missingName = 'user-1_550e8400-e29b-41d4-a716-446655440000.webp';

      const err = await expectAppError(
        service.readCvPhoto(missingName),
        404,
        'NOT_FOUND',
        [uploadDir, tempRoot],
      );
      expect(err.message).toBe('Photo not found');
    });

    it('rejects a directory matching the canonical filename pattern with 404 NOT_FOUND', async () => {
      await fs.mkdir(uploadDir, { recursive: true });
      const dirName = 'user-1_550e8400-e29b-41d4-a716-446655440000.png';
      await fs.mkdir(path.join(uploadDir, dirName));

      const err = await expectAppError(
        service.readCvPhoto(dirName),
        404,
        'NOT_FOUND',
        [uploadDir, tempRoot],
      );
      expect(err.message).toBe('Photo not found');
    });

    it('rejects a symlink matching the canonical filename pattern with 404 NOT_FOUND', async () => {
      await fs.mkdir(uploadDir, { recursive: true });
      const outsideSecret = path.join(tempRoot, 'secret.png');
      await fs.writeFile(outsideSecret, VALID_PNG);

      const symlinkName = 'user-1_550e8400-e29b-41d4-a716-446655440000.png';
      const symlinkPath = path.join(uploadDir, symlinkName);

      let symlinkCreated = false;
      try {
        await fs.symlink(outsideSecret, symlinkPath);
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

      if (!symlinkCreated) {
        return;
      }

      const err = await expectAppError(
        service.readCvPhoto(symlinkName),
        404,
        'NOT_FOUND',
        [uploadDir, tempRoot, outsideSecret],
      );
      expect(err.message).toBe('Photo not found');
    });
  });

  describe('deleteCvPhoto (TC-UPL-006, TC-UPL-007, TC-UPL-008)', () => {
    let cvRepo: InMemoryCvRepository;
    let ownedService: UploadService;

    async function createCvWithPhoto(userId: string, photoUrl: string) {
      const content = createEmptyCvContent();
      content.personal.photoUrl = photoUrl;
      return cvRepo.create({
        userId,
        title: 'Test Resume',
        templateSlug: 'classic-minimal',
        design: createDefaultCvDesign(),
        content,
      });
    }

    beforeEach(() => {
      cvRepo = new InMemoryCvRepository();
      ownedService = new UploadService(uploadDir, cvRepo);
    });

    it.each([
      '../../.env',
      '..\\..\\.env',
      '%2e%2e%2fpackage.json',
      'sub/file.png',
      'not-a-uuid.png',
      'user-1_550e8400-e29b-41d4-a716-446655440000.svg',
      '',
    ])(
      'rejects traversal or invalid filename "%s" with 400 BAD_REQUEST (TC-UPL-006)',
      async (badFilename) => {
        const err = await expectAppError(
          ownedService.deleteCvPhoto('user-1', badFilename),
          400,
          'BAD_REQUEST',
          [uploadDir, tempRoot],
        );
        expect(err.message).toBe('Invalid photo filename.');
      },
    );

    it('rejects cross-user deletion with 403 FORBIDDEN even if attacker references the URL (TC-UPL-007)', async () => {
      const saved = await ownedService.saveCvPhoto('user-a', VALID_PNG);
      await createCvWithPhoto('user-a', saved.photoUrl);
      await createCvWithPhoto('user-b', saved.photoUrl);

      const err = await expectAppError(
        ownedService.deleteCvPhoto('user-b', saved.filename),
        403,
        'FORBIDDEN',
        [uploadDir, tempRoot],
      );
      expect(err.message).toBe('You do not have permission to delete this photo.');
      expect(await pathExists(path.join(uploadDir, saved.filename))).toBe(true);
    });

    it('returns 404 NOT_FOUND when owned filename is not referenced by any of the user CVs (TC-UPL-007)', async () => {
      const saved = await ownedService.saveCvPhoto('user-a', VALID_PNG);

      const err = await expectAppError(
        ownedService.deleteCvPhoto('user-a', saved.filename),
        404,
        'NOT_FOUND',
        [uploadDir, tempRoot],
      );
      expect(err.message).toBe('Photo not found');
      expect(await pathExists(path.join(uploadDir, saved.filename))).toBe(true);
    });

    it('deletes owned CV-referenced photo from disk and returns deleted: true (TC-UPL-008)', async () => {
      const saved = await ownedService.saveCvPhoto('user-a', VALID_PNG);
      await createCvWithPhoto('user-a', saved.photoUrl);

      const result = await ownedService.deleteCvPhoto('user-a', saved.filename);

      expect(result).toEqual({ deleted: true, filename: saved.filename });
      expect(await pathExists(path.join(uploadDir, saved.filename))).toBe(false);
    });

    it('preserves shared photo on disk when ?cvId is passed and another CV still references it, then deletes once unshared (TC-UPL-008)', async () => {
      const saved = await ownedService.saveCvPhoto('user-a', VALID_PNG);
      const cv1 = await createCvWithPhoto('user-a', saved.photoUrl);
      const cv2 = await createCvWithPhoto('user-a', saved.photoUrl);

      const sharedResult = await ownedService.deleteCvPhoto('user-a', saved.filename, {
        cvId: cv1.id,
      });
      expect(sharedResult).toEqual({ deleted: false, filename: saved.filename });
      expect(await pathExists(path.join(uploadDir, saved.filename))).toBe(true);

      await cvRepo.deleteForUser(cv2.id, 'user-a');

      const finalResult = await ownedService.deleteCvPhoto('user-a', saved.filename, {
        cvId: cv1.id,
      });
      expect(finalResult).toEqual({ deleted: true, filename: saved.filename });
      expect(await pathExists(path.join(uploadDir, saved.filename))).toBe(false);
    });

    it('returns 400 BAD_REQUEST on invalid cvId and 404 NOT_FOUND when cvId does not reference photo', async () => {
      const saved = await ownedService.saveCvPhoto('user-a', VALID_PNG);
      const otherCv = await createCvWithPhoto('user-a', '');

      await expectAppError(
        ownedService.deleteCvPhoto('user-a', saved.filename, { cvId: '   ' }),
        400,
        'BAD_REQUEST',
      );

      await expectAppError(
        ownedService.deleteCvPhoto('user-a', saved.filename, { cvId: otherCv.id }),
        404,
        'NOT_FOUND',
      );
      expect(await pathExists(path.join(uploadDir, saved.filename))).toBe(true);
    });

    it('returns 404 NOT_FOUND when referenced photo is already missing from disk', async () => {
      const missingFilename = 'user-a_550e8400-e29b-41d4-a716-446655440000.png';
      await createCvWithPhoto('user-a', `/uploads/${missingFilename}`);

      await expectAppError(
        ownedService.deleteCvPhoto('user-a', missingFilename),
        404,
        'NOT_FOUND',
        [uploadDir, tempRoot],
      );
    });
  });
});
