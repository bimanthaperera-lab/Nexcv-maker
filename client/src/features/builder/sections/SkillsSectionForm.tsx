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
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-ink">
            <Wrench className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
            <h2 className="text-base font-semibold tracking-[-0.01em]">Skills</h2>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Group skills by category (e.g. Frontend, Backend, Databases). Separate multiple skills
            with commas or press Enter.
          </p>
        </div>
        <Button size="sm" variant="secondary" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={addGroup}>
          Add group
        </Button>
      </header>

      {groups.length === 0 ? (
        <EmptyState
          icon={<Wrench className="h-5 w-5" />}
          title="No skill groups yet"
          description="Organize your technical tools and domain expertise into scannable groups."
          action={
            <Button size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={addGroup}>
              Add skill group
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {groups.map((group, idx) => (
            <section
              key={group.id}
              className="rounded-lg border border-border bg-surface p-4 shadow-studio-xs space-y-3.5"
            >
              <div className="flex items-end gap-2">
                <Input
                  label={`Category ${idx + 1}`}
                  placeholder="Languages & Frameworks"
                  value={group.category}
                  maxLength={80}
                  onChange={(e) => updateCategory(group.id, e.target.value)}
                  containerClassName="flex-1"
                />
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Remove skill group"
                  onClick={() => removeGroup(group.id)}
                >
                  <Trash2 className="h-3.5 w-3.5 text-ink-secondary" />
                </Button>
              </div>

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
                <Button size="md" variant="secondary" onClick={() => addSkillTag(group.id)}>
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
