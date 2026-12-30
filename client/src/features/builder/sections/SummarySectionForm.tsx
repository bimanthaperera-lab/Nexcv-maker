import { AlignLeft } from 'lucide-react';
import { Textarea } from '../../../components/ui';
import { useCvBuilderStore } from '../store/cvBuilderStore';

export function SummarySectionForm() {
  const summary = useCvBuilderStore((state) => state.getActiveDraft().content.summary);
  const updateSummary = useCvBuilderStore((state) => state.updateSummary);

  return (
    <div className="space-y-5">
      <header className="space-y-1.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <AlignLeft className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
            Professional summary
          </h2>
        </div>
        <p className="text-xs leading-relaxed text-ink-secondary">
          Write 2 to 4 direct sentences highlighting your experience, primary stack, and measurable
          outcomes.
        </p>
      </header>

      <section className="rounded-2xl border border-border bg-surface p-5 shadow-studio-xs">
        <Textarea
          label="Summary"
          rows={6}
          maxLength={1200}
          showCount
          placeholder="Full-stack engineer with 4+ years building TypeScript and Node.js applications..."
          value={summary}
          onChange={(e) => updateSummary(e.target.value)}
          helperText="Keep it specific to the target role. Avoid generic buzzwords."
        />
      </section>
    </div>
  );
}
