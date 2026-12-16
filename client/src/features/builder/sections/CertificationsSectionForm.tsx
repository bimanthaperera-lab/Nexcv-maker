import type { CertificationItem } from '@nexcv/shared';
import { Award, Plus, Trash2 } from 'lucide-react';
import { Button, EmptyState, Input } from '../../../components/ui';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import { createItemId } from '../store/types';

function createEmptyCertification(): CertificationItem {
  return {
    id: createItemId(),
    name: '',
    issuer: '',
    issueDate: '',
    expiryDate: '',
    credentialId: '',
    url: '',
  };
}

export function CertificationsSectionForm() {
  const items = useCvBuilderStore((state) => state.getActiveDraft().content.certifications);
  const setCertifications = useCvBuilderStore((state) => state.setCertifications);

  const addItem = () => setCertifications([...items, createEmptyCertification()]);

  const updateItem = (id: string, patch: Partial<CertificationItem>) => {
    setCertifications(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeItem = (id: string) => {
    setCertifications(items.filter((item) => item.id !== id));
  };

  return (
    <div className="space-y-5">
      <header className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-ink">
            <Award className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
            <h2 className="text-base font-semibold tracking-[-0.01em]">Certifications</h2>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Verified technical certifications, licenses, and credential IDs.
          </p>
        </div>
        <Button size="sm" variant="secondary" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={addItem}>
          Add certification
        </Button>
      </header>

      {items.length === 0 ? (
        <EmptyState
          icon={<Award className="h-5 w-5" />}
          title="No certifications added"
          description="List industry credentials relevant to the position you are targeting."
          action={
            <Button size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={addItem}>
              Add certification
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
                  {item.name || `Certification ${idx + 1}`}
                </p>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Remove certification"
                  onClick={() => removeItem(item.id)}
                  leftIcon={<Trash2 className="h-3.5 w-3.5 text-ink-secondary" />}
                >
                  Remove
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Certification name"
                  placeholder="MongoDB Associate Developer"
                  value={item.name}
                  maxLength={160}
                  onChange={(e) => updateItem(item.id, { name: e.target.value })}
                />
                <Input
                  label="Issuing organization"
                  placeholder="MongoDB University"
                  value={item.issuer}
                  maxLength={160}
                  onChange={(e) => updateItem(item.id, { issuer: e.target.value })}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <Input
                  label="Issue date"
                  placeholder="Jun 2025"
                  value={item.issueDate}
                  maxLength={40}
                  onChange={(e) => updateItem(item.id, { issueDate: e.target.value })}
                />
                <Input
                  label="Expiry (optional)"
                  placeholder="No expiry"
                  value={item.expiryDate}
                  maxLength={40}
                  onChange={(e) => updateItem(item.id, { expiryDate: e.target.value })}
                />
                <Input
                  label="Credential ID"
                  placeholder="MDB-2025-8812"
                  value={item.credentialId}
                  maxLength={120}
                  onChange={(e) => updateItem(item.id, { credentialId: e.target.value })}
                />
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
