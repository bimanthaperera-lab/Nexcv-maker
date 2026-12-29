import type { TemplateMetadata } from '@nexcv/shared';
import { useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type TransitionEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button, buttonClasses } from '../../components/ui';
import { cn } from '../../lib/cn';
import { TemplateCarouselCard, TemplateShowcaseSkeleton } from './TemplateCarouselCard';

const CLONE_PAD = 3;
const DRAG_THRESHOLD_PX = 45;
const DEFAULT_METRICS = { viewportWidth: 1280, cardWidth: 316, gap: 24 };
const TRACK_TRANSITION = 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)';

const SIDE_ARROW_CLASS = cn(
  'absolute top-1/2 z-30 -translate-y-1/2 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full',
  'border border-border-strong/90 bg-surface/95 text-ink shadow-studio-md backdrop-blur-sm transition-all',
  'hover:scale-105 hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
);

export interface TemplateShowcaseSectionProps {
  templates: readonly TemplateMetadata[];
  isLoading: boolean;
  isError: boolean;
  isFetching: boolean;
  onRetry: () => void;
}

interface StripItem {
  key: string;
  template: TemplateMetadata;
  realIndex: number;
  isDecorativePeek: boolean;
}

function buildStaticStrip(templates: readonly TemplateMetadata[]): StripItem[] {
  const n = templates.length;
  if (n < 3) return [];
  const wrap = (idx: number) => ((idx % n) + n) % n;
  const makeClone = (prefix: string, realIndex: number, i: number): StripItem => ({
    key: `${prefix}-${i}`, template: templates[realIndex]!, realIndex, isDecorativePeek: true,
  });
  return [
    ...[wrap(n - 3), wrap(n - 2), n - 1].map((idx, i) => makeClone('clone-l', idx, i)),
    ...templates.map((template, realIndex): StripItem => ({ key: `real-${template.slug}`, template, realIndex, isDecorativePeek: false })),
    ...[0, 1, 2 % n].map((idx, i) => makeClone('clone-r', idx, i)),
  ];
}

function GalleryStatusCard({ role, dashed, title, description, actions }: { role?: 'alert'; dashed?: boolean; title: string; description: string; actions: ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <div role={role} className={cn('flex flex-col items-start justify-between gap-6 rounded-[22px] border bg-canvas p-6 sm:flex-row sm:items-center sm:p-8', dashed ? 'border-dashed border-border-strong' : 'border-border')}>
        <div className="space-y-1.5">
          <h3 className="font-display text-base font-semibold tracking-[-0.015em] text-ink">{title}</h3>
          <p className="max-w-[52ch] text-sm leading-relaxed text-ink-secondary">{description}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>
      </div>
    </div>
  );
}

