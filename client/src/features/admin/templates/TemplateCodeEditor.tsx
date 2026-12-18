import {
  FONT_FAMILIES,
  type FontFamily,
  type TemplateCategory,
  type TemplateDefaultDesign,
  type TemplateTier,
} from '@nexcv/shared';
import { Lock, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useRef, useState, type RefObject } from 'react';
import {
  Badge, Button, Input, Select, Slider, Tabs, Textarea,
  type SelectOption, type TabItem,
} from '../../../components/ui';
import { cn } from '../../../lib/cn';
import {
  CSS_DESIGN_VARIABLES, HTML_MUSTACHE_TOKENS, bumpSemver,
  type SemverPart, type TemplateDraftForm,
} from './sampleCvData';

type EditorTabKey = 'details' | 'html' | 'css';

const CATEGORY_OPTIONS: ReadonlyArray<SelectOption> = [
  { value: 'ats', label: 'ATS' }, { value: 'modern', label: 'Modern' },
  { value: 'tech', label: 'Tech' }, { value: 'executive', label: 'Executive' },
];
const TIER_OPTIONS: ReadonlyArray<SelectOption> = [
  { value: 'free', label: 'Free' }, { value: 'pro', label: 'Pro' },
];
const FONT_OPTIONS: ReadonlyArray<SelectOption> = FONT_FAMILIES.map((family) => ({ value: family, label: family }));
const SEMVER_PARTS: ReadonlyArray<{ part: SemverPart; label: string }> = [
  { part: 'patch', label: '+Patch' }, { part: 'minor', label: '+Minor' }, { part: 'major', label: '+Major' },
];
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

export interface TemplateCodeEditorProps {
  mode: 'create' | 'edit';
  draft: TemplateDraftForm;
  onChange: (updater: (prev: TemplateDraftForm) => TemplateDraftForm) => void;
  isDirty: boolean;
  isSaving: boolean;
  isDeleting: boolean;
  validationError: string | null;
  onSave: () => void;
  onDiscard: () => void;
  onRequestDelete: () => void;
}

