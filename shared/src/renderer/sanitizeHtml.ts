const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const ALLOWED_RICH_TEXT_TAGS = new Set([
  'b', 'strong', 'i', 'em', 'u', 'ul', 'ol', 'li', 'p', 'br', 'a',
]);

const DANGEROUS_PAIRED_TAG_RE =
  /<(script|style|iframe|object|embed|svg|math|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;

const HTML_COMMENT_RE = /<!--[\s\S]*?-->/g;
const SINGLE_TAG_RE = /^<(\/?)([a-zA-Z][a-zA-Z0-9-]*)([\s/][\s\S]*)?>$/;
const HREF_ATTR_RE =
  /(?:^|\s)href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i;

const SAFE_URL_PROTOCOLS = ['http://', 'https://', 'mailto:'] as const;
const DANGEROUS_URL_PREFIXES = ['javascript:', 'vbscript:'] as const;
const SAFE_DATA_IMAGE_URL_RE = /^data:image\/(?:png|jpeg|jpg|webp|gif)(?:;base64)?,/i;
const TEMPLATE_URL_ATTRS = new Set(['href', 'src', 'action', 'formaction', 'xlink:href']);
const ALLOWED_CSS_IMPORT_HOST = 'fonts.googleapis.com';
const CSS_IMPORT_RE =
  /@import\s*(?:url\(\s*)?(?:'([^']*)'|"([^"]*)"|([^);\s]+))\s*\)?[^;\n}]*;?/gi;
const CSS_ESCAPE_RE =
  /\\(?:([0-9a-fA-F]{1,6})(?:\r\n|[\t\r\n\f ])?|(?:\r\n|[\r\n\f])|([^\r\n\f0-9a-fA-F]))/g;

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

function decodeBasicEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);?/gi, (_m, hex: string) => {
      const cp = Number.parseInt(hex, 16);
      return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/&#([0-9]+);?/g, (_m, dec: string) => {
      const cp = Number.parseInt(dec, 10);
      return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/&colon;/gi, ':')
    .replace(/&sol;/gi, '/')
    .replace(/&plus;/gi, '+')
    .replace(/&tab;/gi, '\t')
    .replace(/&newline;/gi, '\n')
    .replace(/&amp;/gi, '&');
}

function stripControlAndWhitespace(value: string): string {
  let result = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code > 0x20 && code !== 0x7f) {
      result += value[i] ?? '';
    }
  }
  return result;
}

function isSafeHref(rawHref: string): boolean {
  const normalized = stripControlAndWhitespace(decodeBasicEntities(rawHref)).toLowerCase();
  return SAFE_URL_PROTOCOLS.some((protocol) => normalized.startsWith(protocol));
}

