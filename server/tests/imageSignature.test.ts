import { describe, expect, it } from 'vitest';

import { AppError } from '../src/utils/appError.js';
import {
  assertValidCvPhotoBuffer,
  inspectImageSignature,
} from '../src/utils/imageSignature.js';

const EXPECTED_ERROR_MESSAGE =
  'Unsupported or invalid image file. Only valid JPEG, PNG, and WebP images are allowed.';

function expectRejectedBuffer(buffer: Buffer): void {
  expect(inspectImageSignature(buffer)).toBeNull();

  let caught: unknown;
  try {
    assertValidCvPhotoBuffer(buffer);
  } catch (error) {
    caught = error;
  }

  expect(caught).toBeInstanceOf(AppError);
  const appError = caught as AppError;
  expect(appError.statusCode).toBe(400);
  expect(appError.code).toBe('BAD_REQUEST');
  expect(appError.message).toBe(EXPECTED_ERROR_MESSAGE);
}

describe('imageSignature', () => {
  describe('valid image signatures', () => {
    it('detects JPEG with JFIF header (FF D8 FF E0)', () => {
      const jfif = Buffer.from([
        0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00,
      ]);

      expect(inspectImageSignature(jfif)).toEqual({
        mimeType: 'image/jpeg',
        extension: 'jpg',
      });
      expect(assertValidCvPhotoBuffer(jfif)).toEqual({
        mimeType: 'image/jpeg',
        extension: 'jpg',
      });
    });

    it('detects JPEG with EXIF header (FF D8 FF E1)', () => {
      const exif = Buffer.from([
        0xff, 0xd8, 0xff, 0xe1, 0x00, 0x18, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00,
      ]);

      expect(inspectImageSignature(exif)).toEqual({
        mimeType: 'image/jpeg',
        extension: 'jpg',
      });
      expect(assertValidCvPhotoBuffer(exif)).toEqual({
        mimeType: 'image/jpeg',
        extension: 'jpg',
      });
    });

    it('detects JPEG with DQT header (FF D8 FF DB)', () => {
      const dqt = Buffer.from([0xff, 0xd8, 0xff, 0xdb, 0x00, 0x43, 0x00]);

      expect(inspectImageSignature(dqt)).toEqual({
        mimeType: 'image/jpeg',
        extension: 'jpg',
      });
      expect(assertValidCvPhotoBuffer(dqt)).toEqual({
        mimeType: 'image/jpeg',
        extension: 'jpg',
      });
    });

    it('detects PNG header (89 50 4E 47 0D 0A 1A 0A)', () => {
      const png = Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
      ]);

      expect(inspectImageSignature(png)).toEqual({
        mimeType: 'image/png',
        extension: 'png',
      });
      expect(assertValidCvPhotoBuffer(png)).toEqual({
        mimeType: 'image/png',
        extension: 'png',
      });
    });

    it('detects minimal exact-length 8-byte PNG signature', () => {
      const minimalPng = Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      ]);

      expect(inspectImageSignature(minimalPng)).toEqual({
        mimeType: 'image/png',
        extension: 'png',
      });
    });

    it('detects WebP header (RIFF....WEBP)', () => {
      const webp = Buffer.from([
        0x52, 0x49, 0x46, 0x46, // RIFF
        0x24, 0x00, 0x00, 0x00, // chunk size
        0x57, 0x45, 0x42, 0x50, // WEBP
        0x56, 0x50, 0x38, 0x20, // VP8
      ]);

      expect(inspectImageSignature(webp)).toEqual({
        mimeType: 'image/webp',
        extension: 'webp',
      });
      expect(assertValidCvPhotoBuffer(webp)).toEqual({
        mimeType: 'image/webp',
        extension: 'webp',
      });
    });

    it('detects minimal exact-length 12-byte WebP signature', () => {
      const minimalWebp = Buffer.from([
        0x52, 0x49, 0x46, 0x46,
        0x00, 0x00, 0x00, 0x00,
        0x57, 0x45, 0x42, 0x50,
      ]);

      expect(inspectImageSignature(minimalWebp)).toEqual({
        mimeType: 'image/webp',
        extension: 'webp',
      });
    });
  });

  describe('TC-UPL-003 boundary, malformed, and security rejection', () => {
    it('rejects empty buffer', () => {
      expectRejectedBuffer(Buffer.alloc(0));
    });

    it('rejects non-Buffer runtime inputs safely', () => {
      const invalidInputs: unknown[] = [
        null,
        undefined,
        'not-a-buffer',
        new Uint8Array([0xff, 0xd8, 0xff, 0xe0]),
      ];

      for (const input of invalidInputs) {
        expectRejectedBuffer(input as Buffer);
      }
    });

    it('rejects truncated and invalid JPEG headers', () => {
      expectRejectedBuffer(Buffer.from([0xff, 0xd8]));
      expectRejectedBuffer(Buffer.from([0xff, 0xd8, 0xff]));
      expectRejectedBuffer(Buffer.from([0xff, 0xd8, 0xff, 0x00]));
    });

    it('rejects truncated 7-byte PNG header', () => {
      expectRejectedBuffer(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a]),
      );
    });

    it('rejects truncated 11-byte WebP header', () => {
      expectRejectedBuffer(
        Buffer.from([
          0x52, 0x49, 0x46, 0x46,
          0x24, 0x00, 0x00, 0x00,
          0x57, 0x45, 0x42,
        ]),
      );
    });

    it('rejects RIFF containers that are not WebP (WAV and AVI)', () => {
      const wav = Buffer.from([
        0x52, 0x49, 0x46, 0x46,
        0x24, 0x00, 0x00, 0x00,
        0x57, 0x41, 0x56, 0x45, // WAVE
      ]);
      const avi = Buffer.from([
        0x52, 0x49, 0x46, 0x46,
        0x24, 0x00, 0x00, 0x00,
        0x41, 0x56, 0x49, 0x20, // AVI
      ]);

      expectRejectedBuffer(wav);
      expectRejectedBuffer(avi);
    });

    it('rejects SVG payloads with 400 BAD_REQUEST', () => {
      expectRejectedBuffer(Buffer.from('<svg onload="alert(1)"></svg>', 'utf8'));
      expectRejectedBuffer(
        Buffer.from('<?xml version="1.0"?><svg></svg>', 'utf8'),
      );
    });

    it('rejects HTML and JS payloads', () => {
      expectRejectedBuffer(
        Buffer.from('<!DOCTYPE html><script>alert(1)</script>', 'utf8'),
      );
      expectRejectedBuffer(Buffer.from('<script>alert(1)</script>', 'utf8'));
    });

    it('rejects executable payloads (PE, ELF, Mach-O, shell script)', () => {
      const pe = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
      const elf = Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01, 0x01, 0x00]);
      const machO = Buffer.from([0xcf, 0xfa, 0xed, 0xfe, 0x07, 0x00, 0x00, 0x01]);
      const shellScript = Buffer.from('#!/bin/sh\necho pwned\n', 'utf8');

      expectRejectedBuffer(pe);
      expectRejectedBuffer(elf);
      expectRejectedBuffer(machO);
      expectRejectedBuffer(shellScript);
    });

    it('rejects other disallowed binary and text formats (GIF, PDF, ZIP, plain text)', () => {
      const gif = Buffer.from('GIF89a\x01\x00\x01\x00', 'binary');
      const pdf = Buffer.from('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n', 'binary');
      const zip = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00]);
      const plainText = Buffer.from('This is plain text pretending to be a photo', 'utf8');

      expectRejectedBuffer(gif);
      expectRejectedBuffer(pdf);
      expectRejectedBuffer(zip);
      expectRejectedBuffer(plainText);
    });
  });
});
