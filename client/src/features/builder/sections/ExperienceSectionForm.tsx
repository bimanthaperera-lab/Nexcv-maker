import type { ExperienceItem } from '@nexcv/shared';
import { Briefcase, Plus, Trash2 } from 'lucide-react';
import { Button, EmptyState, Input, Textarea } from '../../../components/ui';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import { createItemId } from '../store/types';

function createEmptyExperience(): ExperienceItem {
  return {
    id: createItemId(),
    company: '',
    role: '',
    location: '',
    startDate: '',
    endDate: '',
    current: false,
    summary: '',
    highlights: [''],
  };
}

export function ExperienceSectionForm() {
  const items = useCvBuilderStore((state) => state.getActiveDraft().content.experience);
  const setExperience = useCvBuilderStore((state) => state.setExperience);

  const addItem = () => setExperience([...items, createEmptyExperience()]);

  const updateItem = (id: string, patch: Partial<ExperienceItem>) => {
    setExperience(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeItem = (id: string) => {
    setExperience(items.filter((item) => item.id !== id));
  };

  const updateHighlight = (id: string, index: number, value: string) => {
    const target = items.find((item) => item.id === id);
    if (!target) return;
    const next = target.highlights.map((entry, idx) => (idx === index ? value : entry));
    updateItem(id, { highlights: next });
  };

  const addHighlight = (id: string) => {
    const target = items.find((item) => item.id === id);
    if (!target || target.highlights.length >= 20) return;
    updateItem(id, { highlights: [...target.highlights, ''] });
  };

  const removeHighlight = (id: string, index: number) => {
    const target = items.find((item) => item.id === id);
    if (!target) return;
    updateItem(id, { highlights: target.highlights.filter((_, idx) => idx !== index) });
  };

  return (
    <div className="space-y-5">
      <header className="flex items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <Briefcase className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
              Work experience
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            List recent roles first with concrete, quantified bullet points.
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          leftIcon={<Plus className="h-3.5 w-3.5" />}
          onClick={addItem}
          className="shrink-0 rounded-xl"
        >
          Add role
        </Button>
      </header>

      {items.length === 0 ? (
        <EmptyState
          className="!rounded-2xl bg-surface/80 shadow-studio-xs"
          icon={<Briefcase className="h-5 w-5" />}
          title="No experience added yet"
          description="Add your current or past roles to build out your career timeline."
          action={
            <Button
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={addItem}
              className="rounded-xl"
            >
              Add first role
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {items.map((item, idx) => {
            const dateRange = [item.startDate, item.current ? 'Present' : item.endDate]
              .filter(Boolean)
              .join(' – ');
            const subtitle = [item.company, dateRange].filter(Boolean).join(' · ');

            return (
              <section
                key={item.id}
                className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-studio-xs"
              >
                <div className="flex items-center justify-between gap-2 border-b border-border/70 pb-3">
                  <div className="min-w-0">
                    <p className="font-display truncate text-sm font-bold text-ink">
                      {item.role || `Role ${idx + 1}`}
                    </p>
                    {subtitle && (
                      <p className="truncate text-[11px] text-ink-muted">{subtitle}</p>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label="Remove role"
                    onClick={() => removeItem(item.id)}
                    leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                    className="shrink-0 rounded-xl text-ink-secondary hover:!bg-danger-soft hover:!text-danger"
                  >
                    Remove
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Role title"
                    placeholder="Senior Software Engineer"
                    value={item.role}
                    maxLength={120}
                    onChange={(e) => updateItem(item.id, { role: e.target.value })}
                  />
                  <Input
                    label="Company"
                    placeholder="Acme Labs"
                    value={item.company}
                    maxLength={120}
                    onChange={(e) => updateItem(item.id, { company: e.target.value })}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <Input
                    label="Location"
                    placeholder="Remote / Colombo"
                    value={item.location}
                    maxLength={120}
                    onChange={(e) => updateItem(item.id, { location: e.target.value })}
                  />
                  <Input
                    label="Start date"
                    placeholder="Jan 2023"
                    value={item.startDate}
                    maxLength={40}
                    onChange={(e) => updateItem(item.id, { startDate: e.target.value })}
                  />
                  <Input
                    label="End date"
                    placeholder={item.current ? 'Present' : 'Dec 2025'}
                    disabled={item.current}
                    value={item.current ? 'Present' : item.endDate}
                    maxLength={40}
                    onChange={(e) => updateItem(item.id, { endDate: e.target.value })}
                  />
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-ink-secondary select-none">
                  <input
                    type="checkbox"
                    checked={item.current}
                    onChange={(e) =>
                      updateItem(item.id, {
                        current: e.target.checked,
                        endDate: e.target.checked ? '' : item.endDate,
                      })
                    }
                    className="h-3.5 w-3.5 rounded border-border accent-accent"
                  />
                  I currently work here
                </label>

                <Textarea
                  label="Role overview (optional)"
                  rows={2}
                  maxLength={4000}
                  placeholder="Brief context about the team or product scope..."
                  value={item.summary}
                  onChange={(e) => updateItem(item.id, { summary: e.target.value })}
                />

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-ink">Key achievements</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      leftIcon={<Plus className="h-3.5 w-3.5" />}
                      onClick={() => addHighlight(item.id)}
                      className="rounded-xl"
                    >
                      Add bullet
                    </Button>
                  </div>
                  {item.highlights.map((bullet, bIdx) => (
                    <div key={`${item.id}-b-${bIdx}`} className="flex items-center gap-2">
                      <Input
                        aria-label={`Achievement bullet ${bIdx + 1}`}
                        placeholder="Cut API p95 latency from 420ms to 110ms by indexing core queries"
                        value={bullet}
                        maxLength={1000}
                        onChange={(e) => updateHighlight(item.id, bIdx, e.target.value)}
                        containerClassName="flex-1"
                      />
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label="Delete bullet"
                        onClick={() => removeHighlight(item.id, bIdx)}
                        className="rounded-xl text-ink-secondary hover:!bg-danger-soft hover:!text-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
