import { buildFontFamilyStack, renderCvHtml, type CvContent } from '@nexcv/shared';
import { FileText } from 'lucide-react';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useTemplateBundlePreview } from '../builder/api/templateApi';
import { resolveCvPhotoDisplayUrl } from '../builder/api/uploadApi';
import { isSafeCvPhotoUrl } from '../builder/sections/photoCropUtils';
import { useGuestPhoto } from '../builder/store/guestPhotoStore';
import type { StudioCvDraft } from '../builder/store/types';

export interface CvDraftThumbnailProps {
  draft: StudioCvDraft;
  accentHex: string;
}

const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;
const DEFAULT_THUMBNAIL_SCALE = 188 / A4_WIDTH_PX;
const SHEET_FRAME_CLASSES =
  'relative mx-auto mt-3.5 h-[238px] w-[188px] max-w-[calc(100%-32px)] overflow-hidden rounded-t-[6px] border border-border bg-surface shadow-[0_8px_22px_-4px_rgba(15,20,41,0.12)] transition-transform duration-200 group-hover:-translate-y-1 motion-reduce:transform-none';

export function hasDraftPreviewContent(content: CvContent, safePhotoUrl: string): boolean {
  const { personal } = content;
  const values = [
    personal.fullName, personal.headline, personal.email, personal.phone,
    personal.location, personal.website, personal.linkedin, personal.github,
    safePhotoUrl, content.summary,
  ];
  return (
    values.some((value) => value.trim().length > 0) ||
    content.experience.length > 0 || content.education.length > 0 ||
    content.skills.length > 0 || content.projects.length > 0 ||
    content.certifications.length > 0 || content.languages.length > 0 ||
    content.references.length > 0
  );
}

function SheetSectionHeading({ label, accentHex }: { label: string; accentHex: string }) {
  return (
    <div className="border-b border-border pb-[6px] text-[13px] font-bold tracking-[0.06em]" style={{ color: accentHex }}>
      {label}
    </div>
  );
}

