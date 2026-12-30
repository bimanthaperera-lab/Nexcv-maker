import type { SkillGroup } from '@nexcv/shared';
import { Plus, Trash2, Wrench, X } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import { Badge, Button, EmptyState, Input } from '../../../components/ui';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import { createItemId } from '../store/types';

function createEmptySkillGroup(): SkillGroup {
  return {
    id: createItemId(),
    category: '',
    items: [],
  };
}

export function SkillsSectionForm() {
  const groups = useCvBuilderStore((state) => state.getActiveDraft().content.skills);
  const setSkills = useCvBuilderStore((state) => state.setSkills);
  const [draftInputs, setDraftInputs] = useState<Record<string, string>>({});

  const addGroup = () => setSkills([...groups, createEmptySkillGroup()]);

  const updateCategory = (id: string, category: string) => {
    setSkills(groups.map((group) => (group.id === id ? { ...group, category } : group)));
  };

  const removeGroup = (id: string) => {
    setSkills(groups.filter((group) => group.id !== id));
  };

  const addSkillTag = (groupId: string) => {
    const raw = (draftInputs[groupId] ?? '').trim();
    if (!raw) return;
    const tokens = raw
      .split(',')
      .map((part) => part.trim())
      .filter((part) => part.length > 0 && part.length <= 80);
    if (tokens.length === 0) return;

    setSkills(
      groups.map((group) => {
        if (group.id !== groupId) return group;
        const existing = new Set(group.items.map((item) => item.toLowerCase()));
        const uniqueNew = tokens.filter((token) => !existing.has(token.toLowerCase()));
        return { ...group, items: [...group.items, ...uniqueNew].slice(0, 50) };
      }),
    );
    setDraftInputs((prev) => ({ ...prev, [groupId]: '' }));
  };

  const removeSkillTag = (groupId: string, skillIndex: number) => {
    setSkills(
      groups.map((group) =>
        group.id === groupId
          ? { ...group, items: group.items.filter((_, idx) => idx !== skillIndex) }
          : group,
      ),
    );
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>, groupId: string) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      addSkillTag(groupId);
    }
  };

  return (
    <div className="space-y-5">
      <header className="flex items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <Wrench className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">Skills</h2>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Group skills by category (e.g. Frontend, Backend, Databases). Separate multiple skills
            with commas or press Enter.
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          leftIcon={<Plus className="h-3.5 w-3.5" />}
          onClick={addGroup}
          className="shrink-0 rounded-xl"
        >
          Add group
        </Button>
      </header>

      {groups.length === 0 ? (
        <EmptyState
          className="!rounded-2xl bg-surface/80 shadow-studio-xs"
          icon={<Wrench className="h-5 w-5" />}
          title="No skill groups yet"
          description="Organize your technical tools and domain expertise into scannable groups."
          action={
            <Button
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={addGroup}
              className="rounded-xl"
            >
              Add skill group
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {groups.map((group, idx) => (
            <section
              key={group.id}
              className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-studio-xs"
            >
              <div className="flex items-center justify-between gap-2 border-b border-border/70 pb-3">
                <div className="min-w-0">
                  <p className="font-display truncate text-sm font-bold text-ink">
                    {group.category || `Skill group ${idx + 1}`}
                  </p>
                  <p className="truncate text-[11px] text-ink-muted">
                    {group.items.length} {group.items.length === 1 ? 'skill' : 'skills'}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Remove skill group"
                  onClick={() => removeGroup(group.id)}
                  leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                  className="shrink-0 rounded-xl text-ink-secondary hover:!bg-danger-soft hover:!text-danger"
                >
                  Remove
                </Button>
              </div>

              <Input
                label={`Category ${idx + 1}`}
                placeholder="Languages & Frameworks"
                value={group.category}
                maxLength={80}
                onChange={(e) => updateCategory(group.id, e.target.value)}
              />

              <div className="flex items-end gap-2">
                <Input
                  label="Add skills"
                  placeholder="TypeScript, React, Node.js, MongoDB"
                  value={draftInputs[group.id] ?? ''}
                  onChange={(e) =>
                    setDraftInputs((prev) => ({ ...prev, [group.id]: e.target.value }))
                  }
                  onKeyDown={(e) => handleKeyDown(e, group.id)}
                  containerClassName="flex-1"
                />
                <Button
                  size="md"
                  variant="secondary"
                  onClick={() => addSkillTag(group.id)}
                  className="rounded-xl"
                >
                  Add
                </Button>
              </div>

              {group.items.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {group.items.map((skill, skillIdx) => (
                    <Badge key={`${group.id}-${skill}`} variant="neutral" className="gap-1 pr-1.5">
                      <span>{skill}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${skill}`}
                        onClick={() => removeSkillTag(group.id, skillIdx)}
                        className="rounded p-0.5 text-ink-muted hover:text-ink"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
