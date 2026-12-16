import { AlignLeft } from 'lucide-react';
import { Textarea } from '../../../components/ui';
import { useCvBuilderStore } from '../store/cvBuilderStore';

export function SummarySectionForm() {
  const summary = useCvBuilderStore((state) => state.getActiveDraft().content.summary);
  const updateSummary = useCvBuilderStore((state) => state.updateSummary);

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <div className="flex items-center gap-2 text-ink">
          <AlignLeft className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
          <h2 className="text-base font-semibold tracking-[-0.01em]">Professional summary</h2>
        </div>
        <p className="text-xs leading-relaxed text-ink-secondary">
          Write 2 to 4 direct sentences highlighting your experience, primary stack, and measurable
          outcomes.
        </p>
      </header>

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
    </div>
  );
}
