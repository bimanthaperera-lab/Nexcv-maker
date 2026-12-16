import mongoose from 'mongoose';

const DEFAULT_SERVER_SELECTION_TIMEOUT_MS = 5_000;

export async function connectDatabase(uri: string): Promise<typeof mongoose> {
  const trimmedUri = uri.trim();
  if (!trimmedUri) {
    throw new Error('MONGODB_URI must be a non-empty connection string');
  }

  return mongoose.connect(trimmedUri, {
    serverSelectionTimeoutMS: DEFAULT_SERVER_SELECTION_TIMEOUT_MS,
  });
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 0) {
    return;
  }

  await mongoose.disconnect();
}