function StandardMiniA4Sheet({
  draft,
  accentHex,
  safePhotoUrl,
  scale,
}: {
  draft: StudioCvDraft;
  accentHex: string;
  safePhotoUrl: string;
  scale: number;
}) {
  const { content, design } = draft;
  const { personal } = content;
  const contactItems = [
    personal.email, personal.phone, personal.location,
    personal.website, personal.linkedin, personal.github,
  ].map((item) => item.trim()).filter(Boolean).slice(0, 4);

  const experienceItems = content.experience.slice(0, 2);
  const topEducation = content.education[0] ?? null;
  const skillGroups = content.skills
    .map((g) => ({ id: g.id, category: g.category.trim(), items: g.items.map((i) => i.trim()).filter(Boolean) }))
    .filter((g) => g.category.length > 0 || g.items.length > 0)
    .slice(0, 4);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute left-0 top-0 box-border origin-top-left bg-surface text-ink"
      style={{
        width: `${A4_WIDTH_PX}px`,
        height: `${A4_HEIGHT_PX}px`,
        transform: `scale(${scale})`,
        fontFamily: buildFontFamilyStack(design.fontFamily),
      }}
    >
      <div className="h-[10px] w-full" style={{ backgroundColor: accentHex }} />
      <div className="px-[48px] pb-[44px] pt-[38px]">
        <header className="flex items-start gap-[22px] border-b-2 pb-[22px]" style={{ borderColor: accentHex }}>
          {safePhotoUrl && (
            <img
              src={safePhotoUrl}
              alt=""
              className="h-[88px] w-[88px] shrink-0 rounded-[10px] border border-border object-cover object-top"
            />
          )}
          <div className="min-w-0 flex-1">
            {personal.fullName.trim() && (
              <div className="truncate text-[32px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
                {personal.fullName.trim()}
              </div>
            )}
            {personal.headline.trim() && (
              <div className="mt-[6px] truncate text-[17px] font-medium leading-[1.3]" style={{ color: accentHex }}>
                {personal.headline.trim()}
              </div>
            )}
            {contactItems.length > 0 && (
              <div className="mt-[12px] flex flex-wrap gap-x-[16px] gap-y-[4px] text-[13px] leading-[1.4] text-ink-secondary">
                {contactItems.map((item, idx) => (
                  <span key={`${item}-${idx}`} className="truncate">{item}</span>
                ))}
              </div>
            )}
          </div>
        </header>

        {content.summary.trim() && (
          <section className="mt-[24px]">
            <SheetSectionHeading label="Summary" accentHex={accentHex} />
            <p className="mt-[10px] line-clamp-4 whitespace-pre-line text-[14.5px] leading-[1.55] text-ink">
              {content.summary.trim()}
            </p>
          </section>
        )}

        {experienceItems.length > 0 && (
          <section className="mt-[26px]">
            <SheetSectionHeading label="Experience" accentHex={accentHex} />
            <div className="mt-[12px] space-y-[16px]">
              {experienceItems.map((item) => {
                const dateRange = [item.startDate, item.current ? 'Present' : item.endDate]
                  .map((v) => v.trim())
                  .filter(Boolean)
                  .join(' – ');
                const firstHighlight = item.highlights.find((h) => h.trim().length > 0);
                return (
                  <div key={item.id}>
                    <div className="flex items-baseline justify-between gap-[16px]">
                      <div className="truncate text-[15.5px] font-semibold text-ink">
                        {item.role.trim() || 'Role'}{item.company.trim() ? ` — ${item.company.trim()}` : ''}
                      </div>
                      {dateRange && <span className="shrink-0 text-[12.5px] text-ink-secondary">{dateRange}</span>}
                    </div>
                    {item.summary.trim() && (
                      <p className="mt-[4px] line-clamp-2 text-[13.5px] leading-[1.5] text-ink-secondary">{item.summary.trim()}</p>
                    )}
                    {firstHighlight && (
                      <p className="mt-[4px] truncate text-[13px] leading-[1.45] text-ink">• {firstHighlight.trim()}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {topEducation && (
          <section className="mt-[26px]">
            <SheetSectionHeading label="Education" accentHex={accentHex} />
            <div className="mt-[12px] flex items-baseline justify-between gap-[16px]">
              <div className="min-w-0">
                <div className="truncate text-[15.5px] font-semibold text-ink">
                  {topEducation.institution.trim() || 'Institution'}
                </div>
                {(topEducation.degree.trim() || topEducation.fieldOfStudy.trim()) && (
                  <div className="mt-[2px] truncate text-[13.5px] text-ink-secondary">
                    {[topEducation.degree.trim(), topEducation.fieldOfStudy.trim()].filter(Boolean).join(', ')}
                  </div>
                )}
              </div>
              {(topEducation.startDate.trim() || topEducation.endDate.trim()) && (
                <span className="shrink-0 text-[12.5px] text-ink-secondary">
                  {[topEducation.startDate.trim(), topEducation.endDate.trim()].filter(Boolean).join(' – ')}
                </span>
              )}
            </div>
          </section>
        )}

        {skillGroups.length > 0 && (
          <section className="mt-[26px]">
            <SheetSectionHeading label="Skills" accentHex={accentHex} />
            <div className="mt-[12px] space-y-[6px] text-[13.5px] leading-[1.45]">
              {skillGroups.map((group) => (
                <div key={group.id} className="truncate">
                  {group.category && <span className="font-semibold text-ink">{group.category}: </span>}
                  <span className="text-ink-secondary">{group.items.join(', ')}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

export const CvDraftThumbnail = memo(function CvDraftThumbnail({ draft, accentHex }: CvDraftThumbnailProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState<boolean>(() => typeof IntersectionObserver === 'undefined');
  const [scale, setScale] = useState<number>(DEFAULT_THUMBNAIL_SCALE);

  const guestPhoto = useGuestPhoto(draft.id, !draft.isServerBacked);
  const rawPhotoUrl = !draft.isServerBacked
    ? guestPhoto?.dataUrl || draft.content.personal.photoUrl
    : draft.content.personal.photoUrl;
  const safePhotoUrl = isSafeCvPhotoUrl(rawPhotoUrl) ? resolveCvPhotoDisplayUrl(rawPhotoUrl) : '';
  const hasContent = useMemo(
    () => hasDraftPreviewContent(draft.content, safePhotoUrl),
    [draft.content, safePhotoUrl],
  );

  useEffect(() => {
    if (isVisible) return undefined;
    if (typeof IntersectionObserver === 'undefined') { setIsVisible(true); return undefined; }
    const element = rootRef.current;
    if (!element) return undefined;
    const observer = new IntersectionObserver(
      (entries) => { if (entries.some((e) => e.isIntersecting)) { setIsVisible(true); observer.disconnect(); } },
      { rootMargin: '120px', threshold: 0.01 },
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
    const observer = new ResizeObserver((entries) => updateScale(entries[0]?.contentRect.width ?? 0));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const normalizedSlug = draft.templateSlug?.trim() ?? '';
  const bundleQuery = useTemplateBundlePreview(normalizedSlug, Boolean(normalizedSlug) && hasContent && isVisible);

  const renderedHtml = useMemo<string | null>(() => {
    if (!hasContent || !normalizedSlug) return null;
    const bundle = bundleQuery.data;
    if (!bundle || bundle.slug !== normalizedSlug || bundle.html.trim().length === 0) return null;
    try {
      return renderCvHtml(
        {
          title: draft.title,
          design: draft.design,
          content: { ...draft.content, personal: { ...draft.content.personal, photoUrl: safePhotoUrl } },
        },
        { html: bundle.html, css: `${bundle.css}\nhtml,body{overflow:hidden;}` },
        { forPdf: false },
      );
    } catch {
      return null;
    }
  }, [bundleQuery.data, draft.content, draft.design, draft.title, hasContent, normalizedSlug, safePhotoUrl]);

  const mode = !hasContent ? 'empty' : renderedHtml ? 'template' : 'standard';

  return (
    <div ref={rootRef} aria-hidden="true" className="pointer-events-none h-full w-full">
      <div ref={sheetRef} data-thumbnail-mode={mode} className={SHEET_FRAME_CLASSES}>
        {mode === 'empty' && (
          <div className="flex h-full flex-col bg-surface">
            <div className="h-1 w-full shrink-0" style={{ backgroundColor: `${accentHex}38` }} />
            <div className="p-3">
              <div className="flex h-[146px] flex-col items-center justify-center rounded-[4px] border border-dashed border-border-strong/70 bg-canvas/35 px-3 text-center">
                <FileText className="h-5 w-5 text-ink-muted" aria-hidden="true" />
                <p className="mt-2 text-xs font-medium text-ink-secondary">Empty draft</p>
                <p className="mt-0.5 text-[11px] text-ink-muted">Open to start</p>
              </div>
            </div>
          </div>
        )}
        {mode === 'template' && renderedHtml && (
          <iframe
            sandbox=""
            title={`${draft.title} preview`}
            srcDoc={renderedHtml}
            tabIndex={-1}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 block h-[1123px] w-[794px] origin-top-left border-0 bg-surface"
            style={{ transform: `scale(${scale})` }}
          />
        )}
        {mode === 'standard' && (
          <StandardMiniA4Sheet draft={draft} accentHex={accentHex} safePhotoUrl={safePhotoUrl} scale={scale} />
        )}
      </div>
    </div>
  );
});
