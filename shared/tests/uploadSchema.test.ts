import { describe, expect, it } from 'vitest';
import {
  CV_PHOTO_ALLOWED_EXTENSIONS,
  CV_PHOTO_ALLOWED_MIME_TYPES,
  CV_PHOTO_EXTENSION_TO_MIME,
  CV_PHOTO_FIELD_NAME,
  CV_PHOTO_FILENAME_REGEX,
  CV_PHOTO_MAX_SIZE_BYTES,
  CV_PHOTO_MIME_TO_EXTENSION,
  CV_PHOTO_UPLOAD_CONSTRAINTS,
  CV_PHOTO_URL_REGEX,
  CvPhotoExtensionSchema,
  CvPhotoFilenameSchema,
  CvPhotoMimeTypeSchema,
  CvPhotoUrlSchema,
  DeleteCvPhotoQuerySchema,
  DeleteCvPhotoResponseSchema,
  ERROR_CODES,
  UploadCvPhotoResponseSchema,
  type ApiErrorResponse,
  type CvPhotoExtension,
  type CvPhotoMimeType,
  type DeleteCvPhotoQuery,
  type DeleteCvPhotoResponse,
  type UploadCvPhotoResponse,
} from '../src/index.js';

const VALID_UUID = '550e8400-e29b-41d4-a716-446655440000';
const OTHER_UUID = '123e4567-e89b-12d3-a456-426614174000';

