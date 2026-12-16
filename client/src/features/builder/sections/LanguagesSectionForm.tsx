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
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-ink">
            <Languages className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
            <h2 className="text-base font-semibold tracking-[-0.01em]">Languages</h2>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Spoken and written languages alongside your fluency level.
          </p>
        </div>
        <Button size="sm" variant="secondary" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={addItem}>
          Add language
        </Button>
      </header>

      {items.length === 0 ? (
        <EmptyState
          icon={<Languages className="h-5 w-5" />}
          title="No languages listed"
          description="Add languages you can work in professionally."
          action={
            <Button size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={addItem}>
              Add language
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3.5 shadow-studio-xs sm:flex-row sm:items-end"
            >
              <Input
                label="Language"
                placeholder="English"
                value={item.name}
                maxLength={80}
                onChange={(e) => updateItem(item.id, { name: e.target.value })}
                containerClassName="flex-1"
              />
              <Select
                label="Proficiency"
                options={PROFICIENCY_OPTIONS}
                value={item.proficiency}
                onChange={(e) => updateItem(item.id, { proficiency: e.target.value })}
                containerClassName="sm:w-56"
              />
              <Button
                size="md"
                variant="ghost"
                aria-label="Remove language"
                onClick={() => removeItem(item.id)}
              >
                <Trash2 className="h-4 w-4 text-ink-secondary" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
