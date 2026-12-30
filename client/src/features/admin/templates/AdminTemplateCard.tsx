import {
  createDefaultCvDesign,
  renderCvHtml,
  type CvRenderInput,
  type TemplateCategory,
  type TemplateMetadata,
} from '@nexcv/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../../../components/ui';
import { cn } from '../../../lib/cn';
import { useAdminTemplateBundlePreview } from '../api/adminTemplatesApi';
import { SAMPLE_PREVIEW_CV } from './sampleCvData';

const A4_WIDTH_PX = 794;
const DEFAULT_PREVIEW_SCALE = 176 / A4_WIDTH_PX;
const DEFAULT_ACCENT_COLOR = '#7C2AE8';
const HEX6_RE = /^#[0-9A-Fa-f]{6}$/;
const HEX3_RE = /^#([0-9A-Fa-f])([0-9A-Fa-f])([0-9A-Fa-f])$/;
const PREVIEW_PORTRAIT_FRAMING_CSS =
  'html,body{overflow:hidden;}img.cv-photo,img.ats-photo,img.exec-photo,img.sb-photo,img.tech-photo{object-fit:cover;object-position:top center;}';

export const TEMPLATE_CATEGORY_LABELS: Record<TemplateCategory, string> = {
  ats: 'ATS',
  modern: 'Modern',
  tech: 'Tech',
  executive: 'Executive',
};

export function resolveTemplateAccentColor(rawColor: string): string {
  const trimmed = rawColor.trim();
  if (HEX6_RE.test(trimmed)) return trimmed;
  const shortMatch = HEX3_RE.exec(trimmed);
  if (shortMatch) {
    return `#${shortMatch[1]}${shortMatch[1]}${shortMatch[2]}${shortMatch[2]}${shortMatch[3]}${shortMatch[3]}`;
  }
  return DEFAULT_ACCENT_COLOR;
}