describe('upload error code', () => {
  it('includes PAYLOAD_TOO_LARGE in ERROR_CODES and accepts it in ApiErrorResponse', () => {
    expect(ERROR_CODES).toContain('PAYLOAD_TOO_LARGE');

    const errorResponse: ApiErrorResponse = {
      success: false,
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Uploaded photo exceeds the 2 MB limit',
      },
    };
    expect(errorResponse.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});

describe('CV photo upload constants and MIME/extension mappings', () => {
  it('locks field name, max size, allowed MIME types, and allowed extensions', () => {
    expect(CV_PHOTO_FIELD_NAME).toBe('photo');
    expect(CV_PHOTO_MAX_SIZE_BYTES).toBe(2_097_152);
    expect(CV_PHOTO_ALLOWED_MIME_TYPES).toEqual(['image/jpeg', 'image/png', 'image/webp']);
    expect(CV_PHOTO_ALLOWED_EXTENSIONS).toEqual(['jpg', 'png', 'webp']);
    expect(CV_PHOTO_UPLOAD_CONSTRAINTS).toEqual({
      fieldName: 'photo',
      maxSizeBytes: 2_097_152,
      allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
      allowedExtensions: ['jpg', 'png', 'webp'],
    });
  });

  it('round-trips every allowed MIME type and extension consistently', () => {
    for (const mime of CV_PHOTO_ALLOWED_MIME_TYPES) {
      const ext: CvPhotoExtension = CV_PHOTO_MIME_TO_EXTENSION[mime];
      const roundTrippedMime: CvPhotoMimeType = CV_PHOTO_EXTENSION_TO_MIME[ext];
      expect(CvPhotoMimeTypeSchema.parse(mime)).toBe(mime);
      expect(CvPhotoExtensionSchema.parse(ext)).toBe(ext);
      expect(roundTrippedMime).toBe(mime);
    }

    for (const ext of CV_PHOTO_ALLOWED_EXTENSIONS) {
      const mime = CV_PHOTO_EXTENSION_TO_MIME[ext];
      expect(CV_PHOTO_MIME_TO_EXTENSION[mime]).toBe(ext);
    }
  });

  it('rejects disallowed MIME types and extensions', () => {
    for (const badMime of ['image/svg+xml', 'image/gif', 'text/html', 'application/octet-stream']) {
      expect(CvPhotoMimeTypeSchema.safeParse(badMime).success).toBe(false);
    }

    for (const badExt of ['svg', 'gif', 'jpeg', 'html', 'exe', 'JPG']) {
      expect(CvPhotoExtensionSchema.safeParse(badExt).success).toBe(false);
    }
  });
});

describe('CV photo filename, URL, and response schemas', () => {
  it('accepts valid <userId>_<uuid>.<ext> filenames, URLs, and responses for jpg, png, webp', () => {
    for (const ext of CV_PHOTO_ALLOWED_EXTENSIONS) {
      const filename = `user-123ABC_${VALID_UUID}.${ext}`;
      const photoUrl = `/uploads/${filename}`;

      expect(CV_PHOTO_FILENAME_REGEX.test(filename)).toBe(true);
      expect(CV_PHOTO_URL_REGEX.test(photoUrl)).toBe(true);
      expect(CvPhotoFilenameSchema.parse(filename)).toBe(filename);
      expect(CvPhotoUrlSchema.parse(photoUrl)).toBe(photoUrl);

      const parsed: UploadCvPhotoResponse = UploadCvPhotoResponseSchema.parse({
        photoUrl,
        filename,
      });
      expect(parsed).toEqual({ photoUrl, filename });
    }
  });

  it('rejects disallowed extensions such as svg, html, and exe', () => {
    for (const ext of ['svg', 'html', 'exe', 'js', 'gif', 'jpeg']) {
      const filename = `usr123_${VALID_UUID}.${ext}`;
      const photoUrl = `/uploads/${filename}`;
      expect(CvPhotoFilenameSchema.safeParse(filename).success).toBe(false);
      expect(CvPhotoUrlSchema.safeParse(photoUrl).success).toBe(false);
      expect(UploadCvPhotoResponseSchema.safeParse({ photoUrl, filename }).success).toBe(false);
    }
  });

  it('rejects path traversal filenames and URLs', () => {
    const traversalFilenames = [
      `../usr123_${VALID_UUID}.jpg`,
      `sub/usr123_${VALID_UUID}.jpg`,
      `..\\usr123_${VALID_UUID}.png`,
      `usr123_${VALID_UUID}.jpg/..`,
    ];

    for (const filename of traversalFilenames) {
      expect(CvPhotoFilenameSchema.safeParse(filename).success).toBe(false);
      expect(
        UploadCvPhotoResponseSchema.safeParse({
          photoUrl: `/uploads/${filename}`,
          filename,
        }).success,
      ).toBe(false);
    }

    for (const badUrl of [
      `/uploads/../usr123_${VALID_UUID}.jpg`,
      `../uploads/usr123_${VALID_UUID}.jpg`,
      `/uploads/nested/usr123_${VALID_UUID}.png`,
    ]) {
      expect(CvPhotoUrlSchema.safeParse(badUrl).success).toBe(false);
    }
  });

  it('rejects uppercase UUIDs, non-UUID names, and missing userId prefix', () => {
    const invalidNames = [
      `usr123_${VALID_UUID.toUpperCase()}.jpg`,
      'usr123_not-a-uuid.jpg',
      `${VALID_UUID}.jpg`,
      `_${VALID_UUID}.jpg`,
      `usr_123_${VALID_UUID}.png`,
      `usr123_${VALID_UUID}.JPG`,
    ];

    for (const filename of invalidNames) {
      expect(CvPhotoFilenameSchema.safeParse(filename).success).toBe(false);
      expect(
        UploadCvPhotoResponseSchema.safeParse({
          photoUrl: `/uploads/${filename}`,
          filename,
        }).success,
      ).toBe(false);
    }
  });

  it('rejects protocol prefixes like javascript:, http://, https://, and data:', () => {
    const filename = `usr123_${VALID_UUID}.webp`;
    const prefixedUrls = [
      `javascript:/uploads/${filename}`,
      `http://example.com/uploads/${filename}`,
      `https://example.com/uploads/${filename}`,
      `data:image/webp;base64,abc`,
      `//uploads/${filename}`,
    ];

    for (const photoUrl of prefixedUrls) {
      expect(CvPhotoUrlSchema.safeParse(photoUrl).success).toBe(false);
      expect(UploadCvPhotoResponseSchema.safeParse({ photoUrl, filename }).success).toBe(false);
    }
  });

  it('rejects responses where photoUrl does not match filename', () => {
    const filename = `usr123_${VALID_UUID}.jpg`;
    const mismatchedUrl = `/uploads/usr123_${OTHER_UUID}.jpg`;

    const result = UploadCvPhotoResponseSchema.safeParse({
      photoUrl: mismatchedUrl,
      filename,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(['photoUrl']);
      expect(result.error.issues[0]?.message).toBe('photoUrl must match filename');
    }
  });
});

describe('CV photo delete query and response schemas', () => {
  it('accepts omitted or trimmed valid cvId in DeleteCvPhotoQuerySchema', () => {
    const emptyParsed: DeleteCvPhotoQuery = DeleteCvPhotoQuerySchema.parse({});
    expect(emptyParsed).toEqual({});

    const undefinedParsed = DeleteCvPhotoQuerySchema.parse({ cvId: undefined });
    expect(undefinedParsed).toEqual({ cvId: undefined });

    const trimmed = DeleteCvPhotoQuerySchema.parse({
      cvId: '  507f1f77bcf86cd799439011  ',
    });
    expect(trimmed).toEqual({ cvId: '507f1f77bcf86cd799439011' });

    const maxLenId = 'a'.repeat(64);
    expect(DeleteCvPhotoQuerySchema.parse({ cvId: maxLenId })).toEqual({
      cvId: maxLenId,
    });
  });

  it('rejects blank, overlong, or non-string cvId in DeleteCvPhotoQuerySchema', () => {
    expect(DeleteCvPhotoQuerySchema.safeParse({ cvId: '' }).success).toBe(false);
    expect(DeleteCvPhotoQuerySchema.safeParse({ cvId: '   ' }).success).toBe(false);
    expect(DeleteCvPhotoQuerySchema.safeParse({ cvId: 'a'.repeat(65) }).success).toBe(false);
    expect(DeleteCvPhotoQuerySchema.safeParse({ cvId: ['id1', 'id2'] }).success).toBe(false);
    expect(DeleteCvPhotoQuerySchema.safeParse({ cvId: 12345 }).success).toBe(false);
  });

  it('accepts valid DeleteCvPhotoResponse payloads for deleted true and false', () => {
    for (const ext of CV_PHOTO_ALLOWED_EXTENSIONS) {
      const filename = `user-123_${VALID_UUID}.${ext}`;
      const deletedTrue: DeleteCvPhotoResponse = DeleteCvPhotoResponseSchema.parse({
        deleted: true,
        filename,
      });
      const deletedFalse: DeleteCvPhotoResponse = DeleteCvPhotoResponseSchema.parse({
        deleted: false,
        filename,
      });
      expect(deletedTrue).toEqual({ deleted: true, filename });
      expect(deletedFalse).toEqual({ deleted: false, filename });
    }
  });

  it('rejects invalid filenames or non-boolean deleted flags in DeleteCvPhotoResponseSchema', () => {
    expect(
      DeleteCvPhotoResponseSchema.safeParse({
        deleted: true,
        filename: '../package.json',
      }).success,
    ).toBe(false);
    expect(
      DeleteCvPhotoResponseSchema.safeParse({
        deleted: true,
        filename: `user-123_${VALID_UUID}.svg`,
      }).success,
    ).toBe(false);
    expect(
      DeleteCvPhotoResponseSchema.safeParse({
        deleted: 'yes',
        filename: `user-123_${VALID_UUID}.png`,
      }).success,
    ).toBe(false);
  });
});
