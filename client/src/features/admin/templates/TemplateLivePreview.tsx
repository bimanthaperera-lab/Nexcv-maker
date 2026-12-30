import { renderCvHtml, type TemplateDefaultDesign } from '@nexcv/shared';
import { AlertTriangle, Eye, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Badge, Button } from '../../../components/ui';
import { SAMPLE_PREVIEW_CV } from './sampleCvData';

const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;
const MIN_ZOOM = 0.3;
const MAX_ZOOM = 1;
const ZOOM_STEP = 0.08;
const VIEWPORT_PADDING_PX = 48;

export interface TemplateLivePreviewProps {
  html: string;
  css: string;
  defaultDesign: TemplateDefaultDesign;
  templateName: string;
  previewKey?: string;
}

interface RenderOutcome {
  doc: string | null;
  error: string | null;
}

function clampZoom(value: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(value.toFixed(2))));
}

export function TemplateLivePreview({
  html,
  css,
  defaultDesign,
  templateName,
  previewKey,
}: TemplateLivePreviewProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [fitZoom, setFitZoom] = useState<number>(0.54);
  const [manualZoom, setManualZoom] = useState<number | null>(null);

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) {
      return undefined;
    }

    const updateFitZoom = (width: number) => {
      const available = Math.max(240, width - VIEWPORT_PADDING_PX);
      setFitZoom(clampZoom(available / A4_WIDTH_PX));
    };

    updateFitZoom(element.clientWidth);

    if (typeof ResizeObserver === 'undefined') {
      return undefined;
    }

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        updateFitZoom(entry.contentRect.width);
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const activeZoom = manualZoom ?? fitZoom;

  const renderResult = useMemo<RenderOutcome>(() => {
    if (html.trim().length === 0) {
      return {
        doc: null,
        error: 'Add HTML template markup to render the live A4 preview.',
      };
    }

    try {
      const renderedHtml = renderCvHtml(
        {
          ...SAMPLE_PREVIEW_CV,
          design: {
            ...SAMPLE_PREVIEW_CV.design,
            ...defaultDesign,
          },
        },
        { html, css },
        { forPdf: false },
      );
      return { doc: renderedHtml, error: null };
    } catch (error: unknown) {
      const message =
        error instanceof Error && error.message.trim().length > 0
          ? error.message
          : 'Unable to render this template with the sample resume.';
      return { doc: null, error: message };
    }
  }, [css, defaultDesign, html]);

  return (
    <section
      aria-label="Live A4 template preview"
      className="studio-drafting-mat flex min-h-[560px] flex-col xl:min-h-[700px]"
    >
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-4">
        <div className="flex min-w-0 items-center gap-2">
          <Eye className="h-3.5 w-3.5 shrink-0 text-ink-secondary" aria-hidden="true" />
          <span className="truncate text-xs font-medium text-ink">
            {templateName.trim() || 'Live A4 preview'}
          </span>
          <Badge variant="neutral" mono className="shrink-0 px-1.5 py-0 text-[10.5px]">
            A4 · 210×297mm
          </Badge>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            aria-label="Zoom out"
            onClick={() => setManualZoom(clampZoom(activeZoom - ZOOM_STEP))}
            disabled={activeZoom <= MIN_ZOOM}
            className="h-7 w-7 !px-0"
          >
            <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <span
            aria-live="polite"
            className="w-10 text-center font-mono text-[11.5px] tabular-nums text-ink-secondary"
          >
            {Math.round(activeZoom * 100)}%
          </span>
          <Button
            size="sm"
            variant="ghost"
            aria-label="Zoom in"
            onClick={() => setManualZoom(clampZoom(activeZoom + ZOOM_STEP))}
            disabled={activeZoom >= MAX_ZOOM}
            className="h-7 w-7 !px-0"
          >
            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label="Fit preview to pane"
            onClick={() => setManualZoom(null)}
            className="h-7 !px-2 text-[11.5px]"
          >
            Fit
          </Button>
        </div>
      </div>

      <div ref={viewportRef} className="flex-1 overflow-auto px-6 py-7">
        {renderResult.error ? (
          <div
            role="alert"
            className="mx-auto mt-6 max-w-sm rounded-lg border border-warning/30 bg-warning-soft/90 p-4 text-left shadow-studio-xs"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="text-xs font-semibold text-ink">Preview unavailable</p>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  {renderResult.error}
                </p>
              </div>
            </div>
          </div>
        ) : renderResult.doc ? (
          <div
            className="mx-auto transition-[width,height] duration-150"
            style={{
              width: `${Math.round(A4_WIDTH_PX * activeZoom)}px`,
              height: `${Math.round(A4_HEIGHT_PX * activeZoom)}px`,
            }}
          >
            <div
              className="origin-top-left overflow-hidden rounded-[2px] border border-ink/10 bg-surface shadow-studio-md"
              style={{
                width: `${A4_WIDTH_PX}px`,
                height: `${A4_HEIGHT_PX}px`,
                transform: `scale(${activeZoom})`,
              }}
            >
              <iframe
                key={previewKey}
                sandbox=""
                title="Template live preview"
                srcDoc={renderResult.doc}
                className="h-[1123px] w-[794px] border-0 bg-surface"
              />
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