export function TemplateStatusToggleButton({
  template,
  isToggling,
  stopPropagation = false,
  className,
  onToggle,
}: {
  template: TemplateMetadata;
  isToggling: boolean;
  stopPropagation?: boolean;
  className?: string;
  onToggle: (template: TemplateMetadata) => void;
}) {
  return (
    <button
      type="button"
      disabled={isToggling}
      aria-busy={isToggling || undefined}
      aria-label={template.isActive ? `Deactivate ${template.name}` : `Activate ${template.name}`}
      onClick={(event) => {
        if (stopPropagation) event.stopPropagation();
        onToggle(template);
      }}
      className={cn(
        'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors disabled:cursor-wait disabled:opacity-60',
        template.isActive
          ? 'border-success/30 bg-success-soft text-success hover:border-success/50'
          : 'border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn('h-1.5 w-1.5 shrink-0 rounded-full', template.isActive ? 'bg-success' : 'bg-ink-muted')}
      />
      <span>{isToggling ? '...' : template.isActive ? 'Active' : 'Inactive'}</span>
    </button>
  );
}

function SchematicSection({ accent, headingWidth, bars }: { accent: string; headingWidth: string; bars: readonly string[] }) {
  return (
    <div className="space-y-1.5">
      <div className={cn('h-1 rounded-[1px]', headingWidth)} style={{ backgroundColor: accent }} />
      {bars.map((width, index) => (
        <div
          key={index}
          className={cn('h-1 rounded-[1px]', width, index === bars.length - 1 ? 'bg-surface-subtle' : 'bg-border')}
        />
      ))}
    </div>
  );
}

function SpecimenPlaceholder({ category, accentColor }: { category: TemplateCategory; accentColor: string }) {
  if (category === 'modern') {
    return (
      <div aria-hidden="true" className="grid h-full w-full grid-cols-[33%_1fr] bg-surface">
        <div className="flex flex-col gap-2 bg-primary p-2.5">
          <div className="h-1.5 w-4/5 rounded-[1px] bg-white/80" />
          <div className="h-1 w-3/5 rounded-[1px] bg-[#C4B5FD]/80" />
          <div className="mt-1.5 space-y-1">
            {['w-full bg-white/25', 'w-4/5 bg-white/20', 'w-5/6 bg-white/20'].map((cls, i) => (
              <div key={i} className={cn('h-1 rounded-[1px]', cls)} />
            ))}
          </div>
          <div className="mt-2 space-y-1">
            <div className="h-1 w-2/3 rounded-[1px]" style={{ backgroundColor: accentColor }} />
            <div className="h-1 w-full rounded-[1px] bg-white/20" />
            <div className="h-1 w-3/4 rounded-[1px] bg-white/15" />
          </div>
        </div>
        <div className="flex flex-col gap-2.5 p-2.5">
          <SchematicSection accent={accentColor} headingWidth="w-2/5" bars={['w-full', 'w-11/12', 'w-3/4']} />
          <SchematicSection accent={accentColor} headingWidth="w-1/2" bars={['w-full', 'w-5/6', 'w-4/5']} />
          <SchematicSection accent={accentColor} headingWidth="w-1/3" bars={['w-11/12', 'w-2/3']} />
        </div>
      </div>
    );
  }

  if (category === 'tech') {
    return (
      <div aria-hidden="true" className="flex h-full w-full flex-col bg-surface">
        <div className="h-1 w-full shrink-0" style={{ backgroundColor: accentColor }} />
        <div className="flex flex-1 flex-col gap-2.5 p-3">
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
            {['w-7', 'w-9', 'w-6', 'w-8'].map((width) => (
              <div key={width} className={cn('h-2 rounded-[2px] bg-surface-subtle ring-1 ring-border', width)} />
            ))}
          </div>
          <SchematicSection accent={accentColor} headingWidth="w-1/3" bars={['w-full', 'w-11/12', 'w-5/6']} />
          <SchematicSection accent={accentColor} headingWidth="w-2/5" bars={['w-full', 'w-4/5']} />
        </div>
      </div>
    );
  }

  const centeredHeader = category === 'executive';
  return (
    <div aria-hidden="true" className="flex h-full w-full flex-col gap-2.5 bg-surface p-3">
      <div className={cn('flex flex-col gap-1.5 pb-1', centeredHeader && 'items-center')}>
        <div className="h-2.5 w-3/5 rounded-[1px] bg-ink/25" />
        <div className={cn('h-1 rounded-[1px] bg-border-strong/80', centeredHeader ? 'w-2/5' : 'w-4/5')} />
        <div className="h-[2px] w-full" style={{ backgroundColor: accentColor }} />
      </div>
      <SchematicSection accent={accentColor} headingWidth="w-1/3" bars={['w-full', 'w-11/12', 'w-4/5']} />
      <SchematicSection accent={accentColor} headingWidth="w-2/5" bars={['w-full', 'w-5/6', 'w-3/4']} />
      <SchematicSection accent={accentColor} headingWidth="w-1/4" bars={['w-5/6', 'w-2/3']} />
    </div>
  );
}

export interface AdminTemplateCardProps {
  template: TemplateMetadata;
  isToggling: boolean;
  onSelect: (slug: string) => void;
  onToggleStatus: (template: TemplateMetadata) => void;
}

export function AdminTemplateCard({
  template,
  isToggling,
  onSelect,
  onToggleStatus,
}: AdminTemplateCardProps) {
  const cardRef = useRef<HTMLElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState<boolean>(() => typeof IntersectionObserver === 'undefined');
  const [scale, setScale] = useState<number>(DEFAULT_PREVIEW_SCALE);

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
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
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

  const bundleQuery = useAdminTemplateBundlePreview(template.slug, isVisible);

  const renderedDoc = useMemo<string | null>(() => {
    const bundle = bundleQuery.data;
    if (!bundle || bundle.html.trim().length === 0) return null;
    const previewCv: CvRenderInput = {
      ...SAMPLE_PREVIEW_CV,
      design: { ...createDefaultCvDesign(), ...template.defaultDesign },
    };
    try {
      return renderCvHtml(
        previewCv,
        { html: bundle.html, css: `${bundle.css}\n${PREVIEW_PORTRAIT_FRAMING_CSS}` },
        { forPdf: false },
      );
    } catch {
      return null;
    }
  }, [bundleQuery.data, template.defaultDesign]);

  const safeAccent = resolveTemplateAccentColor(template.defaultDesign.accentColor);

  return (
    <article
      ref={cardRef}
      className="group flex flex-col overflow-hidden rounded-xl border border-border bg-surface transition-[border-color,box-shadow] duration-150 hover:border-border-strong hover:shadow-[0_8px_22px_-12px_rgba(15,20,41,0.14)]"
    >
      <div
        role="presentation"
        onClick={() => onSelect(template.slug)}
        className="studio-drafting-mat relative flex h-[236px] cursor-pointer items-start justify-center overflow-hidden border-b border-border pt-[22px]"
      >
        <div className="pointer-events-none absolute left-2.5 right-2.5 top-2.5 z-10 flex items-center justify-between gap-2">
          <span
            className={cn(
              'pointer-events-auto rounded-[5px] border px-2 py-0.5 text-[10.5px] font-medium leading-4 shadow-studio-xs',
              template.tier === 'pro'
                ? 'border-accent/20 bg-accent-soft text-accent'
                : 'border-border bg-surface text-ink-secondary',
            )}
          >
            {template.tier === 'pro' ? 'Pro' : 'Free'}
          </span>
          <TemplateStatusToggleButton
            template={template}
            isToggling={isToggling}
            stopPropagation
            className="pointer-events-auto shadow-studio-xs"
            onToggle={onToggleStatus}
          />
        </div>

        <div
          ref={sheetRef}
          className="relative aspect-[210/297] w-[176px] shrink-0 overflow-hidden rounded-[2px] border border-ink/10 bg-surface shadow-[0_10px_24px_-8px_rgba(15,20,41,0.18),0_2px_6px_rgba(15,20,41,0.05)] transition-transform duration-200 group-hover:-translate-y-1"
        >
          {renderedDoc ? (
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

      <div className="flex flex-1 flex-col gap-2 px-4 pb-3.5 pt-[15px]">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-display truncate text-[15px] font-bold tracking-[-0.015em] text-ink">
            {template.name}
          </h3>
          <span className="shrink-0 rounded-[5px] border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[10.5px] font-medium tabular-nums text-ink-secondary">
            v{template.version}
          </span>
        </div>

        <p className="line-clamp-2 text-[12.5px] leading-[1.45] text-ink-secondary">
          {template.description.trim() || 'Custom A4 resume template.'}
        </p>

        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
          <span
            aria-hidden="true"
            title={safeAccent}
            className="h-2.5 w-2.5 shrink-0 rounded-full border border-ink/15"
            style={{ backgroundColor: safeAccent }}
          />
          <span className="min-w-0 truncate font-mono text-[11px] text-ink-secondary">
            {template.slug}
          </span>
          <span className="ml-auto shrink-0 rounded-[5px] border border-border bg-surface-subtle px-1.5 py-0.5 text-[10.5px] font-medium text-ink-secondary">
            {TEMPLATE_CATEGORY_LABELS[template.category]}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border bg-canvas/60 px-4 py-2.5">
        <span className="truncate text-[11.5px] text-ink-muted">{template.defaultDesign.fontFamily}</span>
        <Button size="sm" variant="secondary" aria-label={`Edit ${template.name}`} onClick={() => onSelect(template.slug)}>
          Edit template
        </Button>
      </div>
    </article>
  );
}
