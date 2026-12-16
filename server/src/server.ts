import 'dotenv/config';

import type { Server } from 'node:http';

import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { parseEnv } from './config/env.js';

async function startServer(): Promise<void> {
  const env = parseEnv();

  if (env.MONGODB_URI) {
    await connectDatabase(env.MONGODB_URI);
    process.stdout.write('[nexcv-server] MongoDB connected\n');
  }

  const app = createApp(env);
  const server: Server = app.listen(env.PORT, () => {
    process.stdout.write(
      `[nexcv-server] Listening on port ${env.PORT} (pdfEngine: ${env.PDF_ENGINE})\n`,
    );
  });

  let isShuttingDown = false;

  const shutdown = (signal: NodeJS.Signals): void => {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;
    process.stdout.write(`[nexcv-server] Received ${signal}, shutting down...\n`);

    server.close(async (closeError) => {
      try {
        await disconnectDatabase();
      } catch (dbError) {
        const message = dbError instanceof Error ? dbError.message : String(dbError);
        process.stderr.write(`[nexcv-server] Database disconnect error: ${message}\n`);
      }

      if (closeError) {
        process.stderr.write(`[nexcv-server] HTTP close error: ${closeError.message}\n`);
        process.exit(1);
      }

      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`[nexcv-server] Failed to start: ${message}\n`);
  process.exit(1);
});
