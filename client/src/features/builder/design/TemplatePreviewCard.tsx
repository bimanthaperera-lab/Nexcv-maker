import {
  createDefaultCvDesign,
  renderCvHtml,
  type CvRenderInput,
  type TemplateCategory,
  type TemplateMetadata,
} from '@nexcv/shared';
import { Check } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Badge } from '../../../components/ui';
import { cn } from '../../../lib/cn';
import { SAMPLE_PREVIEW_CV } from '../../../lib/samplePreviewCv';
import { useTemplateBundlePreview } from '../api/templateApi';

const A4_WIDTH_PX = 794;
const DEFAULT_PREVIEW_SCALE = 0.19;
const DEFAULT_ACCENT_COLOR = '#2563EB';
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
const PREVIEW_PORTRAIT_FRAMING_CSS =
  'html,body{overflow:hidden;}img.cv-photo,img.ats-photo,img.exec-photo,img.sb-photo,img.tech-photo{object-fit:cover;object-position:top center;}';

const AVATAR_POOL = ['/avatars/avatar-1.jpg', '/avatars/avatar-2.jpg', '/avatars/avatar-3.jpg', '/avatars/avatar-4.jpg', '/avatars/avatar-5.jpg'] as const;
const SLUG_AVATARS: Record<string, string> = {
  'classic-minimal': '/avatars/avatar-1.jpg', 'technical-clean': '/avatars/avatar-2.jpg',
  'executive-serif': '/avatars/avatar-3.jpg', 'modern-two-column': '/avatars/avatar-4.jpg',
  'compact-ats': '/avatars/avatar-5.jpg',
};
const avatarDataUrlCache = new Map<string, string>();
const avatarInflightCache = new Map<string, Promise<string | null>>();

function resolveAvatarForSlug(slug: string): string {
  const known = SLUG_AVATARS[slug];
  if (known) return known;
  let hash = 0;
  for (let i = 0; i < slug.length; i += 1) hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  return AVATAR_POOL[hash % AVATAR_POOL.length]!;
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
        reader.onloadend = () => resolve(typeof reader.result === 'string' && reader.result.startsWith('data:image/') ? reader.result : null);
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
  const [loaded, setLoaded] = useState<{ path: string; url: string } | null>(null);
  useEffect(() => {
    if (!enabled || avatarDataUrlCache.has(avatarPath)) return undefined;
    let cancelled = false;
    void loadAvatarDataUrl(avatarPath).then((url) => {
      if (!cancelled && url) setLoaded({ path: avatarPath, url });
    });
    return () => { cancelled = true; };
  }, [avatarPath, enabled]);
  return avatarDataUrlCache.get(avatarPath) ?? (loaded?.path === avatarPath ? loaded.url : null) ?? resolveFallbackAvatarUrl(avatarPath);
}

const CATEGORY_LABELS: Record<TemplateCategory, string> = {
  ats: 'ATS', modern: 'Modern', tech: 'Tech', executive: 'Executive',
};

export interface TemplatePreviewCardProps {
  template: TemplateMetadata;
  isSelected: boolean;
  isLoadingSelection: boolean;
  onSelect: (template: TemplateMetadata) => void;
}

function getSafePreviewImageUrl(rawUrl: string | null | undefined): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

const resolveAccentColor = (color: string): string =>
  HEX_COLOR_RE.test(color) ? color : DEFAULT_ACCENT_COLOR;

function SchematicSection({ accent, heading, bars }: { accent: string; heading: string; bars: readonly string[] }) {
  return (
    <div className="space-y-1.5">
      <div className={cn('h-1 rounded-[1px]', heading)} style={{ backgroundColor: accent }} />
      {bars.map((width, idx) => (
        <div
          key={idx}
          className={cn('h-1 rounded-[1px]', width, idx === bars.length - 1 ? 'bg-surface-subtle' : 'bg-border')}
        />
      ))}
    </div>
  );
}

