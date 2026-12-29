import {
  createDefaultCvDesign,
  renderCvHtml,
  type CvRenderInput,
  type TemplateCategory,
  type TemplateMetadata,
} from '@nexcv/shared';
import { ArrowRight } from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/cn';
import { SAMPLE_PREVIEW_CV } from '../../lib/samplePreviewCv';
import { useTemplateBundlePreview } from '../builder/api/templateApi';

const A4_WIDTH_PX = 794;
const DEFAULT_CARD_SCALE = 320 / A4_WIDTH_PX;
const DEFAULT_ACCENT_COLOR = '#2563EB';
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
const HEADER_BLOCK_RE = /(<header\b[^>]*>)([\s\S]*?)(<\/header>)/i;
const SKELETON_KEYS = [0, 1, 2] as const;

const PREVIEW_PORTRAIT_FRAMING_CSS =
  'html,body{overflow:hidden;}' +
  'img.cv-photo,img.ats-photo,img.exec-photo,img.sb-photo,img.tech-photo,img.nexcv-preview-photo{object-fit:cover;object-position:top center;}';
const PREVIEW_PHOTO_CSS =
  '.nexcv-preview-header-row{display:flex;align-items:center;gap:16px;}' +
  '.nexcv-preview-header-body{min-width:0;flex:1;}' +
  '.nexcv-preview-photo{width:64px;height:64px;border-radius:9999px;object-fit:cover;object-position:top center;flex-shrink:0;border:2px solid rgba(15,20,41,0.12);box-shadow:0 2px 6px rgba(15,20,41,0.08);}';
const COMPACT_ATS_PREVIEW_CSS =
  '.ats-page{padding:28px 34px;}.ats-header{padding-bottom:12px;}.ats-contact{gap:4px 12px;margin-top:7px;}' +
  '.ats-photo{width:120px;height:120px;border-radius:10px;object-position:50% 18%;}.ats-title{padding-bottom:4px;margin-bottom:8px;}' +
  '.ats-entry{margin-bottom:9px;}.ats-rich,.ats-text,.ats-list{margin-top:4px;}' +
  '.ats-list li{margin-bottom:3px;}.ats-skill,.ats-compact{margin-bottom:4px;}';

interface PreviewPersona {
  photo: string;
  fullName?: string;
  headline?: string;
}

const SLUG_PERSONAS: Record<string, PreviewPersona> = {
  'classic-minimal': { photo: '/avatars/avatar-1.jpg', fullName: 'Elena Rostova', headline: 'Principal Product Designer · Design Systems' },
  'technical-clean': { photo: '/avatars/avatar-2.jpg', fullName: 'Daniel Patel', headline: 'Staff Software Engineer · Distributed Systems' },
  'executive-serif': { photo: '/avatars/avatar-3.jpg', fullName: 'Claire Bennett', headline: 'VP of Product Strategy · Digital Platforms' },
  'modern-two-column': { photo: '/avatars/avatar-4.jpg', fullName: 'Liam Carter', headline: 'Creative Design Lead · Brand & UI Architecture' },
  'compact-ats': { photo: '/avatars/avatar-5.jpg', fullName: 'Priya Nair', headline: 'Principal Systems Architect · Cloud & Reliability' },
};

const AVATAR_POOL = ['/avatars/avatar-1.jpg', '/avatars/avatar-2.jpg', '/avatars/avatar-3.jpg', '/avatars/avatar-4.jpg', '/avatars/avatar-5.jpg'] as const;
const avatarDataUrlCache = new Map<string, string>();
const avatarInflightCache = new Map<string, Promise<string | null>>();

function resolvePersonaForSlug(slug: string): PreviewPersona {
  const known = SLUG_PERSONAS[slug];
  if (known) return known;
  let hash = 0;
  for (let i = 0; i < slug.length; i += 1) hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  return { photo: AVATAR_POOL[hash % AVATAR_POOL.length]! };
}

function resolveFallbackAvatarUrl(avatarPath: string): string {
  const origin = typeof window !== 'undefined' ? window.location?.origin : undefined;
  return origin && origin !== 'null' ? `${origin}${avatarPath}` : avatarPath;
}

