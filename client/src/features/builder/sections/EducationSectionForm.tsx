import type { EducationItem } from '@nexcv/shared';
import { GraduationCap, Plus, Trash2 } from 'lucide-react';
import { Button, EmptyState, Input } from '../../../components/ui';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import { createItemId } from '../store/types';

function createEmptyEducation(): EducationItem {
  return {
    id: createItemId(),
    institution: '',
    degree: '',
    fieldOfStudy: '',
    location: '',
    startDate: '',
    endDate: '',
    gpa: '',
    highlights: [],
  };
}

export function EducationSectionForm() {
  const items = useCvBuilderStore((state) => state.getActiveDraft().content.education);
  const setEducation = useCvBuilderStore((state) => state.setEducation);

  const addItem = () => setEducation([...items, createEmptyEducation()]);

  const updateItem = (id: string, patch: Partial<EducationItem>) => {
    setEducation(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeItem = (id: string) => {
    setEducation(items.filter((item) => item.id !== id));
  };

  return (
    <div className="space-y-5">
      <header className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-ink">
            <GraduationCap className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
            <h2 className="text-base font-semibold tracking-[-0.01em]">Education</h2>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Degrees, universities, and relevant academic distinctions.
          </p>
        </div>
        <Button size="sm" variant="secondary" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={addItem}>
          Add education
        </Button>
      </header>

      {items.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="h-5 w-5" />}
          title="No education entries yet"
          description="Include your university degree, diploma, or relevant coursework."
          action={
            <Button size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={addItem}>
              Add education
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
                  {item.institution || `Education ${idx + 1}`}
                </p>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Remove education"
                  onClick={() => removeItem(item.id)}
                  leftIcon={<Trash2 className="h-3.5 w-3.5 text-ink-secondary" />}
                >
                  Remove
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Institution"
                  placeholder="University of Moratuwa"
                  value={item.institution}
                  maxLength={160}
                  onChange={(e) => updateItem(item.id, { institution: e.target.value })}
                />
                <Input
                  label="Degree"
                  placeholder="BSc (Hons)"
                  value={item.degree}
                  maxLength={160}
                  onChange={(e) => updateItem(item.id, { degree: e.target.value })}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Field of study"
                  placeholder="Computer Science & Engineering"
                  value={item.fieldOfStudy}
                  maxLength={160}
                  onChange={(e) => updateItem(item.id, { fieldOfStudy: e.target.value })}
                />
                <Input
                  label="Location"
                  placeholder="Moratuwa, Sri Lanka"
                  value={item.location}
                  maxLength={120}
                  onChange={(e) => updateItem(item.id, { location: e.target.value })}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <Input
                  label="Start year"
                  placeholder="2020"
                  value={item.startDate}
                  maxLength={40}
                  onChange={(e) => updateItem(item.id, { startDate: e.target.value })}
                />
                <Input
                  label="Graduation year"
                  placeholder="2024"
                  value={item.endDate}
                  maxLength={40}
                  onChange={(e) => updateItem(item.id, { endDate: e.target.value })}
                />
                <Input
                  label="GPA (optional)"
                  placeholder="3.82 / 4.0"
                  value={item.gpa}
                  maxLength={32}
                  onChange={(e) => updateItem(item.id, { gpa: e.target.value })}
                />
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
