import { FONT_FAMILIES, type FontFamily } from '@nexcv/shared';
import { Palette, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge, Button, Input, Select, Slider, type SelectOption } from '../../../components/ui';
import { cn } from '../../../lib/cn';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import { SectionOrderList } from './SectionOrderList';

const ACCENT_SWATCHES = [
  { label: 'Studio Violet', hex: '#7C2AE8' },
  { label: 'Deep Ink', hex: '#0F1429' },
  { label: 'Cobalt', hex: '#2563EB' },
  { label: 'Teal', hex: '#0F766E' },
  { label: 'Amber', hex: '#B45309' },
  { label: 'Crimson', hex: '#9F1239' },
] as const;

const FONT_OPTIONS: ReadonlyArray<SelectOption> = FONT_FAMILIES.map((font) => ({
  value: font,
  label: font,
}));

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

export function DesignPanel() {
  const draft = useCvBuilderStore((state) => state.getActiveDraft());
  const updateDesign = useCvBuilderStore((state) => state.updateDesign);
  const activeTemplateBundle = useCvBuilderStore((state) => state.activeTemplateBundle);
  const setActiveTab = useCvBuilderStore((state) => state.setActiveTab);
  const [hexInput, setHexInput] = useState(draft.design.accentColor);
  const activeTemplateName = activeTemplateBundle?.name ?? draft.templateSlug ?? 'Standard layout';

  useEffect(() => {
    setHexInput(draft.design.accentColor);
  }, [draft.design.accentColor]);

  const handleHexChange = (value: string) => {
    setHexInput(value);
    if (HEX_COLOR_RE.test(value)) {
      updateDesign({ accentColor: value.toUpperCase() });
    }
  };

  const handleSwatchClick = (hex: string) => {
    setHexInput(hex);
    updateDesign({ accentColor: hex });
  };

  const handleResetTypography = () => {
    setHexInput('#7C2AE8');
    updateDesign({
      accentColor: '#7C2AE8',
      fontFamily: 'Inter',
      fontScale: 1,
      lineHeight: 1.45,
      sectionGap: 16,
    });
  };

  return (
    <div className="space-y-5">
      <header className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <Palette className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
              Design &amp; layout
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Fine-tune accent color, typography, spacing, and section order in real time.
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
          onClick={handleResetTypography}
          className="shrink-0 rounded-xl"
        >
          Reset
        </Button>
      </header>

      <section
        aria-label="Active template"
        className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4 shadow-studio-xs"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="h-9 w-9 shrink-0 rounded-xl border border-ink/10 shadow-inner"
            style={{ backgroundColor: draft.design.accentColor }}
          />
          <div className="min-w-0">
            <span className="block text-[11px] font-medium leading-tight text-ink-muted">
              Active template
            </span>
            <div className="mt-0.5 flex items-center gap-2">
              <span className="font-display truncate text-sm font-bold text-ink">
                {activeTemplateName}
              </span>
              {activeTemplateBundle && (
                <Badge variant="neutral" mono className="shrink-0 tabular-nums">
                  v{activeTemplateBundle.version}
                </Badge>
              )}
            </div>
          </div>
        </div>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setActiveTab('templates')}
          className="shrink-0 rounded-xl"
        >
          Change template
        </Button>
      </section>

      <section className="space-y-5 rounded-2xl border border-border bg-surface p-5 shadow-studio-xs">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-ink">Accent color</span>
            <span className="font-mono text-xs tabular-nums text-ink-muted">
              {draft.design.accentColor}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {ACCENT_SWATCHES.map((swatch) => {
              const active = draft.design.accentColor.toUpperCase() === swatch.hex.toUpperCase();
              return (
                <button
                  key={swatch.hex}
                  type="button"
                  title={swatch.label}
                  aria-label={`Set accent color to ${swatch.label}`}
                  aria-pressed={active}
                  onClick={() => handleSwatchClick(swatch.hex)}
                  className={cn(
                    'h-8 w-8 cursor-pointer rounded-full border-2 transition-transform',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                    active
                      ? 'scale-110 border-surface ring-2 ring-accent'
                      : 'border-transparent ring-1 ring-ink/10 hover:scale-105',
                  )}
                  style={{ backgroundColor: swatch.hex }}
                />
              );
            })}
            <Input
              aria-label="Custom accent hex color"
              value={hexInput}
              onChange={(e) => handleHexChange(e.target.value)}
              placeholder="#7C2AE8"
              maxLength={7}
              className="!h-8 !rounded-xl !bg-canvas font-mono text-xs focus:!bg-surface"
              containerClassName="ml-auto w-24"
            />
          </div>
        </div>

        <div className="border-t border-border pt-4">
          <Select
            label="Typeface"
            options={FONT_OPTIONS}
            value={draft.design.fontFamily}
            onChange={(e) => updateDesign({ fontFamily: e.target.value as FontFamily })}
            className="!rounded-xl !bg-canvas text-xs font-medium focus:!bg-surface"
          />
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-studio-xs">
        <h3 className="text-xs font-semibold text-ink">Typography &amp; rhythm</h3>
        <Slider
          label="Font scale"
          min={0.85}
          max={1.2}
          step={0.05}
          value={draft.design.fontScale}
          valueLabel={`${Math.round(draft.design.fontScale * 100)}%`}
          onChange={(fontScale) => updateDesign({ fontScale })}
        />
        <Slider
          label="Line height"
          min={1.15}
          max={1.9}
          step={0.05}
          value={draft.design.lineHeight}
          valueLabel={draft.design.lineHeight.toFixed(2)}
          onChange={(lineHeight) => updateDesign({ lineHeight })}
        />
        <Slider
          label="Section spacing"
          min={8}
          max={32}
          step={2}
          value={draft.design.sectionGap}
          valueLabel={`${draft.design.sectionGap}px`}
          onChange={(sectionGap) => updateDesign({ sectionGap })}
        />
      </section>

      <section className="rounded-2xl border border-border bg-surface p-5 shadow-studio-xs">
        <SectionOrderList />
      </section>
    </div>
  );
}
