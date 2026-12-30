import type { ProjectItem } from '@nexcv/shared';
import { FolderGit2, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button, EmptyState, Input, Textarea } from '../../../components/ui';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import { createItemId } from '../store/types';

function createEmptyProject(): ProjectItem {
  return {
    id: createItemId(),
    name: '',
    role: '',
    url: '',
    startDate: '',
    endDate: '',
    description: '',
    technologies: [],
    highlights: [],
  };
}

export function ProjectsSectionForm() {
  const items = useCvBuilderStore((state) => state.getActiveDraft().content.projects);
  const setProjects = useCvBuilderStore((state) => state.setProjects);
  const [techInputs, setTechInputs] = useState<Record<string, string>>({});

  const addItem = () => setProjects([...items, createEmptyProject()]);

  const updateItem = (id: string, patch: Partial<ProjectItem>) => {
    setProjects(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeItem = (id: string) => {
    setProjects(items.filter((item) => item.id !== id));
    setTechInputs((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleTechChange = (id: string, raw: string) => {
    setTechInputs((prev) => ({ ...prev, [id]: raw }));
    const technologies = raw
      .split(',')
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0 && entry.length <= 60)
      .slice(0, 25);
    updateItem(id, { technologies });
  };

  return (
    <div className="space-y-5">
      <header className="flex items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <FolderGit2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
              Projects
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Highlight shipped software, open-source repositories, or capstone builds.
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          leftIcon={<Plus className="h-3.5 w-3.5" />}
          onClick={addItem}
          className="shrink-0 rounded-xl"
        >
          Add project
        </Button>
      </header>

      {items.length === 0 ? (
        <EmptyState
          className="!rounded-2xl bg-surface/80 shadow-studio-xs"
          icon={<FolderGit2 className="h-5 w-5" />}
          title="No projects added yet"
          description="Showcase 2 to 4 projects with live links and core technologies used."
          action={
            <Button
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={addItem}
              className="rounded-xl"
            >
              Add project
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {items.map((item, idx) => {
            const dateRange = [item.startDate, item.endDate].filter(Boolean).join(' – ');
            const subtitle = [item.role, dateRange].filter(Boolean).join(' · ');

            return (
              <section
                key={item.id}
                className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-studio-xs"
              >
                <div className="flex items-center justify-between gap-2 border-b border-border/70 pb-3">
                  <div className="min-w-0">
                    <p className="font-display truncate text-sm font-bold text-ink">
                      {item.name || `Project ${idx + 1}`}
                    </p>
                    {subtitle && (
                      <p className="truncate text-[11px] text-ink-muted">{subtitle}</p>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label="Remove project"
                    onClick={() => removeItem(item.id)}
                    leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                    className="shrink-0 rounded-xl text-ink-secondary hover:!bg-danger-soft hover:!text-danger"
                  >
                    Remove
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Project name"
                    placeholder="NexCV Studio"
                    value={item.name}
                    maxLength={120}
                    onChange={(e) => updateItem(item.id, { name: e.target.value })}
                  />
                  <Input
                    label="Your role"
                    placeholder="Lead Developer"
                    value={item.role}
                    maxLength={120}
                    onChange={(e) => updateItem(item.id, { role: e.target.value })}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <Input
                    label="URL (optional)"
                    placeholder="https://github.com/..."
                    value={item.url}
                    maxLength={300}
                    onChange={(e) => updateItem(item.id, { url: e.target.value })}
                  />
                  <Input
                    label="Start date"
                    placeholder="Mar 2025"
                    value={item.startDate}
                    maxLength={40}
                    onChange={(e) => updateItem(item.id, { startDate: e.target.value })}
                  />
                  <Input
                    label="End date"
                    placeholder="Present"
                    value={item.endDate}
                    maxLength={40}
                    onChange={(e) => updateItem(item.id, { endDate: e.target.value })}
                  />
                </div>

                <Input
                  label="Technologies (comma-separated)"
                  placeholder="React, TypeScript, Express, MongoDB, Puppeteer"
                  value={techInputs[item.id] ?? item.technologies.join(', ')}
                  maxLength={400}
                  onChange={(e) => handleTechChange(item.id, e.target.value)}
                />

                <Textarea
                  label="Description"
                  rows={3}
                  maxLength={3000}
                  placeholder="What problem it solves, architecture decisions, and measurable outcome..."
                  value={item.description}
                  onChange={(e) => updateItem(item.id, { description: e.target.value })}
                />
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
