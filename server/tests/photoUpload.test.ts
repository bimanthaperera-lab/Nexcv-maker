import { CV_PHOTO_FIELD_NAME, CV_PHOTO_MAX_SIZE_BYTES } from '@nexcv/shared';
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { errorHandler } from '../src/middleware/errorHandler.js';
import { createPhotoUploadMiddleware } from '../src/middleware/photoUpload.js';

function createUploadTestApp() {
  const app = express();

  app.post('/upload', createPhotoUploadMiddleware(), (req, res) => {
    const file = req.file;
    res.status(200).json({
      success: true,
      data: file
        ? {
            fieldname: file.fieldname,
            originalname: file.originalname,
            mimetype: file.mimetype,
            size: file.size,
            hasBuffer: Buffer.isBuffer(file.buffer),
            bufferLength: file.buffer.length,
            path: file.path,
          }
        : null,
    });
  });

  app.use(errorHandler);
  return app;
}

function assertNoInternalLeak(message: string): void {
  expect(message).not.toMatch(/multer/i);
  expect(message).not.toMatch(/busboy/i);
  expect(message).not.toMatch(/LIMIT_/);
  expect(message).not.toMatch(/unexpected end of form/i);
  expect(message).not.toMatch(/boundary not found/i);
}

describe('createPhotoUploadMiddleware', () => {
  it('accepts a valid single file in the photo field and keeps it in memory with no disk path', async () => {
    const app = createUploadTestApp();
    const payload = Buffer.from('valid-photo-bytes');

    const response = await request(app)
      .post('/upload')
      .attach(CV_PHOTO_FIELD_NAME, payload, {
        filename: 'avatar.jpg',
        contentType: 'image/jpeg',
      });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: {
        fieldname: CV_PHOTO_FIELD_NAME,
        originalname: 'avatar.jpg',
        mimetype: 'image/jpeg',
        size: payload.length,
        hasBuffer: true,
        bufferLength: payload.length,
      },
    });
    expect(response.body.data.path).toBeUndefined();
  });

  it('accepts a file at the exact 2 MB boundary (2,097,152 bytes)', async () => {
    const app = createUploadTestApp();
    const exactLimitPayload = Buffer.alloc(CV_PHOTO_MAX_SIZE_BYTES, 0x61);

    const response = await request(app)
      .post('/upload')
      .attach(CV_PHOTO_FIELD_NAME, exactLimitPayload, {
        filename: 'exact-2mb.png',
        contentType: 'image/png',
      });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.size).toBe(CV_PHOTO_MAX_SIZE_BYTES);
    expect(response.body.data.hasBuffer).toBe(true);
    expect(response.body.data.bufferLength).toBe(CV_PHOTO_MAX_SIZE_BYTES);
    expect(response.body.data.path).toBeUndefined();
  });

  it('TC-UPL-002: rejects a file 1 byte over 2 MB (2,097,153 bytes) with 413 PAYLOAD_TOO_LARGE', async () => {
    const app = createUploadTestApp();
    const overLimitPayload = Buffer.alloc(CV_PHOTO_MAX_SIZE_BYTES + 1, 0x62);

    const response = await request(app)
      .post('/upload')
      .attach(CV_PHOTO_FIELD_NAME, overLimitPayload, {
        filename: 'too-large-boundary.jpg',
        contentType: 'image/jpeg',
      });

    expect(response.status).toBe(413);
    expect(response.body).toEqual({
      success: false,
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Photo exceeds the maximum allowed size of 2 MB.',
      },
    });
    assertNoInternalLeak(response.body.error.message);
  });

  it('TC-UPL-002: rejects a 2.5 MB file with 413 PAYLOAD_TOO_LARGE and consumer-safe message', async () => {
    const app = createUploadTestApp();
    const twoPointFiveMb = Math.floor(2.5 * 1024 * 1024);
    const overLimitPayload = Buffer.alloc(twoPointFiveMb, 0x63);

    const response = await request(app)
      .post('/upload')
      .attach(CV_PHOTO_FIELD_NAME, overLimitPayload, {
        filename: 'oversized.webp',
        contentType: 'image/webp',
      });

    expect(response.status).toBe(413);
    expect(response.body).toEqual({
      success: false,
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Photo exceeds the maximum allowed size of 2 MB.',
      },
    });
    assertNoInternalLeak(response.body.error.message);
  });

  it('rejects a file uploaded under the wrong field name (avatar / file) with 400 BAD_REQUEST', async () => {
    const app = createUploadTestApp();
    const payload = Buffer.from('wrong-field-payload');

    for (const wrongField of ['avatar', 'file']) {
      const response = await request(app)
        .post('/upload')
        .attach(wrongField, payload, {
          filename: 'photo.jpg',
          contentType: 'image/jpeg',
        });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        success: false,
        error: {
          code: 'BAD_REQUEST',
          message: "A single image file is required in the 'photo' field.",
        },
      });
      assertNoInternalLeak(response.body.error.message);
    }
  });

  it('rejects multiple files uploaded in the photo field with 400 BAD_REQUEST', async () => {
    const app = createUploadTestApp();
    const first = Buffer.from('first-photo');
    const second = Buffer.from('second-photo');

    const response = await request(app)
      .post('/upload')
      .attach(CV_PHOTO_FIELD_NAME, first, {
        filename: 'first.jpg',
        contentType: 'image/jpeg',
      })
      .attach(CV_PHOTO_FIELD_NAME, second, {
        filename: 'second.jpg',
        contentType: 'image/jpeg',
      });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      success: false,
      error: {
        code: 'BAD_REQUEST',
        message: "A single image file is required in the 'photo' field.",
      },
    });
    assertNoInternalLeak(response.body.error.message);
  });

  it('rejects a malformed multipart payload with 400 BAD_REQUEST and no raw parser leak', async () => {
    const app = createUploadTestApp();

    const truncatedResponse = await request(app)
      .post('/upload')
      .set('Content-Type', 'multipart/form-data; boundary=----NexCvBrokenBoundary')
      .send(
        '------NexCvBrokenBoundary\r\nContent-Disposition: form-data; name="photo"; filename="broken.jpg"\r\nContent-Type: image/jpeg\r\n\r\npartial-bytes-without-closing-boundary',
      );

    expect(truncatedResponse.status).toBe(400);
    expect(truncatedResponse.body).toEqual({
      success: false,
      error: {
        code: 'BAD_REQUEST',
        message: "A single image file is required in the 'photo' field.",
      },
    });
    assertNoInternalLeak(truncatedResponse.body.error.message);

    const missingBoundaryResponse = await request(app)
      .post('/upload')
      .set('Content-Type', 'multipart/form-data')
      .send('not-a-valid-multipart-body');

    expect(missingBoundaryResponse.status).toBe(400);
    expect(missingBoundaryResponse.body).toEqual({
      success: false,
      error: {
        code: 'BAD_REQUEST',
        message: "A single image file is required in the 'photo' field.",
      },
    });
    assertNoInternalLeak(missingBoundaryResponse.body.error.message);
  });

  it('rejects multipart payloads exceeding non-file field count or field size limits with 400 BAD_REQUEST', async () => {
    const app = createUploadTestApp();

    const tooManyFieldsRequest = request(app).post('/upload');
    for (let i = 1; i <= 6; i += 1) {
      tooManyFieldsRequest.field(`extra${i}`, `value${i}`);
    }
    const tooManyFieldsResponse = await tooManyFieldsRequest;

    expect(tooManyFieldsResponse.status).toBe(400);
    expect(tooManyFieldsResponse.body.error.code).toBe('BAD_REQUEST');
    assertNoInternalLeak(tooManyFieldsResponse.body.error.message);

    const oversizedFieldResponse = await request(app)
      .post('/upload')
      .field('note', 'x'.repeat(16 * 1024 + 1));

    expect(oversizedFieldResponse.status).toBe(400);
    expect(oversizedFieldResponse.body.error.code).toBe('BAD_REQUEST');
    assertNoInternalLeak(oversizedFieldResponse.body.error.message);
  });
});
