import { motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from 'framer-motion';
import { ArrowRight, Check } from 'lucide-react';
import type { MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { buttonClasses } from '../../components/ui';

export interface HeroSectionProps {
  isAuthenticated: boolean;
}

interface SheetParallaxProps {
  x: MotionValue<number>; y: MotionValue<number>;
  rotateX: MotionValue<number>; rotateY: MotionValue<number>;
}

const HERO_EASE = [0.22, 1, 0.36, 1] as const;
const CURSOR_SPRING = { stiffness: 170, damping: 24, mass: 0.5 } as const;

const reveal = (delay = 0, y = 14) => ({
  initial: { opacity: 0, y },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.54, delay, ease: HERO_EASE },
});

const badgePop = (delay: number) => ({
  initial: { opacity: 0, y: 12, scale: 0.96 },
  animate: { opacity: 1, y: 0, scale: 1 },
  transition: { duration: 0.5, delay, ease: HERO_EASE },
});

const TRUST_ITEMS = ['Free to use', 'Free cloud sync', 'Exact A4 PDF'] as const;

const FRONT_EXPERIENCE = [
  {
    company: 'Linear Studio',
    role: 'Principal Product Designer',
    period: '2022 – Present',
    highlights: [
      'Led multi-surface design system adopted by 14 product squads',
      'Standardized A4 print tokens, cutting layout QA cycles by 42%',
    ],
  },
  {
    company: 'Stripe Design',
    role: 'Senior Systems Designer',
    period: '2019 – 2022',
    highlights: [
      'Architected editorial typography scales for global checkout docs',
      'Partnered with engineering to ship accessible UI primitives',
    ],
  },
] as const;

const FRONT_SKILLS = [
  { name: 'Design Systems', level: '94%' },
  { name: 'Product Strategy', level: '88%' },
  { name: 'UI Architecture', level: '91%' },
] as const;

const BACK_BLOCKS = [
  { role: 'Staff Systems Engineer', period: '2021 – Present', bars: ['w-full', 'w-11/12', 'w-4/5'] },
  { role: 'Senior Platform Engineer', period: '2018 – 2021', bars: ['w-full', 'w-5/6'] },
  { role: 'Systems Engineer', period: '2016 – 2018', bars: ['w-11/12', 'w-3/4'] },
] as const;

const BACK_TAGS = ['Distributed', 'Reliability', 'Observability'] as const;

function BackExecutiveSheet({ x, y, rotateX, rotateY }: SheetParallaxProps) {
  return (
    <motion.div
      aria-hidden="true"
      style={{ x, y, rotateX, rotateY, transformStyle: 'preserve-3d' }}
      className="pointer-events-none hidden sm:absolute sm:right-0 sm:top-6 sm:block sm:w-[275px] md:w-[295px] lg:-right-2 lg:top-5 lg:w-[310px]"
    >
      <motion.div
        initial={{ opacity: 0, x: 26, y: 18, rotate: 7.5 }}
        animate={{ opacity: 1, x: 0, y: 0, rotate: 4.5 }}
        transition={{ duration: 0.72, delay: 0.16, ease: HERO_EASE }}
        className="flex aspect-[210/297] w-full select-none flex-col justify-between overflow-hidden rounded-[8px] border border-border/90 bg-surface will-change-transform shadow-[0_24px_48px_-14px_rgba(15,20,41,0.14),0_8px_18px_-6px_rgba(15,20,41,0.06)]"
      >
      <div className="bg-primary px-5 py-4 text-white">
        <p className="font-display text-[12px] font-bold tracking-[0.06em] lg:text-[13px]">MAYA LIN</p>
        <p className="mt-0.5 text-[9px] font-medium text-white/75 lg:text-[9.5px]">Staff Systems Engineer</p>
        <div className="mt-2.5 flex items-center gap-1.5">
          <span className="h-[2px] w-8 rounded-full bg-accent" />
          <span className="h-[2px] w-12 rounded-full bg-white/25" />
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4 lg:p-5">
        <div className="space-y-2">
          <p className="text-[7.5px] font-semibold tracking-[0.08em] text-ink-muted">SUMMARY</p>
          <div className="h-1.5 w-full rounded-full bg-surface-subtle" />
          <div className="h-1.5 w-11/12 rounded-full bg-surface-subtle" />
          <div className="h-1.5 w-3/4 rounded-full bg-surface-subtle" />
        </div>

        <div className="space-y-3">
          <p className="text-[7.5px] font-semibold tracking-[0.08em] text-ink-muted">EXPERIENCE</p>
          {BACK_BLOCKS.map((block) => (
            <div key={block.role} className="space-y-1.5 border-l-2 border-border pl-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[8.5px] font-semibold text-ink lg:text-[9px]">{block.role}</span>
                <span className="shrink-0 font-mono text-[7px] tabular-nums text-ink-muted">{block.period}</span>
              </div>
              {block.bars.map((widthClass, idx) => (
                <div key={idx} className={`h-1.5 rounded-full bg-surface-subtle ${widthClass}`} />
              ))}
            </div>
          ))}
        </div>

          <div className="space-y-2.5 border-t border-border pt-3">
            <div>
              <p className="text-[7.5px] font-semibold tracking-[0.08em] text-ink-muted">CORE ARCHITECTURE</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {BACK_TAGS.map((tag) => (
                  <span key={tag} className="rounded bg-surface-subtle px-2 py-0.5 text-[7.5px] font-medium text-ink-secondary">{tag}</span>
                ))}
              </div>
            </div>
          <div className="flex items-center justify-between text-[7.5px] text-ink-muted">
            <span className="font-medium text-ink-secondary">M.S. Computer Science</span>
            <span className="font-mono tabular-nums">Stanford</span>
          </div>
        </div>
      </div>
      </motion.div>
    </motion.div>
  );
}

function FrontEditorialSheet({ x, y, rotateX, rotateY }: SheetParallaxProps) {
  return (
    <motion.div
      style={{ x, y, rotateX, rotateY, transformStyle: 'preserve-3d' }}
      className="relative z-10 mx-auto w-full max-w-[330px] sm:mx-0 sm:ml-6 sm:w-[360px] sm:max-w-none lg:ml-4 lg:w-[388px]"
    >
      <motion.div
        initial={{ opacity: 0, y: 24, rotate: -3.5 }}
        animate={{ opacity: 1, y: 0, rotate: -1.5 }}
        transition={{ duration: 0.72, delay: 0.22, ease: HERO_EASE }}
        className="flex aspect-[210/297] w-full select-none flex-col justify-between overflow-hidden rounded-[8px] border border-border-strong/70 bg-surface p-5 text-ink will-change-transform shadow-[0_32px_64px_-16px_rgba(15,20,41,0.18),0_12px_24px_-8px_rgba(15,20,41,0.08)] sm:p-6 lg:p-7"
      >
      <div className="space-y-3.5 lg:space-y-4">
        <div className="flex items-center gap-3 border-b border-border pb-3.5">
          <img src="/hero-avatar.jpg" alt="Elena Rostova portrait" width={44} height={44} loading="eager" decoding="async" {...({ fetchpriority: 'high' } as Record<string, string>)} className="h-11 w-11 shrink-0 rounded-full object-cover object-top ring-2 ring-accent/20 shadow-studio-xs sm:h-12 sm:w-12" />
          <div aria-hidden="true" className="h-9 w-[3px] shrink-0 rounded-full bg-accent sm:h-10" />
          <div className="min-w-0">
            <p className="truncate font-display text-[13.5px] font-bold tracking-[0.02em] text-ink sm:text-[15px] lg:text-[16px]">ELENA ROSTOVA</p>
            <p className="truncate text-[10.5px] font-medium text-accent sm:text-[11px] lg:text-[11.5px]">Principal Product Designer</p>
            <p className="mt-0.5 truncate text-[8.5px] text-ink-muted sm:text-[9px]">San Francisco, CA · elena@rostova.design</p>
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-[8px] font-bold tracking-[0.1em] text-ink-muted sm:text-[8.5px]">SUMMARY</p>
          <p className="text-[9px] leading-[1.48] text-ink-secondary sm:text-[9.5px] lg:text-[10px]">
            Design leader specializing in multi-platform systems, editorial typography, and
            high-trust interfaces across fintech and productivity products.
          </p>
        </div>

        <div className="space-y-2.5 lg:space-y-3">
          <p className="text-[8px] font-bold tracking-[0.1em] text-ink-muted sm:text-[8.5px]">EXPERIENCE</p>
          {FRONT_EXPERIENCE.map((item) => (
            <div key={item.company} className="space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="truncate text-[10px] font-semibold text-ink sm:text-[10.5px] lg:text-[11px]">{item.company}</p>
                <span className="shrink-0 font-mono text-[8px] tabular-nums text-ink-muted sm:text-[8.5px]">{item.period}</span>
              </div>
              <p className="text-[9px] font-medium text-ink-secondary sm:text-[9.5px]">{item.role}</p>
              <ul className="space-y-1 pl-3.5 text-[8.5px] leading-[1.45] text-ink-secondary sm:text-[9px] lg:text-[9.5px]">
                {item.highlights.map((bullet) => (
                  <li key={bullet} className="list-disc marker:text-accent/70">{bullet}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <div className="grid grid-cols-12 gap-3 border-t border-border pt-3">
          <div className="col-span-7 space-y-2">
            <p className="text-[8px] font-bold tracking-[0.1em] text-ink-muted sm:text-[8.5px]">CORE SKILLS</p>
            <div className="space-y-2">
              {FRONT_SKILLS.map((skill) => (
                <div key={skill.name} className="space-y-1">
                  <p className="text-[9px] font-medium text-ink sm:text-[9.5px]">{skill.name}</p>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-accent-soft">
                    <div className="h-full rounded-full bg-accent" style={{ width: skill.level }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="col-span-5 space-y-1 border-l border-border pl-3">
            <p className="text-[8px] font-bold tracking-[0.1em] text-ink-muted sm:text-[8.5px]">EDUCATION</p>
            <p className="text-[9.5px] font-semibold leading-snug text-ink sm:text-[10px]">Parsons School of Design</p>
            <p className="text-[8.5px] leading-snug text-ink-secondary sm:text-[9px]">BFA Communication Design</p>
            <p className="font-mono text-[8px] tabular-nums text-ink-muted sm:text-[8.5px]">2015 – 2019</p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5 text-[8px] text-ink-muted sm:text-[8.5px]">
          <span className="truncate">
            <span className="font-semibold text-ink-secondary">Recognition:</span> Red Dot · Type Directors Club
          </span>
          <span className="shrink-0 font-mono text-[7.5px] tabular-nums">A4 · 01/01</span>
        </div>
      </div>
      </motion.div>
    </motion.div>
  );
}

export function HeroSection({ isAuthenticated }: HeroSectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, CURSOR_SPRING);
  const smoothY = useSpring(pointerY, CURSOR_SPRING);
  const glowX = useTransform(smoothX, [-0.5, 0.5], [-24, 24]), glowY = useTransform(smoothY, [-0.5, 0.5], [-18, 18]);
  const backX = useTransform(smoothX, [-0.5, 0.5], [-14, 14]), backY = useTransform(smoothY, [-0.5, 0.5], [-10, 10]);
  const backRotateY = useTransform(smoothX, [-0.5, 0.5], [-5, 5]), backRotateX = useTransform(smoothY, [-0.5, 0.5], [4, -4]);
  const frontX = useTransform(smoothX, [-0.5, 0.5], [12, -12]), frontY = useTransform(smoothY, [-0.5, 0.5], [10, -10]);
  const frontRotateY = useTransform(smoothX, [-0.5, 0.5], [-7, 7]), frontRotateX = useTransform(smoothY, [-0.5, 0.5], [5, -5]);
  const badgeX = useTransform(smoothX, [-0.5, 0.5], [18, -18]), badgeY = useTransform(smoothY, [-0.5, 0.5], [12, -12]);

  const handleStageMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerX.set((event.clientX - rect.left) / rect.width - 0.5);
    pointerY.set((event.clientY - rect.top) / rect.height - 0.5);
  };
  const handleStageMouseLeave = () => { pointerX.set(0); pointerY.set(0); };

  const secondaryCta = isAuthenticated
    ? { to: '/dashboard', label: 'My resumes' }
    : { to: '/#templates', label: 'Browse templates' };

  return (
    <section
      aria-labelledby="hero-heading"
      className="overflow-x-clip bg-gradient-to-br from-canvas via-canvas to-accent-soft/60"
    >
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="space-y-6 lg:col-span-5">
            <motion.div {...reveal(0, 12)}>
              <span className="inline-flex items-center gap-2 rounded-full border border-accent/20 bg-accent-soft px-3.5 py-1 text-xs font-medium text-accent-hover">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" />
                A4 Resume Studio
              </span>
            </motion.div>

            <motion.h1
              id="hero-heading"
              {...reveal(0.07, 16)}
              className="font-display text-4xl font-bold leading-[1.05] tracking-[-0.03em] text-ink sm:text-5xl lg:text-[3.5rem]"
            >
              Write a resume that reads like it was typeset.
            </motion.h1>

            <motion.p
              {...reveal(0.14, 14)}
              className="max-w-[48ch] text-base leading-relaxed text-ink-secondary sm:text-[1.0625rem]"
            >
              Structure your experience once, switch recruiter-ready A4 layouts in a click, and
              export pixel-accurate PDFs without fighting margins.
            </motion.p>

            <motion.div {...reveal(0.21, 12)} className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/builder"
                className={buttonClasses({ variant: 'primary', size: 'lg', className: 'rounded-xl px-5 shadow-studio-md' })}
              >
                <span>{isAuthenticated ? 'Open builder' : 'Start building free'}</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
              <Link
                to={secondaryCta.to}
                className={buttonClasses({ variant: 'secondary', size: 'lg', className: 'rounded-xl px-5' })}
              >
                {secondaryCta.label}
              </Link>
            </motion.div>

            <motion.ul
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.28, ease: HERO_EASE }}
              className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-5 text-sm text-ink-secondary"
            >
              {TRUST_ITEMS.map((item) => (
                <li key={item} className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </motion.ul>
          </div>

          <div
            onMouseMove={handleStageMouseMove}
            onMouseLeave={handleStageMouseLeave}
            className="relative lg:col-span-7"
          >
            <motion.div
              aria-hidden="true"
              style={{
                x: glowX,
                y: glowY,
                background: 'radial-gradient(circle, rgba(124,42,232,0.18) 0%, rgba(124,42,232,0.06) 45%, transparent 72%)',
              }}
              className="pointer-events-none absolute inset-0 m-auto h-[380px] w-[380px] rounded-full will-change-transform sm:h-[460px] sm:w-[460px]"
            />
            <div
              aria-hidden="true"
              style={{
                background: 'radial-gradient(circle, rgba(99,102,241,0.14) 0%, transparent 70%)',
              }}
              className="pointer-events-none absolute right-0 top-10 h-64 w-64 rounded-full sm:h-80 sm:w-80"
            />

            <figure
              aria-label="Editorial A4 resume showcase"
              style={{ perspective: 1100 }}
              className="relative m-0 py-2 sm:pb-10 sm:pt-4 lg:pb-10 lg:pt-2"
            >
              <BackExecutiveSheet x={backX} y={backY} rotateX={backRotateX} rotateY={backRotateY} />
              <FrontEditorialSheet x={frontX} y={frontY} rotateX={frontRotateX} rotateY={frontRotateY} />

              <div className="mt-6 flex flex-col gap-2.5 sm:mt-0 sm:block">
                <motion.div style={{ x: badgeX, y: badgeY }} className="sm:absolute sm:-right-1 sm:top-0 sm:z-20 lg:-right-3 lg:-top-1">
                  <motion.div {...badgePop(0.36)} className="flex items-center gap-2.5 rounded-2xl border border-border/90 bg-surface/95 px-3.5 py-2.5 shadow-studio-md">
                    <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                      <Check className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 leading-tight">
                      <p className="text-xs font-semibold text-ink">ATS-clean structure</p>
                      <p className="mt-0.5 text-[11px] text-ink-secondary">100% selectable text</p>
                    </div>
                  </motion.div>
                </motion.div>

                <motion.div style={{ x: badgeX, y: badgeY }} className="sm:absolute sm:bottom-2 sm:left-0 sm:z-20 lg:bottom-2 lg:-left-2">
                  <motion.div {...badgePop(0.44)} className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-primary px-3.5 py-2.5 text-white shadow-studio-md">
                    <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-accent ring-4 ring-accent/25" />
                    <div className="min-w-0 leading-tight">
                      <p className="text-xs font-semibold text-white">Exact A4 PDF export</p>
                      <p className="mt-0.5 text-[11px] text-white/75">Matches preview 1:1</p>
                    </div>
                  </motion.div>
                </motion.div>
              </div>
            </figure>
          </div>
        </div>
      </div>
    </section>
  );
}
