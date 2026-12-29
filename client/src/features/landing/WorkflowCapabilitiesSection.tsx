import {
  ArrowRight,
  Check,
  Cloud,
  FileCheck2,
  LayoutGrid,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { NexCvLogo } from '../../components/brand/NexCvLogo';

export interface WorkflowCapabilitiesSectionProps {
  isAuthenticated: boolean;
}

export interface BottomCtaSectionProps {
  isAuthenticated: boolean;
}

export interface StudioFooterProps {
  isAuthenticated: boolean;
}

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Fill structured sections',
    description:
      'Enter your summary, work history, education, skills, and projects in guided fields instead of fighting text boxes.',
  },
  {
    step: '02',
    title: 'Switch & tune layout',
    description:
      'Compare recruiter-ready templates side by side and adjust type scale, spacing, and accent color without retyping a word.',
  },
  {
    step: '03',
    title: 'Export exact A4 PDF',
    description:
      'Download a crisp, text-selectable A4 resume whose margins and page breaks match the live preview.',
  },
] as const;

const CAPABILITIES = [
  {
    title: 'Exact A4 print parity',
    description:
      'The sheet you compose on screen uses the exact 210 × 297 mm typography and spacing that land in your downloaded PDF.',
    icon: FileCheck2,
  },
  {
    title: 'Non-destructive template switching',
    description:
      'Your career details stay structured separately from presentation, so trying a new layout never erases text or styling.',
    icon: LayoutGrid,
  },
  {
    title: 'Guided writing refinement',
    description:
      'Tighten summaries and turn rough job notes into clear, impact-focused bullet points right inside the editor.',
    icon: Sparkles,
  },
  {
    title: 'Automatic cloud autosave',
    description:
      'Every revision stays safely backed up to your account so you can switch devices and pick up right where you left off.',
    icon: Cloud,
  },
] as const;

const STUDIO_HIGHLIGHTS = [
  'Automatic cloud sync across desktop & mobile',
  'Manage multiple tailored resumes in one dashboard',
  'Switch all recruiter-ready A4 layouts anytime',
  'Upload a clean headshot right inside the editor',
  'Guided AI refinement for summaries & bullets',
  'Export crisp, selectable A4 PDF resumes in a click',
] as const;

const SPOTLIGHT_SURFACE_CLASS =
  'rounded-[28px] border border-accent/40 bg-gradient-to-br from-[#0F1429] via-[#17153B] to-[#281654] shadow-studio-md';

const VIOLET_CTA_CLASS =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white shadow-studio-sm transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

const FROSTED_CTA_CLASS =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/[0.08] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/[0.15] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

const FOOTER_LINK_CLASS =
  'font-medium text-ink-secondary transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent rounded-sm';

