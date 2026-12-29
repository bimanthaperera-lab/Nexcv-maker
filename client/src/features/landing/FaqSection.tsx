import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Minus, Plus } from 'lucide-react';
import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/cn';

interface FaqItem {
  readonly question: string;
  readonly answer: string;
}

const FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'Is NexCV free to use?',
    answer:
      'Yes. Create a free account to draft multiple tailored resumes, switch templates anytime, refine summaries and bullets with guided writing help, and export clean A4 PDFs.',
  },
  {
    question: 'Will switching templates erase my edits or custom styling?',
    answer:
      'No. Your resume sections stay structured separately from the visual layout, so you can explore different templates anytime without losing text or saved design tweaks.',
  },
  {
    question: 'Are NexCV resumes readable by applicant tracking systems (ATS)?',
    answer:
      'Yes. Every published layout uses clean semantic structure and selectable text so automated screening tools and human recruiters can parse your experience accurately.',
  },
  {
    question: 'Does the downloaded PDF match the live preview exactly?',
    answer:
      'Yes. The studio preview uses exact A4 (210 × 297 mm) sheet proportions so margins, typography, and spacing match your exported PDF.',
  },
  {
    question: 'Can I upload a headshot or get help refining my summary and bullets?',
    answer:
      'Yes. Signed-in accounts can upload a clean resume headshot directly in the editor and review side-by-side writing suggestions before applying any change.',
  },
  {
    question: 'Can I keep multiple tailored resumes in one free account?',
    answer:
      'Yes. Save separate versions for different roles from your dashboard, duplicate any resume as a starting point, and update them whenever you apply.',
  },
];

const ACCORDION_EASE = [0.22, 1, 0.36, 1] as const;

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const baseId = useId();
  const prefersReducedMotion = useReducedMotion();

  const toggleItem = (index: number) => {
    setOpenIndex((prev) => (prev === index ? null : index));
  };

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="scroll-mt-16 bg-canvas py-16 sm:py-24"
    >
      <div className="mx-auto grid max-w-6xl items-start gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12">
        <div className="space-y-4 lg:sticky lg:top-24 lg:col-span-4">
          <h2
            id="faq-heading"
            className="font-display text-3xl font-bold leading-[1.12] tracking-[-0.025em] text-ink sm:text-[2.25rem]"
          >
            Frequently asked questions
          </h2>
          <p className="max-w-[38ch] text-base leading-relaxed text-ink-secondary">
            Straight answers on templates, safe layout switching, ATS readability, and print-ready
            A4 PDF exports.
          </p>
          <div className="pt-1">
            <Link
              to="/builder"
              className="inline-flex items-center gap-1.5 rounded-md text-sm font-semibold text-accent transition-colors hover:text-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span>Open the builder</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="lg:col-span-8">
          <div className="divide-y divide-border rounded-[22px] border border-border bg-surface px-6 py-2 shadow-studio-xs sm:px-8">
            {FAQ_ITEMS.map((item, index) => {
              const isOpen = openIndex === index;
              const btnId = `${baseId}-btn-${index}`;
              const panelId = `${baseId}-panel-${index}`;

              return (
                <div key={item.question} className="py-5">
                  <h3>
                    <button
                      type="button"
                      id={btnId}
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => toggleItem(index)}
                      className="group flex w-full cursor-pointer items-start justify-between gap-4 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
                    >
                      <span className="font-display text-base font-semibold leading-snug tracking-[-0.015em] text-ink transition-colors group-hover:text-accent sm:text-[1.0625rem]">
                        {item.question}
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          'mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors duration-150',
                          isOpen
                            ? 'bg-accent-soft text-accent'
                            : 'bg-surface-subtle text-ink-secondary group-hover:bg-accent-soft/70 group-hover:text-accent',
                        )}
                      >
                        {isOpen ? (
                          <Minus className="h-4 w-4" />
                        ) : (
                          <Plus className="h-4 w-4" />
                        )}
                      </span>
                    </button>
                  </h3>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={panelId}
                        role="region"
                        aria-labelledby={btnId}
                        initial={prefersReducedMotion ? { opacity: 1 } : { height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        transition={{
                          duration: prefersReducedMotion ? 0 : 0.24,
                          ease: ACCORDION_EASE,
                        }}
                        className="overflow-hidden"
                      >
                        <p className="max-w-[64ch] pt-3 pr-10 text-sm leading-relaxed text-ink-secondary sm:text-[0.9375rem]">
                          {item.answer}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
