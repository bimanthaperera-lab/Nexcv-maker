import {
  CV_PHOTO_MIME_TO_EXTENSION,
  type CvPhotoExtension,
  type CvPhotoMimeType,
} from '@nexcv/shared';

import { AppError } from './appError.js';

export interface DetectedImageSignature {
  readonly mimeType: CvPhotoMimeType;
  readonly extension: CvPhotoExtension;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const JPEG_PREFIX = [0xff, 0xd8, 0xff] as const;
const RIFF_SIGNATURE = [0x52, 0x49, 0x46, 0x46] as const;
const WEBP_SIGNATURE = [0x57, 0x45, 0x42, 0x50] as const;

const JPEG_MIN_BYTES = 4;
const WEBP_MIN_BYTES = 12;
const WEBP_FOURCC_OFFSET = 8;

const INVALID_IMAGE_MESSAGE =
  'Unsupported or invalid image file. Only valid JPEG, PNG, and WebP images are allowed.';

function matchesBytesAt(
  buffer: Buffer,
  offset: number,
  expected: readonly number[],
): boolean {
  if (buffer.length < offset + expected.length) {
    return false;
  }

  for (let i = 0; i < expected.length; i += 1) {
    if (buffer[offset + i] !== expected[i]) {
      return false;
    }
  }

  return true;
}

export function inspectImageSignature(
  buffer: Buffer,
): DetectedImageSignature | null {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return null;
  }

  if (matchesBytesAt(buffer, 0, PNG_SIGNATURE)) {
    return {
      mimeType: 'image/png',
      extension: CV_PHOTO_MIME_TO_EXTENSION['image/png'],
    };
  }

  if (
    buffer.length >= JPEG_MIN_BYTES &&
    matchesBytesAt(buffer, 0, JPEG_PREFIX) &&
    buffer[3] !== undefined &&
    buffer[3] !== 0x00
  ) {
    return {
      mimeType: 'image/jpeg',
      extension: CV_PHOTO_MIME_TO_EXTENSION['image/jpeg'],
    };
  }

  if (
    buffer.length >= WEBP_MIN_BYTES &&
    matchesBytesAt(buffer, 0, RIFF_SIGNATURE) &&
    matchesBytesAt(buffer, WEBP_FOURCC_OFFSET, WEBP_SIGNATURE)
  ) {
    return {
      mimeType: 'image/webp',
      extension: CV_PHOTO_MIME_TO_EXTENSION['image/webp'],
    };
  }

  return null;
}

export function assertValidCvPhotoBuffer(
  buffer: Buffer,
): DetectedImageSignature {
  const detected = inspectImageSignature(buffer);
  if (!detected) {
    throw new AppError(400, 'BAD_REQUEST', INVALID_IMAGE_MESSAGE);
  }

  return detected;
}
