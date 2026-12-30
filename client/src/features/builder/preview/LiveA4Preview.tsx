import { buildFontFamilyStack, renderCvHtml, type CvSectionKey } from '@nexcv/shared';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { useMemo } from 'react';
import { resolveCvPhotoDisplayUrl } from '../api/uploadApi';
import { isSafeCvPhotoUrl } from '../sections/photoCropUtils';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import { useGuestPhoto } from '../store/guestPhotoStore';
import type { StudioCvDraft } from '../store/types';

const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;
const DEFAULT_ACCENT_COLOR = '#7C2AE8';
const HEX_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function getSafeAccentColor(color: string | undefined): string {
  const trimmed = typeof color === 'string' ? color.trim() : '';
  return HEX_COLOR_PATTERN.test(trimmed) ? trimmed : DEFAULT_ACCENT_COLOR;
}

function WireframeSheet({ draft, photoUrl }: { draft: StudioCvDraft; photoUrl: string }) {
  const { content, design } = draft;
  const hidden = new Set<CvSectionKey>(design.hiddenSections);
  const contactItems = [
    content.personal.email,
    content.personal.phone,
    content.personal.location,
    content.personal.website,
    content.personal.linkedin,
    content.personal.github,
  ].filter((item) => item.trim().length > 0);

  const renderSection = (key: CvSectionKey) => {
    if (key === 'personal' || hidden.has(key)) return null;

    if (key === 'summary' && content.summary.trim()) {
      return (
        <section key={key} style={{ marginTop: `${design.sectionGap}px` }}>
          <h2 className="text-[11px] font-semibold tracking-wider uppercase border-b pb-1 mb-2" style={{ color: design.accentColor, borderColor: '#E5E7EB' }}>
            Summary
          </h2>
          <p className="text-[12.5px] whitespace-pre-line text-ink">{content.summary}</p>
        </section>
      );
    }

    if (key === 'experience' && content.experience.length > 0) {
      return (
        <section key={key} style={{ marginTop: `${design.sectionGap}px` }}>
          <h2 className="text-[11px] font-semibold tracking-wider uppercase border-b pb-1 mb-2" style={{ color: design.accentColor, borderColor: '#E5E7EB' }}>
            Experience
          </h2>
          <div className="space-y-3">
            {content.experience.map((item) => (
              <div key={item.id}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-[13px] font-semibold text-ink">
                    {item.role || 'Role'}{item.company ? ` — ${item.company}` : ''}
                  </p>
                  <span className="text-[11px] text-ink-secondary shrink-0">
                    {[item.startDate, item.current ? 'Present' : item.endDate].filter(Boolean).join(' – ')}
                  </span>
                </div>
                {item.location && <p className="text-[11px] text-ink-secondary">{item.location}</p>}
                {item.summary && <p className="mt-1 text-[12px] text-ink">{item.summary}</p>}
                {item.highlights.filter((b) => b.trim()).length > 0 && (
                  <ul className="mt-1 list-disc pl-4 space-y-0.5 text-[12px] text-ink">
                    {item.highlights.filter((b) => b.trim()).map((bullet, i) => (
                      <li key={`${item.id}-${i}`}>{bullet}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (key === 'education' && content.education.length > 0) {
      return (
        <section key={key} style={{ marginTop: `${design.sectionGap}px` }}>
          <h2 className="text-[11px] font-semibold tracking-wider uppercase border-b pb-1 mb-2" style={{ color: design.accentColor, borderColor: '#E5E7EB' }}>
            Education
          </h2>
          <div className="space-y-2">
            {content.education.map((item) => (
              <div key={item.id} className="flex items-baseline justify-between gap-3">
                <div>
                  <p className="text-[13px] font-semibold text-ink">{item.institution || 'Institution'}</p>
                  <p className="text-[12px] text-ink-secondary">
                    {[item.degree, item.fieldOfStudy, item.gpa ? `GPA ${item.gpa}` : ''].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <span className="text-[11px] text-ink-secondary shrink-0">
                  {[item.startDate, item.endDate].filter(Boolean).join(' – ')}
                </span>
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (key === 'skills' && content.skills.length > 0) {
      return (
        <section key={key} style={{ marginTop: `${design.sectionGap}px` }}>
          <h2 className="text-[11px] font-semibold tracking-wider uppercase border-b pb-1 mb-2" style={{ color: design.accentColor, borderColor: '#E5E7EB' }}>
            Skills
          </h2>
          <div className="space-y-1 text-[12px]">
            {content.skills.map((group) => (
              <p key={group.id}>
                {group.category && <span className="font-semibold text-ink">{group.category}: </span>}
                <span className="text-ink-secondary">{group.items.join(', ')}</span>
              </p>
            ))}
          </div>
        </section>
      );
    }

    if (key === 'projects' && content.projects.length > 0) {
      return (
        <section key={key} style={{ marginTop: `${design.sectionGap}px` }}>
          <h2 className="text-[11px] font-semibold tracking-wider uppercase border-b pb-1 mb-2" style={{ color: design.accentColor, borderColor: '#E5E7EB' }}>
            Projects
          </h2>
          <div className="space-y-2.5">
            {content.projects.map((item) => (
              <div key={item.id}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-[13px] font-semibold text-ink">
                    {item.name || 'Project'}{item.role ? ` — ${item.role}` : ''}
                  </p>
                  <span className="text-[11px] text-ink-secondary shrink-0">
                    {[item.startDate, item.endDate].filter(Boolean).join(' – ')}
                  </span>
                </div>
                {item.description && <p className="text-[12px] text-ink mt-0.5">{item.description}</p>}
                {item.technologies.length > 0 && (
                  <p className="text-[11px] text-ink-secondary mt-0.5">{item.technologies.join(' · ')}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (key === 'certifications' && content.certifications.length > 0) {
      return (
        <section key={key} style={{ marginTop: `${design.sectionGap}px` }}>
          <h2 className="text-[11px] font-semibold tracking-wider uppercase border-b pb-1 mb-2" style={{ color: design.accentColor, borderColor: '#E5E7EB' }}>
            Certifications
          </h2>
          <div className="space-y-1 text-[12px]">
            {content.certifications.map((item) => (
              <div key={item.id} className="flex items-baseline justify-between gap-3">
                <p className="text-ink">
                  <span className="font-medium">{item.name || 'Certification'}</span>
                  {item.issuer ? ` — ${item.issuer}` : ''}
                </p>
                <span className="text-[11px] text-ink-secondary">{item.issueDate}</span>
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (key === 'languages' && content.languages.length > 0) {
      return (
        <section key={key} style={{ marginTop: `${design.sectionGap}px` }}>
          <h2 className="text-[11px] font-semibold tracking-wider uppercase border-b pb-1 mb-2" style={{ color: design.accentColor, borderColor: '#E5E7EB' }}>
            Languages
          </h2>
          <p className="text-[12px] text-ink">
            {content.languages.map((item) => [item.name, item.proficiency].filter(Boolean).join(' (') + (item.proficiency ? ')' : '')).join('  •  ')}
          </p>
        </section>
      );
    }

    if (key === 'references' && content.references.length > 0) {
      return (
        <section key={key} style={{ marginTop: `${design.sectionGap}px` }}>
          <h2 className="text-[11px] font-semibold tracking-wider uppercase border-b pb-1 mb-2" style={{ color: design.accentColor, borderColor: '#E5E7EB' }}>
            References
          </h2>
          <div className="grid grid-cols-2 gap-3 text-[12px]">
            {content.references.map((item) => (
              <div key={item.id}>
                <p className="font-semibold text-ink">{item.name || 'Reference'}</p>
                <p className="text-ink-secondary">{[item.title, item.company].filter(Boolean).join(', ')}</p>
                <p className="text-[11px] text-ink-secondary">{[item.email, item.phone].filter(Boolean).join(' · ')}</p>
              </div>
            ))}
          </div>
        </section>
      );
    }

    return null;
  };

  const safePhotoSrc = isSafeCvPhotoUrl(photoUrl)
    ? resolveCvPhotoDisplayUrl(photoUrl)
    : '';
  const photoAlt = content.personal.fullName.trim() ? `${content.personal.fullName.trim()} headshot` : 'Profile photo';

  return (
    <div
      className="h-full w-full bg-surface p-12 text-ink box-border"
      style={{
        fontFamily: buildFontFamilyStack(design.fontFamily),
        fontSize: `${14 * design.fontScale}px`,
        lineHeight: design.lineHeight,
      }}
    >
      <header className={safePhotoSrc ? 'flex items-start gap-4 border-b-2 pb-4' : 'border-b-2 pb-4'} style={{ borderColor: design.accentColor }}>
        {safePhotoSrc && (
          <img src={safePhotoSrc} alt={photoAlt} className="h-28 w-28 shrink-0 rounded-lg border border-border object-cover object-top" />
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-ink">{content.personal.fullName || 'Your full name'}</h1>
          {content.personal.headline && <p className="mt-0.5 text-sm font-medium" style={{ color: design.accentColor }}>{content.personal.headline}</p>}
          {contactItems.length > 0 && <p className="mt-2 text-[11.5px] text-ink-secondary">{contactItems.join('  |  ')}</p>}
        </div>
      </header>

      {design.sectionOrder.map((key) => renderSection(key))}
    </div>
  );
}

export function LiveA4Preview() {
  const draft = useCvBuilderStore((state) => state.getActiveDraft());
  const previewZoom = useCvBuilderStore((state) => state.previewZoom);
  const setPreviewZoom = useCvBuilderStore((state) => state.setPreviewZoom);
  const activeTemplateBundle = useCvBuilderStore((state) => state.activeTemplateBundle);
  const guestPhoto = useGuestPhoto(draft.id, !draft.isServerBacked);
  const effectivePhotoUrl = !draft.isServerBacked
    ? (guestPhoto?.dataUrl || draft.content.personal.photoUrl)
    : draft.content.personal.photoUrl;

  const matchedTemplateBundle =
    activeTemplateBundle && activeTemplateBundle.slug === draft.templateSlug
      ? activeTemplateBundle
      : null;

  const renderedTemplateDoc = useMemo(() => {
    if (!matchedTemplateBundle) return null;
    const previewPhotoUrl = isSafeCvPhotoUrl(effectivePhotoUrl)
      ? resolveCvPhotoDisplayUrl(effectivePhotoUrl)
      : '';
    return renderCvHtml(
      {
        title: draft.title,
        design: draft.design,
        content: { ...draft.content, personal: { ...draft.content.personal, photoUrl: previewPhotoUrl } },
      },
      { html: matchedTemplateBundle.html, css: matchedTemplateBundle.css },
      { forPdf: false },
    );
  }, [matchedTemplateBundle, draft.content, draft.design, draft.title, effectivePhotoUrl]);

  const specimenAccentColor = getSafeAccentColor(draft.design.accentColor);

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-canvas">
      {/* Top-Left Floating Specimen Pill */}
      <div className="pointer-events-none absolute left-4 top-3.5 z-20 flex items-center gap-2">
        <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-border bg-surface/90 px-3 py-1 text-xs shadow-[0_2px_8px_rgba(15,20,41,0.06)] backdrop-blur-md">
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: specimenAccentColor }}
          />
          <span className="font-semibold text-ink">
            {matchedTemplateBundle ? matchedTemplateBundle.name : 'Standard layout'}
          </span>
          <span aria-hidden="true" className="h-3 w-px bg-border-strong" />
          <span className="font-mono text-[11px] text-ink-secondary tabular-nums">
            A4 · 210×297mm
          </span>
        </div>
      </div>

      {/* Scrollable Architectural Drafting Mat */}
      <div className="studio-drafting-mat flex-1 overflow-auto px-6 pb-20 pt-14">
        <div
          className="mx-auto transition-all duration-150"
          style={{
            width: `${A4_WIDTH_PX * previewZoom}px`,
            height: `${A4_HEIGHT_PX * previewZoom}px`,
          }}
        >
          <div
            className="origin-top-left overflow-hidden rounded-[3px] bg-surface shadow-[0_24px_54px_-18px_rgba(15,20,41,0.18),0_4px_12px_-2px_rgba(15,20,41,0.06),0_0_0_1px_rgba(15,20,41,0.06)]"
            style={{
              width: `${A4_WIDTH_PX}px`,
              minHeight: `${A4_HEIGHT_PX}px`,
              transform: `scale(${previewZoom})`,
            }}
          >
            {renderedTemplateDoc && matchedTemplateBundle ? (
              <iframe
                key={`${draft.id}:${matchedTemplateBundle.slug}`}
                title="Live CV template preview"
                sandbox=""
                srcDoc={renderedTemplateDoc}
                className="h-[1123px] w-full border-0 bg-surface"
              />
            ) : (
              <WireframeSheet draft={draft} photoUrl={effectivePhotoUrl} />
            )}
          </div>
        </div>
      </div>

      {/* Bottom-Center Floating Frosted Zoom Dock */}
      <div className="pointer-events-none absolute bottom-5 left-1/2 z-20 -translate-x-1/2">
        <div
          role="group"
          aria-label="Preview zoom controls"
          className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-border bg-surface/95 p-1.5 shadow-[0_12px_30px_-8px_rgba(15,20,41,0.18)] backdrop-blur-md"
        >
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => setPreviewZoom(previewZoom - 0.1)}
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span className="w-12 text-center font-mono text-xs font-semibold text-ink tabular-nums">
            {Math.round(previewZoom * 100)}%
          </span>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => setPreviewZoom(previewZoom + 0.1)}
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-border" />
          <button
            type="button"
            aria-label="Reset zoom"
            onClick={() => setPreviewZoom(0.75)}
            className="cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Fit
          </button>
        </div>
      </div>
    </div>
  );
}