export function WorkflowCapabilitiesSection({
  isAuthenticated,
}: WorkflowCapabilitiesSectionProps) {
  return (
    <>
      <section
        id="how-it-works"
        aria-labelledby="how-it-works-heading"
        className="scroll-mt-16 bg-canvas py-16 sm:py-24"
      >
        <div className="mx-auto max-w-6xl space-y-14 px-4 sm:px-6">
          <div className="space-y-8">
            <div className="space-y-3">
              <h2
                id="how-it-works-heading"
                className="font-display text-3xl font-bold leading-[1.12] tracking-[-0.025em] text-ink sm:text-[2.25rem]"
              >
                From rough notes to print-ready A4 in three calm steps
              </h2>
              <p className="max-w-[56ch] text-base leading-relaxed text-ink-secondary">
                A focused drafting workflow designed to keep your attention on clear writing,
                readable hierarchy, and predictable page layout.
              </p>
            </div>

            <ol className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {WORKFLOW_STEPS.map((item) => (
                <li
                  key={item.step}
                  className="flex flex-col gap-4 rounded-[22px] border border-border bg-surface p-6 shadow-studio-xs"
                >
                  <span className="inline-flex h-8 w-10 items-center justify-center rounded-lg bg-accent-soft font-mono text-xs font-semibold tabular-nums text-accent">
                    {item.step}
                  </span>
                  <div className="space-y-2">
                    <h3 className="font-display text-lg font-semibold tracking-[-0.015em] text-ink">
                      {item.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-ink-secondary">{item.description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {CAPABILITIES.map(({ title, description, icon: Icon }) => (
              <div
                key={title}
                className="flex flex-col gap-4 rounded-[22px] border border-border bg-surface p-6 shadow-studio-xs sm:p-7"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="space-y-2">
                  <h3 className="font-display text-lg font-semibold tracking-[-0.015em] text-ink">
                    {title}
                  </h3>
                  <p className="max-w-[48ch] text-sm leading-relaxed text-ink-secondary">
                    {description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        aria-labelledby="studio-highlights-heading"
        className="border-y border-border bg-surface py-16 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className={`${SPOTLIGHT_SURFACE_CLASS} p-8 sm:p-12`}>
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
              <div className="space-y-5 lg:col-span-5">
                <span className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/25 px-3.5 py-1 text-xs font-medium text-[#E9D5FF]">
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#D8B4FE]" />
                  Included free
                </span>

                <h2
                  id="studio-highlights-heading"
                  className="font-display text-3xl font-bold leading-[1.12] tracking-[-0.025em] text-white sm:text-[2.125rem]"
                >
                  Everything you need in one calm workspace
                </h2>

                <p className="max-w-[44ch] text-base leading-relaxed text-white/75">
                  Keep every tailored resume organized in one place, refine your wording with
                  guided suggestions, and export crisp A4 PDFs whenever a role opens.
                </p>

                <div className="pt-1">
                  {isAuthenticated ? (
                    <Link to="/dashboard" className={VIOLET_CTA_CLASS}>
                      <span>Open my dashboard</span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </Link>
                  ) : (
                    <Link to="/register" className={VIOLET_CTA_CLASS}>
                      <span>Create free account</span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </div>

              <ul className="grid gap-3.5 sm:grid-cols-2 lg:col-span-7">
                {STUDIO_HIGHLIGHTS.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-start gap-2.5 rounded-2xl border border-white/12 bg-white/[0.06] px-4 py-3.5 text-sm leading-snug text-white/90"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/30 text-[#E9D5FF]"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

export function BottomCtaSection({ isAuthenticated }: BottomCtaSectionProps) {
  return (
    <section aria-labelledby="bottom-cta-heading" className="bg-canvas pb-16 pt-4 sm:pb-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div
          className={`${SPOTLIGHT_SURFACE_CLASS} flex flex-col items-start justify-between gap-8 px-8 py-10 sm:px-12 sm:py-12 lg:flex-row lg:items-center`}
        >
          <div className="space-y-2.5">
            <h2
              id="bottom-cta-heading"
              className="font-display text-3xl font-bold leading-[1.12] tracking-[-0.025em] text-white sm:text-[2.125rem]"
            >
              Ready to build a sharper resume?
            </h2>
            <p className="max-w-[50ch] text-base leading-relaxed text-white/75">
              Open the studio right now — start from a clean A4 sheet or launch directly into any
              published template.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link to="/builder" className={VIOLET_CTA_CLASS}>
              <span>{isAuthenticated ? 'Open builder' : 'Start building free'}</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
            <Link
              to={isAuthenticated ? '/dashboard' : '/#templates'}
              className={FROSTED_CTA_CLASS}
            >
              {isAuthenticated ? 'My resumes' : 'Browse templates'}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function StudioFooter({ isAuthenticated }: StudioFooterProps) {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <NexCvLogo size="sm" />
            </Link>
            <span className="text-sm text-ink-secondary">Focused A4 resume studio.</span>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-5 text-sm">
            <Link to="/#templates" className={FOOTER_LINK_CLASS}>
              Templates
            </Link>
            <Link to="/#faq" className={FOOTER_LINK_CLASS}>
              FAQ
            </Link>
            <Link to="/builder" className={FOOTER_LINK_CLASS}>
              Builder
            </Link>
            {isAuthenticated ? (
              <Link to="/dashboard" className={FOOTER_LINK_CLASS}>
                Dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className={FOOTER_LINK_CLASS}>
                  Sign in
                </Link>
                <Link to="/register" className={FOOTER_LINK_CLASS}>
                  Create account
                </Link>
              </>
            )}
          </nav>
        </div>

        <div className="mt-8 border-t border-border pt-6 text-xs text-ink-muted">
          © 2026 NexCV. Built for clear, readable resumes.
        </div>
      </div>
    </footer>
  );
}
