export const DEFAULT_AUTH_RETURN_TO = '/dashboard';
export const BUILDER_RETURN_TO = '/builder';

const DUMMY_ORIGIN = 'https://nexcv.local';
const ENCODED_CRLF_RE = /%0[ad]/i;

function hasAsciiControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function isAuthLoopPath(pathname: string): boolean {
  const normalized = pathname.toLowerCase();
  return (
    normalized === '/login' ||
    normalized.startsWith('/login/') ||
    normalized === '/register' ||
    normalized.startsWith('/register/')
  );
}

export function sanitizeReturnTo(
  candidate: unknown,
  fallback: string = DEFAULT_AUTH_RETURN_TO,
): string {
  if (typeof candidate !== 'string') {
    return fallback;
  }

  if (candidate.length === 0 || candidate.trim() !== candidate) {
    return fallback;
  }

  if (hasAsciiControlChar(candidate) || ENCODED_CRLF_RE.test(candidate)) {
    return fallback;
  }

  if (!candidate.startsWith('/') || candidate.startsWith('//') || candidate.includes('\\')) {
    return fallback;
  }

  try {
    const parsed = new URL(candidate, DUMMY_ORIGIN);
    if (
      parsed.origin !== DUMMY_ORIGIN ||
      parsed.protocol !== 'https:' ||
      parsed.username !== '' ||
      parsed.password !== '' ||
      !parsed.pathname.startsWith('/') ||
      parsed.pathname.startsWith('//')
    ) {
      return fallback;
    }

    if (isAuthLoopPath(parsed.pathname)) {
      return fallback;
    }

    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function resolveAuthReturnTo(
  search: string,
  state: unknown,
  fallback: string = DEFAULT_AUTH_RETURN_TO,
): string {
  const searchParam = new URLSearchParams(search).get('returnTo');
  if (searchParam !== null) {
    return sanitizeReturnTo(searchParam, fallback);
  }

  if (typeof state === 'object' && state !== null && 'returnTo' in state) {
    const stateReturnTo = (state as { returnTo?: unknown }).returnTo;
    if (typeof stateReturnTo === 'string') {
      return sanitizeReturnTo(stateReturnTo, fallback);
    }
  }

  return fallback;
}

export function buildAuthPath(
  authRoute: '/login' | '/register',
  returnTo?: unknown,
): string {
  const safe = sanitizeReturnTo(returnTo, DEFAULT_AUTH_RETURN_TO);
  if (safe === DEFAULT_AUTH_RETURN_TO) {
    return authRoute;
  }
  return `${authRoute}?returnTo=${encodeURIComponent(safe)}`;
}
