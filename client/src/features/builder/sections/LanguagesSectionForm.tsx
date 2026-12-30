import type { LanguageItem } from '@nexcv/shared';
import { Languages, Plus, Trash2 } from 'lucide-react';
import { Button, EmptyState, Input, Select, type SelectOption } from '../../../components/ui';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import { createItemId } from '../store/types';

const PROFICIENCY_OPTIONS: ReadonlyArray<SelectOption> = [
  { value: '', label: 'Select proficiency' },
  { value: 'Native', label: 'Native or bilingual' },
  { value: 'Fluent', label: 'Full professional proficiency' },
  { value: 'Professional', label: 'Professional working proficiency' },
  { value: 'Intermediate', label: 'Limited working proficiency' },
  { value: 'Basic', label: 'Elementary proficiency' },
];

function createEmptyLanguage(): LanguageItem {
  return {
    id: createItemId(),
    name: '',
    proficiency: 'Professional',
  };
}

export function LanguagesSectionForm() {
  const items = useCvBuilderStore((state) => state.getActiveDraft().content.languages);
  const setLanguages = useCvBuilderStore((state) => state.setLanguages);

  const addItem = () => setLanguages([...items, createEmptyLanguage()]);

  const updateItem = (id: string, patch: Partial<LanguageItem>) => {
    setLanguages(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeItem = (id: string) => {
    setLanguages(items.filter((item) => item.id !== id));
  };

  return (
    <div className="space-y-5">
      <header className="flex items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <Languages className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
              Languages
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Spoken and written languages alongside your fluency level.
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          leftIcon={<Plus className="h-3.5 w-3.5" />}
          onClick={addItem}
          className="shrink-0 rounded-xl"
        >
          Add language
        </Button>
      </header>

      {items.length === 0 ? (
        <EmptyState
          className="!rounded-2xl bg-surface/80 shadow-studio-xs"
          icon={<Languages className="h-5 w-5" />}
          title="No languages listed"
          description="Add languages you can work in professionally."
          action={
            <Button
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={addItem}
              className="rounded-xl"
            >
              Add language
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {items.map((item, idx) => (
            <section
              key={item.id}
              className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-studio-xs"
            >
              <div className="flex items-center justify-between gap-2 border-b border-border/70 pb-3">
                <div className="min-w-0">
                  <p className="font-display truncate text-sm font-bold text-ink">
                    {item.name || `Language ${idx + 1}`}
                  </p>
                  {item.proficiency && (
                    <p className="truncate text-[11px] text-ink-muted">{item.proficiency}</p>
                  )}
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Remove language"
                  onClick={() => removeItem(item.id)}
                  leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                  className="shrink-0 rounded-xl text-ink-secondary hover:!bg-danger-soft hover:!text-danger"
                >
                  Remove
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Language"
                  placeholder="English"
                  value={item.name}
                  maxLength={80}
                  onChange={(e) => updateItem(item.id, { name: e.target.value })}
                />
                <Select
                  label="Proficiency"
                  options={PROFICIENCY_OPTIONS}
                  value={item.proficiency}
                  onChange={(e) => updateItem(item.id, { proficiency: e.target.value })}
                />
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
