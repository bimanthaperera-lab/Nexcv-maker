import { buildFontFamilyStack, getGoogleFontImportUrl } from '../constants/cv.js';
import type { CvRenderInput } from '../schemas/cv.js';
import {
  escapeHtml,
  sanitizeCss,
  sanitizeOpeningTagAttrs,
  sanitizeRichText,
} from './sanitizeHtml.js';

export interface RenderCvOptions {
  forPdf?: boolean;
}

type AstNode =
  | { type: 'text'; value: string }
  | { type: 'escaped'; key: string }
  | { type: 'unescaped'; key: string }
  | { type: 'section'; key: string; children: AstNode[] }
  | { type: 'inverted'; key: string; children: AstNode[] };

interface BlockFrame {
  key: string;
  children: AstNode[];
}

const MUSTACHE_TOKEN_RE = /\{\{\{([\s\S]*?)\}\}\}|\{\{([#^/]?)([\s\S]*?)\}\}/g;
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
const TEMPLATE_DANGEROUS_BLOCK_RE =
  /<(script|style|iframe|object|embed)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const TEMPLATE_UNCLOSED_DANGEROUS_RE =
  /<\/?\s*(?:script|style|iframe|object|embed|link|meta|base)\b[^>]*>?/gi;
const DANGEROUS_TEMPLATE_TAGS = new Set([
  'script', 'style', 'iframe', 'object', 'embed', 'link', 'meta', 'base',
]);

function parseTemplate(template: string): AstNode[] {
  const root: BlockFrame = { key: '__root__', children: [] };
  const stack: BlockFrame[] = [root];
  let cursor = 0;

  for (const match of template.matchAll(MUSTACHE_TOKEN_RE)) {
    const matchIndex = match.index ?? 0;
    const currentFrame = stack[stack.length - 1];
    if (!currentFrame) {
      break;
    }

    if (matchIndex > cursor) {
      currentFrame.children.push({
        type: 'text',
        value: template.slice(cursor, matchIndex),
      });
    }

    const unescapedRaw = match[1];
    const operator = match[2] ?? '';
    const tagRaw = match[3];

    if (unescapedRaw !== undefined) {
      const key = unescapedRaw.trim();
      if (key) {
        currentFrame.children.push({ type: 'unescaped', key });
      }
    } else if (tagRaw !== undefined) {
      const key = tagRaw.trim();
      if (operator === '#') {
        const node: AstNode = { type: 'section', key, children: [] };
        currentFrame.children.push(node);
        stack.push(node);
      } else if (operator === '^') {
        const node: AstNode = { type: 'inverted', key, children: [] };
        currentFrame.children.push(node);
        stack.push(node);
      } else if (operator === '/') {
        if (stack.length > 1 && currentFrame.key === key) {
          stack.pop();
        }
      } else if (key) {
        currentFrame.children.push({ type: 'escaped', key });
      }
    }

    cursor = matchIndex + match[0].length;
  }

  const tailFrame = stack[stack.length - 1];
  if (tailFrame && cursor < template.length) {
    tailFrame.children.push({
      type: 'text',
      value: template.slice(cursor),
    });
  }

  return root.children;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function resolvePath(contextStack: unknown[], path: string): unknown {
  if (path === '.') return contextStack[contextStack.length - 1];

  const segments = path.split('.');
  const firstSegment = segments[0];
  if (!firstSegment) return undefined;

  for (let i = contextStack.length - 1; i >= 0; i -= 1) {
    const frame = contextStack[i];
    if (!isPlainRecord(frame) || !Object.prototype.hasOwnProperty.call(frame, firstSegment)) {
      continue;
    }

    let current: unknown = frame[firstSegment];
    for (let s = 1; s < segments.length; s += 1) {
      const segment = segments[s];
      if (!segment || !isPlainRecord(current)) return undefined;
      current = current[segment];
    }
    return current;
  }

  return undefined;
}

function isTruthy(value: unknown): boolean {
  if (value === null || value === undefined || value === false || value === '') return false;
  return Array.isArray(value) ? value.length > 0 : true;
}

function renderNodes(nodes: AstNode[], contextStack: unknown[]): string {
  let output = '';

  for (const node of nodes) {
    switch (node.type) {
      case 'text':
        output += node.value;
        break;
      case 'escaped': {
        const value = resolvePath(contextStack, node.key);
        if (value !== null && value !== undefined) {
          output += escapeHtml(String(value));
        }
        break;
      }
      case 'unescaped': {
        const value = resolvePath(contextStack, node.key);
        if (value !== null && value !== undefined) {
          output += sanitizeRichText(String(value));
        }
        break;
      }
      case 'section': {
        const value = resolvePath(contextStack, node.key);
        if (!isTruthy(value)) {
          break;
        }
        if (Array.isArray(value)) {
          for (const item of value) {
            output += renderNodes(node.children, [...contextStack, item]);
          }
        } else if (isPlainRecord(value)) {
          output += renderNodes(node.children, [...contextStack, value]);
        } else {
          output += renderNodes(node.children, contextStack);
        }
        break;
      }
      case 'inverted': {
        const value = resolvePath(contextStack, node.key);
        if (!isTruthy(value)) {
          output += renderNodes(node.children, contextStack);
        }
        break;
      }
    }
  }

  return output;
}

function formatDateRange(startDate: string, endDate: string, current = false): string {
  const start = startDate.trim();
  const end = current ? 'Present' : endDate.trim();
  if (start && end) return `${start} – ${end}`;
  return start || end;
}

function hasTextContent(htmlOrText: string): boolean {
  return htmlOrText.replace(/<[^>]*>/g, '').trim().length > 0;
}

function buildRenderContext(cv: CvRenderInput): Record<string, unknown> {
  const hidden = new Set(cv.design.hiddenSections);

  const personal = hidden.has('personal') ? undefined : cv.content.personal;
  const summary = hidden.has('summary') ? '' : cv.content.summary;
  const experience = hidden.has('experience')
    ? []
    : cv.content.experience.map((item) => ({
        ...item,
        hasHighlights: item.highlights.length > 0,
        dateRange: formatDateRange(item.startDate, item.endDate, item.current),
      }));
  const education = hidden.has('education')
    ? []
    : cv.content.education.map((item) => ({
        ...item,
        hasHighlights: item.highlights.length > 0,
        dateRange: formatDateRange(item.startDate, item.endDate),
      }));
  const skills = hidden.has('skills')
    ? []
    : cv.content.skills.map((item) => ({
        ...item,
        hasItems: item.items.length > 0,
        itemsText: item.items.join(', '),
      }));
  const projects = hidden.has('projects')
    ? []
    : cv.content.projects.map((item) => ({
        ...item,
        hasTechnologies: item.technologies.length > 0,
        technologiesText: item.technologies.join(' · '),
        hasHighlights: item.highlights.length > 0,
        dateRange: formatDateRange(item.startDate, item.endDate),
      }));
  const certifications = hidden.has('certifications') ? [] : cv.content.certifications;
  const languages = hidden.has('languages') ? [] : cv.content.languages;
  const references = hidden.has('references') ? [] : cv.content.references;

  const visibleContent = {
    personal, summary, experience, education, skills,
    projects, certifications, languages, references,
  };

  const sectionFlags = {
    hasPersonal: personal !== undefined && Object.values(personal).some((v) => v.trim().length > 0),
    hasSummary: hasTextContent(summary),
    hasExperience: experience.length > 0,
    hasEducation: education.length > 0,
    hasSkills: skills.length > 0,
    hasProjects: projects.length > 0,
    hasCertifications: certifications.length > 0,
    hasLanguages: languages.length > 0,
    hasReferences: references.length > 0,
  };

  return {
    ...visibleContent,
    ...sectionFlags,
    title: cv.title,
    design: cv.design,
    content: visibleContent,
  };
}

function buildDesignVariablesCss(
  cv: CvRenderInput,
  forPdf: boolean,
  fontImportUrl: string | null,
): string {
  const safeAccent = HEX_COLOR_RE.test(cv.design.accentColor) ? cv.design.accentColor : '#2563EB';
  const fontStack = buildFontFamilyStack(cv.design.fontFamily);
  const safeScale = Number.isFinite(cv.design.fontScale) ? cv.design.fontScale : 1;
  const safeLineHeight = Number.isFinite(cv.design.lineHeight) ? cv.design.lineHeight : 1.45;
  const safeSectionGap = Number.isFinite(cv.design.sectionGap) ? cv.design.sectionGap : 16;

  const baseVars = [
    ...(fontImportUrl ? [`@import url('${fontImportUrl}');`] : []),
    ':root {',
    `  --cv-accent: ${safeAccent};`,
    `  --cv-font: ${fontStack};`,
    `  --cv-scale: ${safeScale};`,
    `  --cv-line-height: ${safeLineHeight};`,
    `  --cv-section-gap: ${safeSectionGap}px;`,
    '}',
  ].join('\n');

  if (!forPdf) return baseVars;

  const pdfRules = [
    '@page {',
    '  size: A4 portrait;',
    '  margin: 12mm;',
    '}',
    '@media print {',
    '  html, body {',
    '    width: 100%;',
    '    margin: 0;',
    '    padding: 0;',
    '    -webkit-print-color-adjust: exact;',
    '    print-color-adjust: exact;',
    '  }',
    '}',
  ].join('\n');

  return `${baseVars}\n${pdfRules}`;
}

function stripDangerousTemplateTags(html: string): string {
  let out = '';
  let cursor = 0;

  while (cursor < html.length) {
    const open = html.indexOf('<', cursor);
    if (open === -1) return out + html.slice(cursor);
    out += html.slice(cursor, open);

    const closing = html[open + 1] === '/';
    let pos = open + (closing ? 2 : 1);
    if (closing) while (pos < html.length && /\s/.test(html[pos] ?? '')) pos += 1;

    if (!/[a-zA-Z]/.test(html[pos] ?? '')) {
      out += '<';
      cursor = open + 1;
      continue;
    }

    const nameStart = pos;
    while (pos < html.length && !/[\s/>]/.test(html[pos] ?? '')) pos += 1;
    const tagName = html.slice(nameStart, pos);

    const dropTag = DANGEROUS_TEMPLATE_TAGS.has(tagName.toLowerCase());
    if (closing) {
      const gt = html.indexOf('>', pos);
      const end = gt === -1 ? html.length : gt + 1;
      out += dropTag ? '' : html.slice(open, end);
      cursor = end;
      continue;
    }

    const scanned = sanitizeOpeningTagAttrs(html, tagName, pos, dropTag);
    out += scanned.out;
    cursor = scanned.end;
  }

  return out;
}

function stripTemplateScripts(templateHtml: string): string {
  const pass = (input: string): string =>
    stripDangerousTemplateTags(input.replace(TEMPLATE_DANGEROUS_BLOCK_RE, '')).replace(
      TEMPLATE_UNCLOSED_DANGEROUS_RE,
      '',
    );

  let current = templateHtml.split('\0').join('');
  let next = pass(current);
  while (next !== current) {
    current = next;
    next = pass(current);
  }
  return current;
}

export function renderCvHtml(
  cv: CvRenderInput,
  template: { html: string; css: string },
  options?: RenderCvOptions,
): string {
  const forPdf = Boolean(options?.forPdf);
  const safeTemplateHtml = stripTemplateScripts(template.html);
  const ast = parseTemplate(safeTemplateHtml);
  const rootContext = buildRenderContext(cv);
  const renderedBody = stripTemplateScripts(renderNodes(ast, [rootContext]));

  const fontImportUrl = getGoogleFontImportUrl(cv.design.fontFamily);
  const designCss = buildDesignVariablesCss(cv, forPdf, fontImportUrl);
  const safeTemplateCss = sanitizeCss(template.css).trim();
  const hasGoogleFonts =
    fontImportUrl !== null || /@import\s+url\('https:\/\/fonts\.googleapis\.com/i.test(safeTemplateCss);
  const preconnectLinks = hasGoogleFonts
    ? [
        '<link rel="preconnect" href="https://fonts.googleapis.com" />',
        '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />',
      ]
    : [];
  const templateStyle = safeTemplateCss ? [`<style>\n${safeTemplateCss}\n</style>`] : [];

  return [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="UTF-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    `<title>${escapeHtml(cv.title)}</title>`,
    ...preconnectLinks,
    `<style>\n${designCss}\n</style>`,
    ...templateStyle,
    '</head>',
    '<body>',
    renderedBody,
    '</body>',
    '</html>',
  ].join('\n');
}