function SpecimenPlaceholder({ category, accentColor }: { category: TemplateCategory; accentColor: string }) {
  if (category === 'modern') {
    return (
      <div aria-hidden="true" className="grid h-full w-full grid-cols-[32%_1fr] bg-surface">
        <div className="flex flex-col gap-2 border-r border-border/70 bg-canvas/80 p-2.5">
          <div className="h-1.5 w-full rounded-[1px]" style={{ backgroundColor: accentColor }} />
          <div className="h-2 w-4/5 rounded-[1px] bg-ink/20" />
          <div className="mt-1 space-y-1">
            {['w-full bg-border-strong/70', 'w-3/4 bg-border', 'w-5/6 bg-border'].map((cls, i) => (
              <div key={i} className={cn('h-1 rounded-[1px]', cls)} />
            ))}
          </div>
          <div className="mt-2 space-y-1">
            <div className="h-1 w-2/3 rounded-[1px] bg-border-strong/60" />
            <div className="h-1 w-full rounded-[1px] bg-border" />
          </div>
        </div>
        <div className="flex flex-col gap-2.5 p-2.5">
          <div className="space-y-1">
            <div className="h-2.5 w-3/4 rounded-[1px] bg-ink/25" />
            <div className="h-1 w-1/2 rounded-[1px] bg-border-strong/80" />
          </div>
          <SchematicSection accent={accentColor} heading="w-1/3" bars={['w-full', 'w-11/12', 'w-4/5']} />
          <SchematicSection accent={accentColor} heading="w-2/5" bars={['w-full', 'w-5/6', 'w-3/4']} />
        </div>
      </div>
    );
  }

  if (category === 'tech') {
    return (
      <div aria-hidden="true" className="flex h-full w-full flex-col bg-surface">
        <div className="h-1 w-full shrink-0" style={{ backgroundColor: accentColor }} />
        <div className="flex flex-1 flex-col gap-2.5 p-2.5">
          <div className="flex items-start justify-between gap-2 border-b border-border pb-2">
            <div className="w-3/5 space-y-1">
              <div className="h-2.5 w-4/5 rounded-[1px] bg-ink/25" />
              <div className="h-1 w-3/5 rounded-[1px] bg-border-strong/80" />
            </div>
            <div className="w-1/3 space-y-1">
              <div className="ml-auto h-1 w-full rounded-[1px] bg-border" />
              <div className="ml-auto h-1 w-3/4 rounded-[1px] bg-border" />
            </div>
          </div>
          <div className="flex flex-wrap gap-1">
            {['w-7', 'w-9', 'w-6', 'w-8'].map((w) => (
              <div key={w} className={cn('h-2 rounded-[2px] bg-surface-subtle ring-1 ring-border', w)} />
            ))}
          </div>
          <SchematicSection accent={accentColor} heading="w-1/3" bars={['w-full', 'w-11/12', 'w-5/6']} />
          <SchematicSection accent={accentColor} heading="w-2/5" bars={['w-full', 'w-4/5']} />
        </div>
      </div>
    );
  }

  const centeredHeader = category === 'executive';
  return (
    <div aria-hidden="true" className="flex h-full w-full flex-col gap-2.5 bg-surface p-2.5">
      <div className={cn('flex flex-col gap-1.5 pb-1', centeredHeader && 'items-center')}>
        <div className="h-2.5 w-3/5 rounded-[1px] bg-ink/25" />
        <div className={cn('h-1 rounded-[1px] bg-border-strong/80', centeredHeader ? 'w-2/5' : 'w-4/5')} />
        <div className="h-[2px] w-full" style={{ backgroundColor: accentColor }} />
      </div>
      <SchematicSection accent={accentColor} heading="w-1/3" bars={['w-full', 'w-11/12', 'w-4/5']} />
      <SchematicSection accent={accentColor} heading="w-2/5" bars={['w-full', 'w-5/6', 'w-3/4']} />
      <SchematicSection accent={accentColor} heading="w-1/4" bars={['w-5/6', 'w-2/3']} />
    </div>
  );
}