function isDangerousUrl(rawUrl: string): boolean {
  const normalized = stripControlAndWhitespace(decodeBasicEntities(rawUrl)).toLowerCase();
  if (normalized.startsWith('data:')) return !SAFE_DATA_IMAGE_URL_RE.test(normalized);
  return DANGEROUS_URL_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

function skipWs(text: string, pos: number): number {
  let i = pos;
  while (i < text.length && /\s/.test(text[i] ?? '')) i += 1;
  return i;
}

export function sanitizeOpeningTagAttrs(
  html: string,
  tagName: string,
  attrsStart: number,
  dropTag: boolean,
): { end: number; out: string } {
  const attrs: string[] = [];
  let pos = attrsStart;
  let selfClosing = false;
  let closed = false;
  while (pos < html.length) {
    pos = skipWs(html, pos);
    const ch = html[pos];
    if (ch === undefined) break;
    if (ch === '>') { closed = true; pos += 1; break; }
    if (ch === '/') {
      if (html[pos + 1] === '>') { selfClosing = true; closed = true; pos += 2; break; }
      pos += 1;
      continue;
    }
    const nameStart = pos;
    if (ch === '=') pos += 1;
    while (pos < html.length && !/[\s=/>]/.test(html[pos] ?? '')) {
      if (html[pos] === '{' && html[pos + 1] === '{') {
        const end = html.indexOf('}}', pos + 2);
        if (end !== -1 && /^[#^/]?\s*[a-zA-Z0-9_.-]+\s*$/.test(html.slice(pos + 2, end))) {
          pos = end + 2;
          continue;
        }
      }
      pos += 1;
    }
    const name = html.slice(nameStart, pos);
    pos = skipWs(html, pos);

    let hasVal = false;
    let openQ = '';
    let closeQ = '';
    let val = '';
    if (html[pos] === '=') {
      hasVal = true;
      pos = skipWs(html, pos + 1);
      const q = html[pos];
      if (q === '"' || q === "'") {
        openQ = q;
        const valStart = pos + 1;
        const qEnd = html.indexOf(q, valStart);
        val = qEnd === -1 ? html.slice(valStart) : html.slice(valStart, qEnd);
        closeQ = qEnd === -1 ? '' : q;
        pos = qEnd === -1 ? html.length : qEnd + 1;
      } else {
        const valStart = pos;
        while (pos < html.length && !/[\s>]/.test(html[pos] ?? '')) pos += 1;
        val = html.slice(valStart, pos);
      }
    }

    const lower = name.toLowerCase();
    const unsafe =
      lower.startsWith('on') ||
      (hasVal && TEMPLATE_URL_ATTRS.has(lower) && isDangerousUrl(val));
    if (!dropTag && !unsafe) {
      attrs.push(hasVal ? `${name}=${openQ}${val}${closeQ}` : name);
    }
  }

  if (dropTag) return { end: pos, out: '' };
  const attrStr = attrs.length > 0 ? ` ${attrs.join(' ')}` : '';
  return { end: pos, out: `<${tagName}${attrStr}${closed ? (selfClosing ? ' />' : '>') : ''}` };
}

function extractSafeHref(attributes: string): string | null {
  const match = HREF_ATTR_RE.exec(attributes);
  if (!match) {
    return null;
  }
  const rawValue = match[1] ?? match[2] ?? match[3];
  if (rawValue === undefined) {
    return null;
  }
  const trimmed = rawValue.trim();
  if (!trimmed || !isSafeHref(trimmed)) {
    return null;
  }
  return trimmed;
}

function runToFixedPoint(input: string, transform: (value: string) => string): string {
  let current = input;
  let next = transform(current);
  while (next !== current) {
    current = next;
    next = transform(current);
  }
  return current;
}

function escapeAngleBrackets(text: string): string {
  return text.replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderAllowlistedTag(token: string): string {
  const match = SINGLE_TAG_RE.exec(token);
  if (!match) {
    return '';
  }

  const slash = match[1] ?? '';
  const rawTag = match[2];
  const rawAttrs = match[3] ?? '';
  if (!rawTag) {
    return '';
  }

  const tag = rawTag.toLowerCase();
  if (!ALLOWED_RICH_TEXT_TAGS.has(tag)) {
    return '';
  }

  const isClosing = slash === '/';
  if (tag === 'br') {
    return isClosing ? '' : '<br>';
  }

  if (isClosing) {
    return `</${tag}>`;
  }

  if (tag === 'a') {
    const safeHref = extractSafeHref(rawAttrs);
    if (!safeHref) {
      return '<a>';
    }
    return `<a href="${escapeHtml(safeHref)}" rel="noopener noreferrer" target="_blank">`;
  }

  return `<${tag}>`;
}

function tokenizeRichText(input: string): string {
  let output = '';
  let cursor = 0;

  while (cursor < input.length) {
    const openIndex = input.indexOf('<', cursor);
    if (openIndex === -1) {
      output += escapeAngleBrackets(input.slice(cursor));
      break;
    }

    if (openIndex > cursor) {
      output += escapeAngleBrackets(input.slice(cursor, openIndex));
    }

    const closeIndex = input.indexOf('>', openIndex + 1);
    if (closeIndex === -1) {
      output += escapeAngleBrackets(input.slice(openIndex));
      break;
    }

    const nextOpenIndex = input.indexOf('<', openIndex + 1);
    if (nextOpenIndex !== -1 && nextOpenIndex < closeIndex) {
      output += '&lt;';
      cursor = openIndex + 1;
      continue;
    }

    const token = input.slice(openIndex, closeIndex + 1);
    output += renderAllowlistedTag(token);
    cursor = closeIndex + 1;
  }

  return output;
}

export function sanitizeRichText(html: string): string {
  if (!html) {
    return '';
  }

  const withoutNulls = html.split('\0').join('');
  const stripped = runToFixedPoint(withoutNulls, (current) =>
    current.replace(HTML_COMMENT_RE, '').replace(DANGEROUS_PAIRED_TAG_RE, ''),
  );

  return tokenizeRichText(stripped);
}

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function buildCanonicalGoogleFontsImport(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || /[\s"'()<>\\]/.test(trimmed) || hasControlChar(trimmed)) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (
    parsed.protocol !== 'https:' ||
    parsed.hostname !== ALLOWED_CSS_IMPORT_HOST ||
    parsed.username !== '' ||
    parsed.password !== '' ||
    parsed.port !== ''
  ) {
    return null;
  }

  return `@import url('${trimmed}');`;
}

function decodeCssEscapes(css: string): string {
  return css.replace(CSS_ESCAPE_RE, (_match, hex?: string, escapedChar?: string) => {
    if (hex === undefined) return escapedChar ?? '';
    const cp = Number.parseInt(hex, 16);
    if (cp === 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) return '\uFFFD';
    return String.fromCodePoint(cp);
  });
}

export function sanitizeCss(css: string): string {
  if (!css) {
    return '';
  }

  const withoutNulls = css.split('\0').join('');
  const cleaned = runToFixedPoint(withoutNulls, (current) => {
    let next = current;
    next = next.replace(/\/\*[\s\S]*?\*\//g, '');
    next = decodeCssEscapes(next);
    next = next.replace(/<!--|-->/g, '');
    next = next.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '');
    next = next.replace(/<\/?\s*style\b[^>]*>/gi, '');
    next = next.replace(/<\/?\s*script\b[^>]*>/gi, '');
    next = next.replace(/<\/?[a-zA-Z][^>]*>/g, '');
    next = next.replace(
      CSS_IMPORT_RE,
      (_fullMatch, singleQuoted?: string, doubleQuoted?: string, bare?: string) => {
        const targetUrl = singleQuoted ?? doubleQuoted ?? bare ?? '';
        return buildCanonicalGoogleFontsImport(targetUrl) ?? '';
      },
    );
    next = next.replace(
      /url\(\s*['"]?\s*(?:javascript|vbscript|data)\s*:[^)]*\)/gi,
      'none',
    );
    next = next.replace(/expression\s*\([^)]*\)/gi, 'none');
    next = next.replace(/expression\s*\(/gi, 'blocked(');
    next = next.replace(/(?:javascript|vbscript)\s*:/gi, '');
    next = next.replace(/(?:-moz-binding|behavior)\s*:[^;{}]*/gi, '');
    return next;
  });

  return cleaned.replace(/</g, '');
}
