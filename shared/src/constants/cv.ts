export const CV_SECTION_KEYS = [
  'personal',
  'summary',
  'experience',
  'education',
  'skills',
  'projects',
  'certifications',
  'languages',
  'references',
] as const;

export const FONT_FAMILIES = [
  'Inter',
  'Plus Jakarta Sans',
  'Source Sans 3',
  'IBM Plex Sans',
  'Merriweather',
  'Playfair Display',
  'JetBrains Mono',
  'Lato',
] as const;

export const ERROR_CODES = [
  'VALIDATION_ERROR',
  'BAD_REQUEST',
  'UNAUTHORIZED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'PAYLOAD_TOO_LARGE',
  'RATE_LIMITED',
  'QUOTA_EXCEEDED',
  'SERVICE_UNAVAILABLE',
  'INTERNAL_ERROR',
] as const;

export type FontFamily = (typeof FONT_FAMILIES)[number];
export type ErrorCode = (typeof ERROR_CODES)[number];
export type FontFamilyCategory = 'sans' | 'serif' | 'mono';

interface FontFamilyMetadata {
  readonly category: FontFamilyCategory;
  readonly googleFontUrl: string;
}

const FONT_FAMILY_METADATA: Readonly<Record<FontFamily, FontFamilyMetadata>> = {
  Inter: {
    category: 'sans',
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap',
  },
  'Plus Jakarta Sans': {
    category: 'sans',
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap',
  },
  'Source Sans 3': {
    category: 'sans',
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;600;700&display=swap',
  },
  'IBM Plex Sans': {
    category: 'sans',
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&display=swap',
  },
  Merriweather: {
    category: 'serif',
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Merriweather:ital,wght@0,400;0,700;1,400;1,700&display=swap',
  },
  'Playfair Display': {
    category: 'serif',
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&display=swap',
  },
  'JetBrains Mono': {
    category: 'mono',
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap',
  },
  Lato: {
    category: 'sans',
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Lato:ital,wght@0,400;0,700;1,400;1,700&display=swap',
  },
};

const FONT_FALLBACK_STACKS: Readonly<Record<FontFamilyCategory, string>> = {
  serif: "Georgia, 'Times New Roman', serif",
  mono: "ui-monospace, 'Cascadia Code', Consolas, monospace",
  sans: 'system-ui, -apple-system, sans-serif',
};

const UNSAFE_FONT_CHARS_RE = /['";{}<>\\]/g;

function stripUnsafeFontChars(fontFamily: string): string {
  let cleaned = '';
  for (let i = 0; i < fontFamily.length; i += 1) {
    const code = fontFamily.charCodeAt(i);
    if (code > 0x1f && code !== 0x7f) {
      cleaned += fontFamily[i] ?? '';
    }
  }
  return cleaned.replace(UNSAFE_FONT_CHARS_RE, '').trim();
}

function isAllowlistedFontFamily(fontFamily: string): fontFamily is FontFamily {
  return Object.prototype.hasOwnProperty.call(FONT_FAMILY_METADATA, fontFamily);
}

export function getGoogleFontImportUrl(fontFamily: string): string | null {
  if (!isAllowlistedFontFamily(fontFamily)) {
    return null;
  }
  return FONT_FAMILY_METADATA[fontFamily].googleFontUrl;
}

export function buildFontFamilyStack(fontFamily: string): string {
  const safeFont = stripUnsafeFontChars(fontFamily) || 'Inter';
  const category: FontFamilyCategory = isAllowlistedFontFamily(safeFont)
    ? FONT_FAMILY_METADATA[safeFont].category
    : 'sans';
  return `'${safeFont}', ${FONT_FALLBACK_STACKS[category]}`;
}