export function TemplateShowcaseSection({ templates, isLoading, isError, isFetching, onRetry }: TemplateShowcaseSectionProps) {
  const [trackIndex, setTrackIndex] = useState<number>(CLONE_PAD);
  const [isAnimating, setIsAnimating] = useState<boolean>(false);
  const [metrics, setMetrics] = useState(DEFAULT_METRICS);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const firstSlideRef = useRef<HTMLDivElement | null>(null);
  const dragStartXRef = useRef<number>(0);
  const isDraggingRef = useRef<boolean>(false);
  const didDragRef = useRef<boolean>(false);

  const prefersReducedMotion = Boolean(useReducedMotion());
  const slideCount = templates.length;
  const safeActiveIndex = slideCount === 0 ? 0 : (((trackIndex - CLONE_PAD) % slideCount) + slideCount) % slideCount;
  const stripItems = useMemo(() => buildStaticStrip(templates), [templates]);

  useEffect(() => {
    if (slideCount < 3) return undefined;
    const measure = () => {
      const vp = viewportRef.current;
      if (!vp) return;
      const viewportWidth = vp.clientWidth;
      const cardWidth = firstSlideRef.current?.offsetWidth || DEFAULT_METRICS.cardWidth;
      const track = trackRef.current;
      const rawGap = track && typeof window !== 'undefined'
        ? Number.parseFloat(window.getComputedStyle(track).columnGap || window.getComputedStyle(track).gap)
        : Number.NaN;
      const gap = Number.isFinite(rawGap) && rawGap > 0 ? rawGap : DEFAULT_METRICS.gap;
      if (viewportWidth > 0 && cardWidth > 0) {
        setMetrics((prev) => (prev.viewportWidth === viewportWidth && prev.cardWidth === cardWidth && prev.gap === gap ? prev : { viewportWidth, cardWidth, gap }));
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined' || !viewportRef.current) return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(viewportRef.current);
    return () => observer.disconnect();
  }, [slideCount]);

  const computeTranslateX = useCallback(
    (index: number) => metrics.viewportWidth / 2 - metrics.cardWidth / 2 - index * (metrics.cardWidth + metrics.gap),
    [metrics],
  );

  const normalizeForRapidClick = useCallback((currentIdx: number): number => {
    if (slideCount < 3) return currentIdx;
    const normalized = currentIdx < CLONE_PAD ? currentIdx + slideCount : currentIdx >= CLONE_PAD + slideCount ? currentIdx - slideCount : currentIdx;
    if (normalized !== currentIdx && trackRef.current) {
      const track = trackRef.current;
      track.style.transition = 'none';
      track.style.transform = `translate3d(${computeTranslateX(normalized)}px, 0, 0)`;
      void track.offsetWidth;
      track.style.transition = '';
    }
    return normalized;
  }, [computeTranslateX, slideCount]);

  const stepBy = useCallback((delta: -1 | 1) => {
    if (slideCount <= 1) return;
    if (slideCount < 3 || prefersReducedMotion) {
      setIsAnimating(false);
      setTrackIndex((prev) => CLONE_PAD + ((((prev - CLONE_PAD + delta) % slideCount) + slideCount) % slideCount));
      return;
    }
    const base = normalizeForRapidClick(trackIndex);
    setIsAnimating(true);
    setTrackIndex(base + delta);
  }, [normalizeForRapidClick, prefersReducedMotion, slideCount, trackIndex]);

  const goToSlide = useCallback((targetIdx: number) => {
    if (slideCount <= 1 || targetIdx === safeActiveIndex) return;
    if (slideCount < 3 || prefersReducedMotion) {
      setIsAnimating(false);
      setTrackIndex(CLONE_PAD + targetIdx);
      return;
    }
    const base = normalizeForRapidClick(trackIndex);
    let delta = targetIdx - safeActiveIndex;
    if (delta > slideCount / 2) delta -= slideCount;
    else if (delta < -slideCount / 2) delta += slideCount;
    const candidate = base + delta;
    setIsAnimating(true);
    setTrackIndex(candidate >= 2 && candidate <= CLONE_PAD + slideCount ? candidate : CLONE_PAD + targetIdx);
  }, [normalizeForRapidClick, prefersReducedMotion, safeActiveIndex, slideCount, trackIndex]);

  const handleTrackTransitionEnd = (event: TransitionEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || event.propertyName !== 'transform' || slideCount < 3) return;
    if (trackIndex < CLONE_PAD) { setIsAnimating(false); setTrackIndex((prev) => prev + slideCount); }
    else if (trackIndex >= CLONE_PAD + slideCount) { setIsAnimating(false); setTrackIndex((prev) => prev - slideCount); }
  };

  const handleCarouselKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (slideCount <= 1) return;
    if (event.key === 'ArrowLeft') { event.preventDefault(); stepBy(-1); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); stepBy(1); }
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (slideCount <= 1 || (event.pointerType === 'mouse' && event.button !== 0)) return;
    if (event.target instanceof HTMLElement && event.target.closest('a, button')) return;
    dragStartXRef.current = event.clientX;
    isDraggingRef.current = true;
    didDragRef.current = false;
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    if (Math.abs(event.clientX - dragStartXRef.current) > 6) didDragRef.current = true;
  };

  const finishPointerDrag = (clientX?: number) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    if (typeof clientX !== 'number') return;
    const deltaX = clientX - dragStartXRef.current;
    if (deltaX <= -DRAG_THRESHOLD_PX) stepBy(1);
    else if (deltaX >= DRAG_THRESHOLD_PX) stepBy(-1);
  };

  const translateX = computeTranslateX(trackIndex);

  return (
    <section id="templates" aria-labelledby="templates-heading" className="scroll-mt-16 border-y border-border bg-surface py-16 sm:py-24">
      <div className="space-y-10">
        <div className="mx-auto max-w-6xl space-y-3 px-4 text-center sm:px-6">
          <h2 id="templates-heading" className="font-display text-3xl font-bold leading-[1.12] tracking-[-0.025em] text-ink sm:text-[2.25rem]">
            Templates built for real hiring screens
          </h2>
          <p className="mx-auto max-w-[56ch] text-base leading-relaxed text-ink-secondary">
            Hover any resume layout to open it directly in the editor. Switch templates anytime without losing edits.
          </p>
        </div>

        {isLoading ? (
          <TemplateShowcaseSkeleton />
        ) : isError && slideCount === 0 ? (
          <GalleryStatusCard
            role="alert"
            title="Templates could not load right now"
            description="Check your connection and retry, or open the builder directly to start drafting in the clean A4 workspace."
            actions={<><Button variant="secondary" size="md" loading={isFetching} leftIcon={<RefreshCw className="h-3.5 w-3.5" />} onClick={onRetry}>Retry</Button><Link to="/builder" className={buttonClasses({ variant: 'primary', size: 'md' })}>Start in builder</Link></>}
          />
        ) : !isLoading && !isError && slideCount === 0 ? (
          <GalleryStatusCard
            dashed
            title="No templates are published yet"
            description="Start drafting right away in the clean studio layout or refresh to check for newly published templates."
            actions={<><Link to="/builder" className={buttonClasses({ variant: 'primary', size: 'md' })}>Start in builder</Link><Button variant="secondary" size="md" loading={isFetching} leftIcon={<RefreshCw className="h-3.5 w-3.5" />} onClick={onRetry}>Refresh</Button></>}
          />
        ) : (
          <div role="region" aria-roledescription="carousel" aria-label="Resume templates carousel" onKeyDown={handleCarouselKeyDown} className="space-y-6">
            <div className="relative mx-auto w-full max-w-[1440px]">
              {slideCount > 1 && (
                <>
                  <button type="button" aria-label="Previous template" onClick={() => stepBy(-1)} className={cn(SIDE_ARROW_CLASS, 'left-3 sm:left-6')}>
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button type="button" aria-label="Next template" onClick={() => stepBy(1)} className={cn(SIDE_ARROW_CLASS, 'right-3 sm:right-6')}>
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </>
              )}

              {slideCount >= 3 ? (
                <div
                  ref={viewportRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={(e) => finishPointerDrag(e.clientX)}
                  onPointerCancel={() => finishPointerDrag()}
                  onClickCapture={(e) => { if (didDragRef.current) { e.preventDefault(); e.stopPropagation(); didDragRef.current = false; } }}
                  className="relative w-full touch-pan-y select-none overflow-x-clip py-3"
                >
                  <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 z-20 w-16 bg-gradient-to-r from-surface via-surface/75 to-transparent sm:w-28" />
                  <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 z-20 w-16 bg-gradient-to-l from-surface via-surface/75 to-transparent sm:w-28" />

                  <div
                    ref={trackRef}
                    onTransitionEnd={handleTrackTransitionEnd}
                    style={{
                      transform: `translate3d(${translateX}px, 0, 0)`,
                      transition: isAnimating && !prefersReducedMotion ? TRACK_TRANSITION : 'none',
                    }}
                    className="flex w-max items-stretch gap-5 will-change-transform sm:gap-6"
                  >
                    {stripItems.map((item, stripIdx) => {
                      const offset = stripIdx - trackIndex;
                      const isCenter = offset === 0;
                      const isOuterPeek = Math.abs(offset) >= 2;
                      return (
                        <div
                          key={item.key}
                          ref={stripIdx === 0 ? firstSlideRef : undefined}
                          role={item.isDecorativePeek ? undefined : 'group'}
                          aria-roledescription={item.isDecorativePeek ? undefined : 'slide'}
                          aria-label={item.isDecorativePeek ? undefined : `${item.realIndex + 1} of ${slideCount}: ${item.template.name}`}
                          aria-hidden={item.isDecorativePeek || undefined}
                          onClick={(event) => {
                            if (isOuterPeek && !(event.target instanceof HTMLElement && event.target.closest('a'))) {
                              stepBy(offset < 0 ? -1 : 1);
                            }
                          }}
                          className={cn(
                            'w-[276px] shrink-0 sm:w-[300px] md:w-[280px] lg:w-[272px] xl:w-[336px]',
                            isAnimating && !prefersReducedMotion && 'transition-[transform,opacity] duration-300',
                            isCenter ? 'scale-100 opacity-100' : isOuterPeek ? 'cursor-pointer scale-[0.94] opacity-75' : 'scale-[0.97] opacity-100',
                          )}
                        >
                          <TemplateCarouselCard template={item.template} isCenter={isCenter} isDecorativePeek={item.isDecorativePeek} />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="mx-auto flex max-w-6xl flex-wrap justify-center gap-6 px-4 py-2 sm:px-6">
                  {templates.map((template, idx) => (
                    <div key={template.slug} role="group" aria-roledescription="slide" aria-label={`${idx + 1} of ${slideCount}: ${template.name}`} className="w-full max-w-[340px]">
                      <TemplateCarouselCard template={template} isCenter={idx === safeActiveIndex} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {slideCount > 1 && (
              <div role="group" aria-label="Template slides" className="flex items-center justify-center gap-2 pt-1">
                {templates.map((template, idx) => (
                  <button
                    key={template.slug}
                    type="button"
                    aria-label={`Go to slide ${idx + 1}: ${template.name}`}
                    aria-current={idx === safeActiveIndex ? 'true' : undefined}
                    onClick={() => goToSlide(idx)}
                    className={cn(
                      'h-2 cursor-pointer rounded-full transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                      idx === safeActiveIndex ? 'w-7 bg-accent' : 'w-2 bg-border-strong hover:bg-ink-muted',
                    )}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
