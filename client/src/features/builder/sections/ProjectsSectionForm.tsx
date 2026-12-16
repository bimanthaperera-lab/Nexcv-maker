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
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-ink">
            <FolderGit2 className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
            <h2 className="text-base font-semibold tracking-[-0.01em]">Projects</h2>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Highlight shipped software, open-source repositories, or capstone builds.
          </p>
        </div>
        <Button size="sm" variant="secondary" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={addItem}>
          Add project
        </Button>
      </header>

      {items.length === 0 ? (
        <EmptyState
          icon={<FolderGit2 className="h-5 w-5" />}
          title="No projects added yet"
          description="Showcase 2 to 4 projects with live links and core technologies used."
          action={
            <Button size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={addItem}>
              Add project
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
                <p className="text-xs font-medium text-ink">{item.name || `Project ${idx + 1}`}</p>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Remove project"
                  onClick={() => removeItem(item.id)}
                  leftIcon={<Trash2 className="h-3.5 w-3.5 text-ink-secondary" />}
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
          ))}
        </div>
      )}
    </div>
  );
}
