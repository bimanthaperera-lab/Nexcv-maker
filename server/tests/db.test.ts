import { describe, expect, it } from 'vitest';

import { ensureWindowsDevSrvDns } from '../src/config/db.js';

const SRV_URI = 'mongodb+srv://user:pass@cluster0.example.mongodb.net/nexcv';
const FALLBACK_DNS = ['8.8.8.8', '1.1.1.1'];

function createDnsClient(initialServers: string[]) {
  const calls: string[][] = [];
  let current = [...initialServers];

  return {
    calls,
    getServers: () => [...current],
    setServers: (servers: readonly string[]) => {
      const next = [...servers];
      calls.push(next);
      current = next;
    },
  };
}

describe('ensureWindowsDevSrvDns', () => {
  it('sets fallback DNS on win32 development with SRV URI and loopback DNS', () => {
    const dnsClient = createDnsClient(['127.0.0.1']);

    const applied = ensureWindowsDevSrvDns(SRV_URI, {
      platform: 'win32',
      nodeEnv: 'development',
      dnsClient,
    });

    expect(applied).toBe(true);
    expect(dnsClient.calls).toEqual([FALLBACK_DNS]);
    expect(dnsClient.getServers()).toEqual(FALLBACK_DNS);
  });

  it('sets fallback DNS when DNS servers are empty or IPv6 loopback on win32 dev', () => {
    for (const initial of [[], ['::1']]) {
      const dnsClient = createDnsClient(initial);
      const applied = ensureWindowsDevSrvDns(` ${SRV_URI} `, {
        platform: 'win32',
        nodeEnv: 'development',
        dnsClient,
      });

      expect(applied).toBe(true);
      expect(dnsClient.calls).toEqual([FALLBACK_DNS]);
    }
  });

  it('does not override DNS in production', () => {
    const dnsClient = createDnsClient(['127.0.0.1']);

    expect(
      ensureWindowsDevSrvDns(SRV_URI, { platform: 'win32', nodeEnv: 'production', dnsClient }),
    ).toBe(false);
    expect(dnsClient.calls).toEqual([]);
  });

  it('does not override DNS on non-Windows platforms', () => {
    const dnsClient = createDnsClient(['127.0.0.1']);

    expect(
      ensureWindowsDevSrvDns(SRV_URI, { platform: 'linux', nodeEnv: 'development', dnsClient }),
    ).toBe(false);
    expect(dnsClient.calls).toEqual([]);
  });

  it('does not override DNS for non-SRV mongodb URIs', () => {
    const dnsClient = createDnsClient(['127.0.0.1']);

    expect(
      ensureWindowsDevSrvDns('mongodb://127.0.0.1:27017/nexcv_v2', {
        platform: 'win32',
        nodeEnv: 'development',
        dnsClient,
      }),
    ).toBe(false);
    expect(dnsClient.calls).toEqual([]);
  });

  it('does not override DNS when a non-loopback server is already configured', () => {
    for (const initial of [['8.8.8.8'], ['127.0.0.1', '10.0.0.2']]) {
      const dnsClient = createDnsClient(initial);

      expect(
        ensureWindowsDevSrvDns(SRV_URI, { platform: 'win32', nodeEnv: 'development', dnsClient }),
      ).toBe(false);
      expect(dnsClient.calls).toEqual([]);
    }
  });
});