function loadAvatarDataUrl(avatarPath: string): Promise<string | null> {
  const cached = avatarDataUrlCache.get(avatarPath);
  if (cached) return Promise.resolve(cached);
  const inflight = avatarInflightCache.get(avatarPath);
  if (inflight) return inflight;

  const task = (async (): Promise<string | null> => {
    try {
      if (typeof fetch !== 'function' || typeof FileReader === 'undefined') return null;
      const res = await fetch(avatarPath);
      if (!res.ok) return null;
      const contentType = res.headers.get('content-type') ?? '';
      if (contentType && !contentType.toLowerCase().startsWith('image/')) return null;
      const blob = await res.blob();
      if (!blob || blob.size === 0 || (blob.type && !blob.type.toLowerCase().startsWith('image/'))) return null;
      const dataUrl = await new Promise<string | null>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const out = typeof reader.result === 'string' ? reader.result : null;
          resolve(out && out.startsWith('data:image/') ? out : null);
        };
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      });
      if (dataUrl) avatarDataUrlCache.set(avatarPath, dataUrl);
      return dataUrl;
    } catch {
      return null;
    } finally {
      avatarInflightCache.delete(avatarPath);
    }
  })();

  avatarInflightCache.set(avatarPath, task);
  return task;
}

function usePreviewAvatarDataUrl(avatarPath: string, enabled: boolean): string {
  const [loadedUrl, setLoadedUrl] = useState<string | null>(() => avatarDataUrlCache.get(avatarPath) ?? null);

  useEffect(() => {
    if (!enabled || avatarDataUrlCache.has(avatarPath)) return undefined;
    let cancelled = false;
    void loadAvatarDataUrl(avatarPath).then((url) => {
      if (!cancelled && url) setLoadedUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [avatarPath, enabled]);

  return avatarDataUrlCache.get(avatarPath) ?? loadedUrl ?? resolveFallbackAvatarUrl(avatarPath);
}

const CATEGORY_LABELS: Record<TemplateCategory, string> = { ats: 'ATS', modern: 'Modern', tech: 'Tech', executive: 'Executive' };

export interface TemplateCarouselCardProps {
  template: TemplateMetadata;
  isCenter?: boolean;
  isDecorativePeek?: boolean;
}

const resolveAccentColor = (color?: string): string => (color && HEX_COLOR_RE.test(color) ? color : DEFAULT_ACCENT_COLOR);

function WireframeBlock({ accent, headingWidth, lines }: { accent: string; headingWidth: string; lines: readonly string[] }) {
  return (
    <div className="space-y-1.5">
      <div className={cn('h-1 rounded-[1px]', headingWidth)} style={{ backgroundColor: accent }} />
      {lines.map((width, index) => (
        <div key={index} className={cn('h-1 rounded-[1px]', width, index === lines.length - 1 ? 'bg-surface-subtle' : 'bg-border')} />
      ))}
    </div>
  );
}

function ArchitecturalWireframe({ category, accentColor }: { category: TemplateCategory; accentColor: string }) {
  if (category === 'modern') {
    return (
      <div aria-hidden="true" className="grid h-full w-full grid-cols-[31%_1fr] bg-surface">
        <div className="flex flex-col gap-3 border-r border-border/70 bg-canvas/80 p-3.5">
          <div className="h-1.5 w-full rounded-[1px]" style={{ backgroundColor: accentColor }} />
          <div className="h-2.5 w-4/5 rounded-[1px] bg-ink/20" />
          <WireframeBlock accent={accentColor} headingWidth="w-2/3" lines={['w-full', 'w-3/4', 'w-5/6']} />
        </div>
        <div className="flex flex-col gap-3.5 p-3.5">
          <div className="h-3 w-3/4 rounded-[1px] bg-ink/20" />
          <WireframeBlock accent={accentColor} headingWidth="w-1/3" lines={['w-full', 'w-11/12', 'w-4/5']} />
          <WireframeBlock accent={accentColor} headingWidth="w-2/5" lines={['w-full', 'w-5/6', 'w-3/4']} />
        </div>
      </div>
    );
  }
  const isCentered = category === 'executive';
  return (
    <div aria-hidden="true" className="flex h-full w-full flex-col bg-surface">
      {category === 'tech' && <div className="h-1.5 w-full shrink-0" style={{ backgroundColor: accentColor }} />}
      <div className="flex flex-1 flex-col gap-3.5 p-4">
        <div className={cn('flex flex-col gap-1.5 pb-1', isCentered && 'items-center')}>
          <div className="h-3 w-3/5 rounded-[1px] bg-ink/20" />
          <div className={cn('h-1.5 rounded-[1px] bg-border-strong/75', isCentered ? 'w-2/5' : 'w-4/5')} />
          {category !== 'tech' && <div className="mt-1 h-[2px] w-full" style={{ backgroundColor: accentColor }} />}
        </div>
        {category === 'tech' && (
          <div className="flex flex-wrap gap-1.5">
            {['w-9', 'w-11', 'w-8', 'w-10'].map((w) => (
              <div key={w} className={cn('h-2 rounded-[2px] bg-surface-subtle ring-1 ring-border', w)} />
            ))}
          </div>
        )}
        <WireframeBlock accent={accentColor} headingWidth="w-1/3" lines={['w-full', 'w-11/12', 'w-4/5']} />
        <WireframeBlock accent={accentColor} headingWidth="w-2/5" lines={['w-full', 'w-5/6', 'w-3/4']} />
        <WireframeBlock accent={accentColor} headingWidth="w-1/4" lines={['w-5/6', 'w-2/3']} />
      </div>
    </div>
  );
}

export function TemplateShowcaseSkeleton() {
  return (
    <div role="status" aria-label="Loading templates" className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-3">
      {SKELETON_KEYS.map((key) => (
        <div key={key} className="rounded-[22px] border border-border bg-surface p-3.5 shadow-studio-xs">
          <div className="aspect-[210/297] w-full animate-pulse rounded-[14px] bg-surface-subtle" />
          <div className="mt-3.5 flex items-start justify-between gap-3 px-1 pb-0.5">
            <div className="space-y-2">
              <div className="h-4 w-32 animate-pulse rounded bg-surface-subtle" />
              <div className="h-3 w-20 animate-pulse rounded bg-surface-subtle" />
            </div>
            <div className="h-6 w-14 animate-pulse rounded-full bg-surface-subtle" />
          </div>
        </div>
      ))}
    </div>
  );
}

export const TemplateCarouselCard = memo(function TemplateCarouselCard({ template, isCenter = false, isDecorativePeek = false }: TemplateCarouselCardProps) {
  const cardRef = useRef<HTMLElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState<boolean>(() => typeof IntersectionObserver === 'undefined');
  const [scale, setScale] = useState<number>(DEFAULT_CARD_SCALE);
  const setCardElement = useCallback((node: HTMLElement | null) => { cardRef.current = node; }, []);

  useEffect(() => {
    if (isVisible) return undefined;
    if (typeof IntersectionObserver === 'undefined') { setIsVisible(true); return undefined; }
    const element = cardRef.current;
    if (!element) return undefined;
    const observer = new IntersectionObserver(
      (entries) => { if (entries.some((entry) => entry.isIntersecting)) { setIsVisible(true); observer.disconnect(); } },
      { rootMargin: '0px', threshold: 0.05 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [isVisible]);

  useEffect(() => {
    const element = sheetRef.current;
    if (!element) return undefined;
    const updateScale = (width: number) => { if (width > 0) setScale(width / A4_WIDTH_PX); };
    updateScale(element.clientWidth);
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver((entries) => { updateScale(entries[0]?.contentRect.width ?? 0); });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const bundleQuery = useTemplateBundlePreview(template.slug, isVisible);
  const persona = useMemo(() => resolvePersonaForSlug(template.slug), [template.slug]);
  const avatarPhotoUrl = usePreviewAvatarDataUrl(persona.photo, isVisible);

  const renderedHtml = useMemo<string | null>(() => {
    const bundle = bundleQuery.data;
    if (!bundle || bundle.slug !== template.slug || bundle.html.trim().length === 0) return null;
    const mergedDesign = { ...createDefaultCvDesign(), ...bundle.defaultDesign };
    const isCompactAts = bundle.slug === 'compact-ats';
    const previewDesign = isCompactAts
      ? {
          ...mergedDesign,
          fontScale: Math.max(mergedDesign.fontScale, 1.0),
          lineHeight: Math.max(mergedDesign.lineHeight, 1.48),
          sectionGap: Math.max(mergedDesign.sectionGap, 16),
        }
      : mergedDesign;
    const previewCv: CvRenderInput = {
      ...SAMPLE_PREVIEW_CV,
      content: {
        ...SAMPLE_PREVIEW_CV.content,
        personal: {
          ...SAMPLE_PREVIEW_CV.content.personal,
          ...(persona.fullName ? { fullName: persona.fullName } : {}),
          ...(persona.headline ? { headline: persona.headline } : {}),
          photoUrl: avatarPhotoUrl,
        },
      },
      design: previewDesign,
    };

    let html = bundle.html;
    let css = `${bundle.css}\n${PREVIEW_PORTRAIT_FRAMING_CSS}${isCompactAts ? `\n${COMPACT_ATS_PREVIEW_CSS}` : ''}`;
    if (!/photoUrl/i.test(html) && HEADER_BLOCK_RE.test(html)) {
      html = html.replace(
        HEADER_BLOCK_RE,
        (_match, openTag: string, inner: string, closeTag: string) =>
          `${openTag}<div class="nexcv-preview-header-row"><img class="nexcv-preview-photo" src="{{personal.photoUrl}}" alt="" /><div class="nexcv-preview-header-body">${inner}</div></div>${closeTag}`,
      );
      css = `${css}\n${PREVIEW_PHOTO_CSS}`;
    }

    try {
      return renderCvHtml(previewCv, { html, css }, { forPdf: false });
    } catch {
      return null;
    }
  }, [avatarPhotoUrl, bundleQuery.data, persona.fullName, persona.headline, template.slug]);

  const accentColor = resolveAccentColor(template.defaultDesign.accentColor);
  const cardClasses = cn(
    'group flex h-full flex-col rounded-[22px] border bg-surface p-3.5 will-change-transform transition-all duration-200',
    isCenter
      ? 'border-accent/35 shadow-studio-md ring-1 ring-accent/10 hover:border-accent/55'
      : 'border-border shadow-studio-xs hover:border-accent/45 hover:shadow-studio-md',
  );

  const innerContent = (
    <>
      <div
        ref={sheetRef}
        className="relative aspect-[210/297] w-full overflow-hidden rounded-[14px] border border-border/80 bg-[#F5F7FB]"
      >
        {renderedHtml ? (
          <iframe
            sandbox=""
            title={`${template.name} preview`}
            srcDoc={renderedHtml}
            tabIndex={-1}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 block h-[1123px] w-[794px] origin-top-left border-0 bg-surface"
            style={{ transform: `scale(${scale})` }}
          />
        ) : (
          <ArchitecturalWireframe category={template.category} accentColor={accentColor} />
        )}

        <div
          className={cn(
            'pointer-events-none absolute inset-0 flex items-end justify-center p-4',
            'bg-gradient-to-t from-primary/75 via-primary/20 to-transparent max-sm:from-primary/60 max-sm:via-transparent',
            'opacity-0 transition-opacity duration-200',
            !isDecorativePeek &&
              'group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 max-sm:pointer-events-auto max-sm:opacity-100',
          )}
        >
          <Link
            to={`/builder?template=${encodeURIComponent(template.slug)}`}
            tabIndex={isDecorativePeek ? -1 : undefined}
            aria-hidden={isDecorativePeek || undefined}
            draggable={false}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-white shadow-studio-md',
              'translate-y-2 transition-all duration-200 hover:bg-accent-hover',
              'group-hover:translate-y-0 group-focus-within:translate-y-0 max-sm:translate-y-0',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
              isDecorativePeek && 'pointer-events-none',
            )}
          >
            <span>Use template</span>
            <span className="sr-only"> ({template.name})</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div className="mt-3.5 flex items-start justify-between gap-3 px-1 pb-0.5">
        <div className="min-w-0">
          {isDecorativePeek ? (
            <p className="truncate font-display text-base font-semibold tracking-[-0.015em] text-ink">{template.name}</p>
          ) : (
            <h3 className="truncate font-display text-base font-semibold tracking-[-0.015em] text-ink">{template.name}</h3>
          )}
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-muted">
            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full ring-1 ring-ink/10" style={{ backgroundColor: accentColor }} />
            <span className="truncate">{template.defaultDesign.fontFamily}</span>
          </p>
        </div>

        <span className="shrink-0 rounded-full bg-surface-subtle px-2.5 py-1 text-xs font-medium text-ink-secondary transition-colors duration-200 group-hover:bg-accent-soft group-hover:text-accent">
          {CATEGORY_LABELS[template.category]}
        </span>
      </div>
    </>
  );

  return isDecorativePeek ? (
    <div ref={setCardElement} aria-hidden="true" className={cardClasses}>{innerContent}</div>
  ) : (
    <article ref={setCardElement} className={cardClasses}>{innerContent}</article>
  );
});
