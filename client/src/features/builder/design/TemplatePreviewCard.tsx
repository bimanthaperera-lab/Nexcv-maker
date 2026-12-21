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

function resolveAccentColor(color: string): string {
  return HEX_COLOR_RE.test(color) ? color : DEFAULT_ACCENT_COLOR;
}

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

export function TemplatePreviewCard({
  template,
  isSelected,
  isLoadingSelection,
  onSelect,
}: TemplatePreviewCardProps) {
  const cardRef = useRef<HTMLButtonElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState<boolean>(
    () => typeof IntersectionObserver === 'undefined',
  );
  const [scale, setScale] = useState<number>(DEFAULT_PREVIEW_SCALE);
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);

  const safePreviewImageUrl = useMemo(
    () => getSafePreviewImageUrl(template.previewImageUrl),
    [template.previewImageUrl],
  );
  const imgError = safePreviewImageUrl !== null && failedImageUrl === safePreviewImageUrl;
  const usePreviewImage = safePreviewImageUrl !== null && !imgError;

  useEffect(() => {
    if (isVisible) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return undefined;
    }
    const element = cardRef.current;
    if (!element) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setIsVisible(true);
        observer.disconnect();
      },
      { rootMargin: '120px' },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [isVisible]);

  useEffect(() => {
    const element = sheetRef.current;
    if (!element) return undefined;

    const updateScale = (width: number) => {
      if (width > 0) setScale(width / A4_WIDTH_PX);
    };
    updateScale(element.clientWidth);
    if (typeof ResizeObserver === 'undefined') return undefined;

    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0;
      updateScale(width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const bundleQuery = useTemplateBundlePreview(template.slug, isVisible && !usePreviewImage);

  const renderedDoc = useMemo<string | null>(() => {
    const bundle = bundleQuery.data;
    if (usePreviewImage || !bundle || bundle.html.trim().length === 0) return null;

    const previewCv: CvRenderInput = {
      ...SAMPLE_PREVIEW_CV,
      design: { ...createDefaultCvDesign(), ...template.defaultDesign },
    };
    try {
      return renderCvHtml(previewCv, { html: bundle.html, css: bundle.css }, { forPdf: false });
    } catch {
      return null;
    }
  }, [bundleQuery.data, template.defaultDesign, usePreviewImage]);

  const safeAccent = resolveAccentColor(template.defaultDesign.accentColor);

  return (
    <button
      ref={cardRef}
      type="button"
      aria-pressed={isSelected}
      disabled={isLoadingSelection}
      onClick={() => onSelect(template)}
      className={cn(
        'group flex w-full flex-col overflow-hidden rounded-lg border bg-surface text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-wait disabled:opacity-80',
        isSelected
          ? 'border-accent ring-1 ring-accent/30'
          : 'border-border hover:border-border-strong',
      )}
    >
      <div className="relative border-b border-border bg-canvas p-2">
        {isSelected && (
          <span
            aria-hidden="true"
            className="absolute right-3 top-3 z-10 inline-flex h-5 w-5 items-center justify-center rounded-full bg-accent text-white shadow-studio-xs"
          >
            <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
          </span>
        )}

        <div
          ref={sheetRef}
          className="relative aspect-[210/297] w-full overflow-hidden rounded-[2px] border border-border bg-surface shadow-studio-xs"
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

      <div className="flex flex-1 flex-col gap-1.5 p-2.5">
        <div className="flex items-center justify-between gap-1.5">
          <span className="truncate text-xs font-semibold text-ink">{template.name}</span>
          {isLoadingSelection && (
            <span className="shrink-0 text-[11px] font-medium text-accent">Applying…</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <Badge variant="neutral" className="px-1.5 py-0 text-[10px] leading-4">
            {CATEGORY_LABELS[template.category]}
          </Badge>
          {template.tier === 'pro' && (
            <Badge variant="accent" className="px-1.5 py-0 text-[10px] leading-4">
              Pro
            </Badge>
          )}
        </div>

        <div className="mt-auto flex items-center gap-1.5 pt-0.5">
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full ring-1 ring-ink/10"
            style={{ backgroundColor: safeAccent }}
          />
          <span className="truncate text-[11px] text-ink-secondary">
            {template.defaultDesign.fontFamily}
          </span>
        </div>
      </div>
    </button>
  );
}