export function TemplatePreviewCard({ template, isSelected, isLoadingSelection, onSelect }: TemplatePreviewCardProps) {
  const cardRef = useRef<HTMLButtonElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState<boolean>(() => typeof IntersectionObserver === 'undefined');
  const [scale, setScale] = useState<number>(DEFAULT_PREVIEW_SCALE);
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);

  const safePreviewImageUrl = useMemo(() => getSafePreviewImageUrl(template.previewImageUrl), [template.previewImageUrl]);
  const imgError = safePreviewImageUrl !== null && failedImageUrl === safePreviewImageUrl;
  const usePreviewImage = safePreviewImageUrl !== null && !imgError;

  useEffect(() => {
    if (isVisible) return undefined;
    if (typeof IntersectionObserver === 'undefined') { setIsVisible(true); return undefined; }
    const element = cardRef.current;
    if (!element) return undefined;
    const observer = new IntersectionObserver(
      (entries) => { if (entries.some((entry) => entry.isIntersecting)) { setIsVisible(true); observer.disconnect(); } },
      { rootMargin: '120px' },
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

  const bundleQuery = useTemplateBundlePreview(template.slug, isVisible && !usePreviewImage);
  const avatarPath = useMemo(() => resolveAvatarForSlug(template.slug), [template.slug]);
  const avatarPhotoUrl = usePreviewAvatarDataUrl(avatarPath, isVisible && !usePreviewImage);

  const renderedDoc = useMemo<string | null>(() => {
    const bundle = bundleQuery.data;
    if (usePreviewImage || !bundle || bundle.html.trim().length === 0) return null;

    const previewCv: CvRenderInput = {
      ...SAMPLE_PREVIEW_CV,
      content: {
        ...SAMPLE_PREVIEW_CV.content,
        personal: { ...SAMPLE_PREVIEW_CV.content.personal, photoUrl: avatarPhotoUrl },
      },
      design: { ...createDefaultCvDesign(), ...template.defaultDesign },
    };
    const css = `${bundle.css}\n${PREVIEW_PORTRAIT_FRAMING_CSS}`;
    try {
      return renderCvHtml(previewCv, { html: bundle.html, css }, { forPdf: false });
    } catch {
      return null;
    }
  }, [avatarPhotoUrl, bundleQuery.data, template.defaultDesign, usePreviewImage]);

  const safeAccent = resolveAccentColor(template.defaultDesign.accentColor);

  return (
    <button
      ref={cardRef}
      type="button"
      aria-pressed={isSelected}
      disabled={isLoadingSelection}
      onClick={() => onSelect(template)}
      className={cn(
        'group flex w-full cursor-pointer flex-col overflow-hidden rounded-2xl border bg-surface text-left transition-all duration-150',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-wait disabled:opacity-80',
        isSelected
          ? 'border-accent ring-2 ring-accent/20 shadow-[0_10px_24px_-10px_rgba(124,42,232,0.22)]'
          : 'border-border shadow-studio-xs hover:border-border-strong hover:shadow-studio-md',
      )}
    >
      <div className="studio-drafting-mat relative border-b border-border p-3">
        {isSelected && (
          <span
            aria-hidden="true"
            className="absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold text-white shadow-studio-xs"
          >
            <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
            <span>Active</span>
          </span>
        )}

        <div
          ref={sheetRef}
          className="relative aspect-[210/297] w-full overflow-hidden rounded-[3px] border border-border/80 bg-surface shadow-[0_8px_20px_-8px_rgba(15,20,41,0.16),0_2px_6px_-1px_rgba(15,20,41,0.06)] transition-transform duration-200 group-hover:-translate-y-0.5"
        >
          {usePreviewImage ? (
            <img
              src={safePreviewImageUrl}
              alt=""
              aria-hidden="true"
              loading="lazy"
              onError={() => setFailedImageUrl(safePreviewImageUrl)}
              className="h-full w-full object-cover object-top"
            />
          ) : renderedDoc ? (
            <iframe
              sandbox=""
              title={`${template.name} preview`}
              srcDoc={renderedDoc}
              tabIndex={-1}
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-0 block h-[1123px] w-[794px] origin-top-left border-0 bg-surface"
              style={{ transform: `scale(${scale})` }}
            />
          ) : (
            <SpecimenPlaceholder category={template.category} accentColor={safeAccent} />
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display truncate text-sm font-bold tracking-[-0.01em] text-ink">
            {template.name}
          </span>
          {isLoadingSelection ? (
            <span className="shrink-0 text-[11px] font-medium text-accent">Applying…</span>
          ) : (
            <span
              aria-hidden="true"
              className="h-3 w-3 shrink-0 rounded-full ring-1 ring-ink/10"
              style={{ backgroundColor: safeAccent }}
            />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="neutral" className="!px-2 !py-0 text-[10px] leading-4">
            {CATEGORY_LABELS[template.category]}
          </Badge>
          {template.tier === 'pro' && (
            <Badge variant="accent" className="!px-2 !py-0 text-[10px] leading-4">
              Pro
            </Badge>
          )}
        </div>
      </div>
    </button>
  );
}