function CodeSourcePanel({
  label, referenceHeading, snippets, value, textareaRef, onChange, onInsertSnippet,
}: {
  label: string;
  referenceHeading: string;
  snippets: readonly string[];
  value: string;
  textareaRef: RefObject<HTMLTextAreaElement>;
  onChange: (value: string) => void;
  onInsertSnippet: (snippet: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-lg border border-border bg-canvas/70 px-3 py-2">
        <p className="text-[11px] font-medium text-ink-secondary">{referenceHeading}</p>
        <div className="mt-1.5 flex flex-wrap gap-1">
          {snippets.map((snippet) => (
            <button
              key={snippet}
              type="button"
              onClick={() => onInsertSnippet(snippet)}
              className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary transition-colors hover:border-accent hover:text-accent cursor-pointer"
            >
              {snippet}
            </button>
          ))}
        </div>
      </div>
      <textarea
        ref={textareaRef}
        aria-label={label}
        spellCheck={false}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-[420px] w-full resize-y rounded-lg border border-border bg-canvas/30 p-3 font-mono text-xs leading-relaxed text-ink focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/15"
      />
    </div>
  );
}

export function TemplateCodeEditor({
  mode, draft, onChange, isDirty, isSaving, isDeleting, validationError,
  onSave, onDiscard, onRequestDelete,
}: TemplateCodeEditorProps) {
  const [activeTab, setActiveTab] = useState<EditorTabKey>('details');
  const htmlInputRef = useRef<HTMLTextAreaElement | null>(null);
  const cssInputRef = useRef<HTMLTextAreaElement | null>(null);

  const updateField = <K extends keyof TemplateDraftForm>(key: K, value: TemplateDraftForm[K]) => {
    onChange((prev) => ({ ...prev, [key]: value }));
  };
  const updateDesign = <K extends keyof TemplateDefaultDesign>(key: K, value: TemplateDefaultDesign[K]) => {
    onChange((prev) => ({ ...prev, defaultDesign: { ...prev.defaultDesign, [key]: value } }));
  };

  const insertSnippet = (field: 'html' | 'css', snippet: string) => {
    const element = field === 'html' ? htmlInputRef.current : cssInputRef.current;
    if (!element) return updateField(field, `${draft[field]}${snippet}`);
    const start = element.selectionStart ?? draft[field].length;
    const end = element.selectionEnd ?? start;
    updateField(field, `${draft[field].slice(0, start)}${snippet}${draft[field].slice(end)}`);
    const nextCaret = start + snippet.length;
    window.requestAnimationFrame(() => {
      element.focus();
      element.setSelectionRange(nextCaret, nextCaret);
    });
  };

  const pickerAccent = HEX_COLOR_RE.test(draft.defaultDesign.accentColor)
    ? draft.defaultDesign.accentColor
    : '#2563EB';

  const tabItems: ReadonlyArray<TabItem<EditorTabKey>> = [
    {
      value: 'details',
      label: 'Details & Defaults',
      content: (
        <div className="space-y-4 pb-2">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Template name" value={draft.name} placeholder="Classic Minimal" maxLength={120}
              onChange={(event) => updateField('name', event.target.value)}
            />
            <Input
              label="Slug" value={draft.slug} disabled={mode === 'edit'} placeholder="classic-minimal"
              maxLength={100} className="font-mono text-xs"
              onChange={(event) => updateField('slug', event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
              leftAddon={mode === 'edit' ? <Lock className="h-3.5 w-3.5 text-ink-muted" /> : undefined}
              helperText={mode === 'edit' ? 'Locked after creation to preserve saved CV links.' : 'Lowercase letters, numbers, and hyphens only.'}
            />
          </div>

          <Textarea
            label="Description" rows={2} value={draft.description} maxLength={500} showCount
            placeholder="Concise summary shown in the builder template picker."
            onChange={(event) => updateField('description', event.target.value)}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Category" value={draft.category} options={CATEGORY_OPTIONS}
              onChange={(event) => updateField('category', event.target.value as TemplateCategory)}
            />
            <Select
              label="Tier" value={draft.tier} options={TIER_OPTIONS}
              onChange={(event) => updateField('tier', event.target.value as TemplateTier)}
            />
          </div>

          <Input
            label="Tags" value={draft.tagsInput} placeholder="ats, clean, single-column"
            helperText="Comma-separated discovery tags (up to 15)."
            onChange={(event) => updateField('tagsInput', event.target.value)}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Input
                label="Version" value={draft.version} placeholder="1.0.0" maxLength={32}
                className="font-mono text-xs"
                onChange={(event) => updateField('version', event.target.value)}
              />
              <div className="flex items-center gap-1.5">
                {SEMVER_PARTS.map(({ part, label }) => (
                  <button
                    key={part} type="button"
                    onClick={() => updateField('version', bumpSemver(draft.version, part))}
                    className="rounded border border-border bg-canvas px-2 py-0.5 font-mono text-[11px] font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink cursor-pointer"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-between gap-1.5">
              <span className="text-xs font-medium tracking-[-0.01em] text-ink">Catalog visibility</span>
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-canvas/50 px-3 py-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-ink">{draft.isActive ? 'Active in catalog' : 'Inactive draft'}</p>
                  <p className="text-[11px] text-ink-secondary">{draft.isActive ? 'Visible to builder users.' : 'Hidden from template picker.'}</p>
                </div>
                <button
                  type="button" role="switch" aria-checked={draft.isActive}
                  aria-label="Publish template in catalog"
                  onClick={() => updateField('isActive', !draft.isActive)}
                  className={cn(
                    'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer',
                    draft.isActive ? 'border-accent bg-accent' : 'border-border-strong bg-surface-subtle',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'inline-block h-3.5 w-3.5 rounded-full bg-surface shadow-studio-xs transition-transform',
                      draft.isActive ? 'translate-x-4' : 'translate-x-0.5',
                    )}
                  />
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-4 border-t border-border pt-4">
            <h3 className="text-xs font-semibold text-ink">Default design tokens</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="template-accent-hex" className="text-xs font-medium tracking-[-0.01em] text-ink">
                  Accent color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color" aria-label="Pick accent color" value={pickerAccent}
                    onChange={(event) => updateDesign('accentColor', event.target.value.toUpperCase())}
                    className="h-9 w-10 shrink-0 cursor-pointer rounded-lg border border-border bg-surface p-1"
                  />
                  <Input
                    id="template-accent-hex" value={draft.defaultDesign.accentColor}
                    placeholder="#2563EB" maxLength={7} className="font-mono text-xs" containerClassName="flex-1"
                    onChange={(event) => updateDesign('accentColor', event.target.value)}
                  />
                </div>
              </div>
              <Select
                label="Font family" value={draft.defaultDesign.fontFamily} options={FONT_OPTIONS}
                onChange={(event) => updateDesign('fontFamily', event.target.value as FontFamily)}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Slider
                label="Font scale" min={0.8} max={1.3} step={0.05} value={draft.defaultDesign.fontScale}
                valueLabel={`${Math.round(draft.defaultDesign.fontScale * 100)}%`}
                onChange={(value) => updateDesign('fontScale', value)}
              />
              <Slider
                label="Line height" min={1.1} max={2.0} step={0.05} value={draft.defaultDesign.lineHeight}
                valueLabel={draft.defaultDesign.lineHeight.toFixed(2)}
                onChange={(value) => updateDesign('lineHeight', value)}
              />
              <Slider
                label="Section gap" min={4} max={40} step={2} value={draft.defaultDesign.sectionGap}
                valueLabel={`${draft.defaultDesign.sectionGap}px`}
                onChange={(value) => updateDesign('sectionGap', value)}
              />
            </div>
          </div>
        </div>
      ),
    },
    {
      value: 'html',
      label: 'HTML',
      badge: `${draft.html.split('\n').length}L`,
      content: (
        <CodeSourcePanel
          label="Template HTML source" referenceHeading="Mustache tokens — click to insert"
          snippets={HTML_MUSTACHE_TOKENS} value={draft.html} textareaRef={htmlInputRef}
          onChange={(next) => updateField('html', next)}
          onInsertSnippet={(snippet) => insertSnippet('html', snippet)}
        />
      ),
    },
    {
      value: 'css',
      label: 'CSS',
      badge: `${draft.css.split('\n').length}L`,
      content: (
        <CodeSourcePanel
          label="Template CSS source" referenceHeading="Design CSS variables — click to insert"
          snippets={CSS_DESIGN_VARIABLES} value={draft.css} textareaRef={cssInputRef}
          onChange={(next) => updateField('css', next)}
          onInsertSnippet={(snippet) => insertSnippet('css', snippet)}
        />
      ),
    },
  ];

  return (
    <section aria-label="Template editor" className="flex min-w-0 flex-col bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-sm font-semibold tracking-[-0.015em] text-ink">
              {draft.name.trim() || (mode === 'create' ? 'New template' : 'Untitled template')}
            </h2>
            <Badge variant={draft.isActive ? 'success' : 'neutral'} dot>{draft.isActive ? 'Active' : 'Inactive'}</Badge>
            {isDirty && <Badge variant="warning" dot>Unsaved</Badge>}
          </div>
          <p className="mt-0.5 truncate font-mono text-[11px] text-ink-secondary">
            {draft.slug || 'slug-required'} · v{draft.version || '1.0.0'}
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pt-3 pb-4">
        <Tabs items={tabItems} value={activeTab} onChange={setActiveTab} variant="underline" ariaLabel="Template editor views" panelClassName="mt-4" />
      </div>

      {validationError && (
        <div role="alert" className="border-t border-danger/25 bg-danger-soft/70 px-4 py-2.5 text-xs text-danger">
          {validationError}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-canvas/50 px-4 py-3">
        <div>
          {mode === 'edit' && (
            <Button
              size="sm" variant="ghost" disabled={isSaving || isDeleting}
              leftIcon={<Trash2 className="h-3.5 w-3.5" />} onClick={onRequestDelete}
              className="text-danger hover:bg-danger-soft hover:text-danger"
            >
              Delete template
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" disabled={!isDirty || isSaving || isDeleting} leftIcon={<RotateCcw className="h-3.5 w-3.5" />} onClick={onDiscard}>
            Discard
          </Button>
          <Button size="sm" variant="primary" loading={isSaving} disabled={isDeleting || (mode === 'edit' && !isDirty)} leftIcon={<Save className="h-3.5 w-3.5" />} onClick={onSave}>
            {mode === 'create' ? 'Create template' : 'Save changes'}
          </Button>
        </div>
      </div>
    </section>
  );
}
