import {
  FONT_FAMILIES,
  type FontFamily,
  type TemplateCategory,
  type TemplateDefaultDesign,
  type TemplateTier,
} from '@nexcv/shared';
import { Lock } from 'lucide-react';
import { useRef, useState, type RefObject } from 'react';
import { Input, Select, Slider, Tabs, Textarea, type SelectOption, type TabItem } from '../../../components/ui';
import { cn } from '../../../lib/cn';
import {
  CSS_DESIGN_VARIABLES,
  HTML_MUSTACHE_TOKENS,
  bumpSemver,
  type SemverPart,
  type TemplateDraftForm,
} from './sampleCvData';

type EditorTabKey = 'details' | 'html' | 'css';

const CATEGORY_OPTIONS: ReadonlyArray<SelectOption> = [
  { value: 'ats', label: 'ATS' },
  { value: 'modern', label: 'Modern' },
  { value: 'tech', label: 'Tech' },
  { value: 'executive', label: 'Executive' },
];
const TIER_OPTIONS: ReadonlyArray<SelectOption> = [
  { value: 'free', label: 'Free' },
  { value: 'pro', label: 'Pro' },
];
const FONT_OPTIONS: ReadonlyArray<SelectOption> = FONT_FAMILIES.map((family) => ({ value: family, label: family }));
const SEMVER_PARTS: ReadonlyArray<{ part: SemverPart; label: string }> = [
  { part: 'patch', label: '+Patch' },
  { part: 'minor', label: '+Minor' },
  { part: 'major', label: '+Major' },
];
const ACCENT_PRESETS = ['#7C2AE8', '#2563EB', '#0F1429', '#0D9488', '#B45309'] as const;
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

export interface TemplateCodeEditorProps {
  mode: 'create' | 'edit';
  draft: TemplateDraftForm;
  onChange: (updater: (prev: TemplateDraftForm) => TemplateDraftForm) => void;
  validationError: string | null;
}

function CodeSourcePanel({
  label, fileName, fileHint, referenceHeading, snippets, value, textareaRef, onChange, onInsertSnippet,
}: {
  label: string;
  fileName: string;
  fileHint: string;
  referenceHeading: string;
  snippets: readonly string[];
  value: string;
  textareaRef: RefObject<HTMLTextAreaElement>;
  onChange: (value: string) => void;
  onInsertSnippet: (snippet: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-lg border border-border bg-canvas/70 px-3 py-2.5">
        <p className="text-[11px] font-medium text-ink-secondary">{referenceHeading}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {snippets.map((snippet) => (
            <button
              key={snippet}
              type="button"
              onClick={() => onInsertSnippet(snippet)}
              className="cursor-pointer rounded border border-border bg-surface px-2 py-0.5 font-mono text-[11px] text-ink-secondary transition-colors hover:border-accent hover:text-accent"
            >
              {snippet}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-[#1E274A] bg-primary">
        <div className="flex items-center justify-between border-b border-white/10 bg-[#171E3A] px-3.5 py-2 font-mono text-[11px] text-[#94A3B8]">
          <span>{fileName}</span>
          <span>{fileHint}</span>
        </div>
        <textarea
          ref={textareaRef}
          aria-label={label}
          spellCheck={false}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="block min-h-[440px] w-full resize-y border-0 bg-primary px-4 py-3.5 font-mono text-[12.5px] leading-relaxed text-[#E2E8F0] placeholder:text-[#64748B]"
        />
      </div>
    </div>
  );
}

export function TemplateCodeEditor({ mode, draft, onChange, validationError }: TemplateCodeEditorProps) {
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

  const normalizedAccent = draft.defaultDesign.accentColor.trim().toUpperCase();
  const pickerAccent = HEX_COLOR_RE.test(normalizedAccent) ? normalizedAccent : '#7C2AE8';

  const tabItems: ReadonlyArray<TabItem<EditorTabKey>> = [
    {
      value: 'details',
      label: 'Details & Tokens',
      content: (
        <div className="space-y-4 pb-2">
          <h3 className="text-[13px] font-semibold text-ink">Template metadata</h3>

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
                label="Version" value={draft.version} placeholder="1.0.0" maxLength={32} className="font-mono text-xs"
                onChange={(event) => updateField('version', event.target.value)}
              />
              <div className="flex items-center gap-1.5">
                {SEMVER_PARTS.map(({ part, label }) => (
                  <button
                    key={part} type="button" onClick={() => updateField('version', bumpSemver(draft.version, part))}
                    className="cursor-pointer rounded border border-border bg-canvas px-2 py-0.5 font-mono text-[11px] font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-between gap-1.5">
              <span className="text-xs font-medium tracking-[-0.01em] text-ink">Catalog visibility</span>
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-canvas/60 px-3 py-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink">{draft.isActive ? 'Active in catalog' : 'Inactive draft'}</p>
                  <p className="text-[11px] text-ink-secondary">{draft.isActive ? 'Visible to builder users.' : 'Hidden from template picker.'}</p>
                </div>
                <button
                  type="button" role="switch" aria-checked={draft.isActive} aria-label="Publish template in catalog"
                  onClick={() => updateField('isActive', !draft.isActive)}
                  className={cn(
                    'relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors',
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

          <div className="space-y-4 border-t border-border pt-5">
            <h3 className="text-[13px] font-semibold text-ink">Default design tokens</h3>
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
                    id="template-accent-hex" value={draft.defaultDesign.accentColor} placeholder="#7C2AE8"
                    maxLength={7} className="font-mono text-xs" containerClassName="flex-1"
                    onChange={(event) => updateDesign('accentColor', event.target.value)}
                  />
                </div>
                <div role="group" aria-label="Quick accent presets" className="mt-0.5 flex items-center gap-2">
                  {ACCENT_PRESETS.map((hex) => {
                    const isSelected = normalizedAccent === hex;
                    return (
                      <button
                        key={hex} type="button" aria-label={`Set accent color ${hex}`} aria-pressed={isSelected}
                        title={hex} onClick={() => updateDesign('accentColor', hex)} style={{ backgroundColor: hex }}
                        className={cn(
                          'h-[18px] w-[18px] cursor-pointer rounded-full border-2 border-surface shadow-[0_0_0_1px_rgba(15,20,41,0.18)] transition-transform hover:scale-110',
                          isSelected && 'ring-2 ring-accent ring-offset-1',
                        )}
                      />
                    );
                  })}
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
          label="Template HTML source" fileName="template.html" fileHint="Mustache markup"
          referenceHeading="Mustache tokens — click to insert at cursor"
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
          label="Template CSS source" fileName="template.css" fileHint="Scoped A4 styles"
          referenceHeading="Design CSS variables — click to insert at cursor"
          snippets={CSS_DESIGN_VARIABLES} value={draft.css} textareaRef={cssInputRef}
          onChange={(next) => updateField('css', next)}
          onInsertSnippet={(snippet) => insertSnippet('css', snippet)}
        />
      ),
    },
  ];

  return (
    <section aria-label="Template editor" className="flex min-w-0 flex-col bg-surface">
      {validationError && (
        <div role="alert" className="border-b border-danger/25 bg-danger-soft/80 px-5 py-2.5 text-xs font-medium text-danger">
          {validationError}
        </div>
      )}
      <div className="flex-1 overflow-y-auto px-5 pt-3.5 pb-6">
        <Tabs items={tabItems} value={activeTab} onChange={setActiveTab} variant="underline" ariaLabel="Template editor views" panelClassName="mt-5" />
      </div>
    </section>
  );
}
