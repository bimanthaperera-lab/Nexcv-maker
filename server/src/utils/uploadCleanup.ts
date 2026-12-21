import fs from 'node:fs/promises';
import path from 'node:path';

const SAFE_OWNER_ID_REGEX = /^[a-zA-Z0-9-]+$/;
const SAFE_UPLOAD_PATH_REGEX =
  /^\/(?:api\/v1\/)?uploads\/([a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|webp))$/i;

function isEnoentError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'ENOENT'
  );
}

function extractOwnedFilenames(ownerUserId: string, photoUrls: string[]): string[] {
  const ownerPrefix = `${ownerUserId}_`;
  const unique = new Set<string>();
  for (const rawUrl of photoUrls) {
    if (typeof rawUrl !== 'string') {
      continue;
    }
    const match = SAFE_UPLOAD_PATH_REGEX.exec(rawUrl.trim());
    const filename = match?.[1];
    if (filename && filename.startsWith(ownerPrefix)) {
      unique.add(filename);
    }
  }
  return Array.from(unique);
}

export async function deleteOwnedUploadFiles(
  uploadDir: string,
  ownerUserId: string,
  photoUrls: string[],
): Promise<number> {
  if (
    !uploadDir ||
    uploadDir.trim().length === 0 ||
    typeof ownerUserId !== 'string' ||
    !SAFE_OWNER_ID_REGEX.test(ownerUserId) ||
    photoUrls.length === 0
  ) {
    return 0;
  }

  const filenames = extractOwnedFilenames(ownerUserId, photoUrls);
  if (filenames.length === 0) {
    return 0;
  }

  const baseDir = path.resolve(uploadDir);
  const basePrefix = `${baseDir}${path.sep}`;

  let realBaseDir: string;
  try {
    realBaseDir = await fs.realpath(baseDir);
  } catch (error) {
    if (isEnoentError(error)) {
      return 0;
    }
    throw error;
  }
  const realBasePrefix = `${realBaseDir}${path.sep}`;

  let deletedCount = 0;

  for (const filename of filenames) {
    const targetPath = path.resolve(baseDir, filename);
    if (!targetPath.startsWith(basePrefix)) {
      continue;
    }

    try {
      const stat = await fs.lstat(targetPath);
      if (stat.isSymbolicLink() || !stat.isFile()) {
        continue;
      }

      const realTargetPath = await fs.realpath(targetPath);
      if (!realTargetPath.startsWith(realBasePrefix)) {
        continue;
      }

      await fs.unlink(realTargetPath);
      deletedCount += 1;
    } catch (error) {
      if (isEnoentError(error)) {
        continue;
      }
      throw error;
    }
  }

  return deletedCount;
}
