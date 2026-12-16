import type { ReferenceItem } from '@nexcv/shared';
import { Plus, Trash2, Users } from 'lucide-react';
import { Button, EmptyState, Input } from '../../../components/ui';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import { createItemId } from '../store/types';

function createEmptyReference(): ReferenceItem {
  return {
    id: createItemId(),
    name: '',
    title: '',
    company: '',
    email: '',
    phone: '',
    relationship: '',
  };
}

export function ReferencesSectionForm() {
  const items = useCvBuilderStore((state) => state.getActiveDraft().content.references);
  const setReferences = useCvBuilderStore((state) => state.setReferences);

  const addItem = () => setReferences([...items, createEmptyReference()]);

  const updateItem = (id: string, patch: Partial<ReferenceItem>) => {
    setReferences(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeItem = (id: string) => {
    setReferences(items.filter((item) => item.id !== id));
  };

  return (
    <div className="space-y-5">
      <header className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-ink">
            <Users className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
            <h2 className="text-base font-semibold tracking-[-0.01em]">References</h2>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Optional professional references. Leave empty or hide the section if not needed.
          </p>
        </div>
        <Button size="sm" variant="secondary" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={addItem}>
          Add reference
        </Button>
      </header>

      {items.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No references added"
          description="Add a former manager or mentor who agreed to serve as a reference."
          action={
            <Button size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={addItem}>
              Add reference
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
                  {item.name || `Reference ${idx + 1}`}
                </p>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Remove reference"
                  onClick={() => removeItem(item.id)}
                  leftIcon={<Trash2 className="h-3.5 w-3.5 text-ink-secondary" />}
                >
                  Remove
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Full name"
                  placeholder="Nimali Silva"
                  value={item.name}
                  maxLength={120}
                  onChange={(e) => updateItem(item.id, { name: e.target.value })}
                />
                <Input
                  label="Role & company"
                  placeholder="Engineering Manager"
                  value={item.title}
                  maxLength={120}
                  onChange={(e) => updateItem(item.id, { title: e.target.value })}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Company"
                  placeholder="Acme Labs"
                  value={item.company}
                  maxLength={120}
                  onChange={(e) => updateItem(item.id, { company: e.target.value })}
                />
                <Input
                  label="Relationship"
                  placeholder="Direct manager"
                  value={item.relationship}
                  maxLength={120}
                  onChange={(e) => updateItem(item.id, { relationship: e.target.value })}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Email"
                  type="email"
                  placeholder="nimali@acme.example"
                  value={item.email}
                  maxLength={255}
                  onChange={(e) => updateItem(item.id, { email: e.target.value })}
                />
                <Input
                  label="Phone"
                  type="tel"
                  placeholder="+94 71 555 0100"
                  value={item.phone}
                  maxLength={40}
                  onChange={(e) => updateItem(item.id, { phone: e.target.value })}
                />
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
