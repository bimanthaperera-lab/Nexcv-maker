import { z } from 'zod';

export const CV_PHOTO_FIELD_NAME = 'photo' as const;

export const CV_PHOTO_MAX_SIZE_BYTES = 2 * 1024 * 1024;

export const CV_PHOTO_ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const CV_PHOTO_ALLOWED_EXTENSIONS = ['jpg', 'png', 'webp'] as const;

export const CvPhotoMimeTypeSchema = z.enum(CV_PHOTO_ALLOWED_MIME_TYPES);
export const CvPhotoExtensionSchema = z.enum(CV_PHOTO_ALLOWED_EXTENSIONS);

export type CvPhotoMimeType = z.infer<typeof CvPhotoMimeTypeSchema>;
export type CvPhotoExtension = z.infer<typeof CvPhotoExtensionSchema>;

export const CV_PHOTO_MIME_TO_EXTENSION = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const satisfies Record<CvPhotoMimeType, CvPhotoExtension>;

export const CV_PHOTO_EXTENSION_TO_MIME = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
} as const satisfies Record<CvPhotoExtension, CvPhotoMimeType>;

export const CV_PHOTO_FILENAME_REGEX =
  /^[a-zA-Z0-9-]+_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpg|png|webp)$/;

export const CV_PHOTO_URL_REGEX =
  /^\/uploads\/[a-zA-Z0-9-]+_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpg|png|webp)$/;

export const CV_PHOTO_UPLOAD_CONSTRAINTS = {
  fieldName: CV_PHOTO_FIELD_NAME,
  maxSizeBytes: CV_PHOTO_MAX_SIZE_BYTES,
  allowedMimeTypes: CV_PHOTO_ALLOWED_MIME_TYPES,
  allowedExtensions: CV_PHOTO_ALLOWED_EXTENSIONS,
} as const;

export const CvPhotoFilenameSchema = z
  .string()
  .regex(CV_PHOTO_FILENAME_REGEX, 'Invalid CV photo filename');

export const CvPhotoUrlSchema = z
  .string()
  .regex(CV_PHOTO_URL_REGEX, 'Invalid CV photo URL');

export const UploadCvPhotoResponseSchema = z
  .object({
    photoUrl: CvPhotoUrlSchema,
    filename: CvPhotoFilenameSchema,
  })
  .refine((value) => value.photoUrl === `/uploads/${value.filename}`, {
    message: 'photoUrl must match filename',
    path: ['photoUrl'],
  });

export type UploadCvPhotoResponse = z.infer<typeof UploadCvPhotoResponseSchema>;

export const DeleteCvPhotoQuerySchema = z.object({
  cvId: z.string().trim().min(1).max(64).optional(),
});

export type DeleteCvPhotoQuery = z.infer<typeof DeleteCvPhotoQuerySchema>;

export const DeleteCvPhotoResponseSchema = z.object({
  deleted: z.boolean(),
  filename: CvPhotoFilenameSchema,
});

export type DeleteCvPhotoResponse = z.infer<typeof DeleteCvPhotoResponseSchema>;
