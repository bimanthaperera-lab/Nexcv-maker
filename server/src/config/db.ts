import dns from 'node:dns';
import mongoose from 'mongoose';

const DEFAULT_SERVER_SELECTION_TIMEOUT_MS = 5_000;
const WINDOWS_DEV_SRV_FALLBACK_DNS = ['8.8.8.8', '1.1.1.1'] as const;
const LOOPBACK_DNS_SERVERS = new Set(['127.0.0.1', '::1']);

export interface SrvDnsClient {
  getServers: () => string[];
  setServers: (servers: readonly string[]) => void;
}

export interface EnsureWindowsDevSrvDnsOptions {
  platform?: NodeJS.Platform;
  nodeEnv?: string;
  dnsClient?: SrvDnsClient;
}

export function ensureWindowsDevSrvDns(
  uri: string,
  options: EnsureWindowsDevSrvDnsOptions = {},
): boolean {
  const platform = options.platform ?? process.platform;
  const nodeEnv = options.nodeEnv ?? process.env.NODE_ENV;
  const dnsClient = options.dnsClient ?? dns;

  if (
    platform !== 'win32' ||
    nodeEnv === 'production' ||
    !uri.trim().startsWith('mongodb+srv://')
  ) {
    return false;
  }

  const servers = dnsClient.getServers();
  const isOnlyLoopback =
    servers.length === 0 ||
    servers.every((server) => LOOPBACK_DNS_SERVERS.has(server.trim()));

  if (!isOnlyLoopback) {
    return false;
  }

  dnsClient.setServers([...WINDOWS_DEV_SRV_FALLBACK_DNS]);
  return true;
}

export async function connectDatabase(uri: string): Promise<typeof mongoose> {
  const trimmedUri = uri.trim();
  if (!trimmedUri) {
    throw new Error('MONGODB_URI must be a non-empty connection string');
  }

  ensureWindowsDevSrvDns(trimmedUri);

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
