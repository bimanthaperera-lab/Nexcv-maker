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
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <Award className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
              Certifications
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Verified technical certifications, licenses, and credential IDs.
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          leftIcon={<Plus className="h-3.5 w-3.5" />}
          onClick={addItem}
          className="shrink-0 rounded-xl"
        >
          Add certification
        </Button>
      </header>

      {items.length === 0 ? (
        <EmptyState
          className="!rounded-2xl bg-surface/80 shadow-studio-xs"
          icon={<Award className="h-5 w-5" />}
          title="No certifications added"
          description="List industry credentials relevant to the position you are targeting."
          action={
            <Button
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={addItem}
              className="rounded-xl"
            >
              Add certification
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {items.map((item, idx) => {
            const subtitle = [item.issuer, item.issueDate].filter(Boolean).join(' · ');

            return (
              <section
                key={item.id}
                className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-studio-xs"
              >
                <div className="flex items-center justify-between gap-2 border-b border-border/70 pb-3">
                  <div className="min-w-0">
                    <p className="font-display truncate text-sm font-bold text-ink">
                      {item.name || `Certification ${idx + 1}`}
                    </p>
                    {subtitle && (
                      <p className="truncate text-[11px] text-ink-muted">{subtitle}</p>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label="Remove certification"
                    onClick={() => removeItem(item.id)}
                    leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                    className="shrink-0 rounded-xl text-ink-secondary hover:!bg-danger-soft hover:!text-danger"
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
            );
          })}
        </div>
      )}
    </div>
  );
}
