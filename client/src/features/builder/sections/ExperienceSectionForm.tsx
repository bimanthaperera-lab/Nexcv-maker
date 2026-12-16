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
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-ink">
            <Briefcase className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
            <h2 className="text-base font-semibold tracking-[-0.01em]">Work experience</h2>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            List recent roles first with concrete, quantified bullet points.
          </p>
        </div>
        <Button size="sm" variant="secondary" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={addItem}>
          Add role
        </Button>
      </header>

      {items.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="h-5 w-5" />}
          title="No experience added yet"
          description="Add your current or past roles to build out your career timeline."
          action={
            <Button size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={addItem}>
              Add first role
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {items.map((item, idx) => (
            <section
              key={item.id}
              className="rounded-lg border border-border bg-surface p-4 shadow-studio-xs space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-ink">
                  {item.role || item.company ? `${item.role || 'Role'} — ${item.company || 'Company'}` : `Role ${idx + 1}`}
                </p>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Remove role"
                  onClick={() => removeItem(item.id)}
                  leftIcon={<Trash2 className="h-3.5 w-3.5 text-ink-secondary" />}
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
                    >
                      <Trash2 className="h-3.5 w-3.5 text-ink-secondary" />
                    </Button>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
