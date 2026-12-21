import { FONT_FAMILIES, type FontFamily } from '@nexcv/shared';
import { Palette, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge, Button, Input, Select, Slider, type SelectOption } from '../../../components/ui';
import { cn } from '../../../lib/cn';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import { SectionOrderList } from './SectionOrderList';

const ACCENT_SWATCHES = [
  { label: 'Graphite', hex: '#18181B' },
  { label: 'Cobalt', hex: '#2563EB' },
  { label: 'Teal', hex: '#0F766E' },
  { label: 'Indigo', hex: '#4338CA' },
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
  const activeTemplateName = activeTemplateBundle?.name ?? draft.templateSlug ?? 'Studio wireframe';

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
    setHexInput('#2563EB');
    updateDesign({
      accentColor: '#2563EB',
      fontFamily: 'Inter',
      fontScale: 1,
      lineHeight: 1.45,
      sectionGap: 16,
    });
  };

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-ink">
            <Palette className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
            <h2 className="text-base font-semibold tracking-[-0.01em]">Design & layout</h2>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Tune accent color, typography, spacing, and section order in real time.
          </p>
        </div>
        <Button
          size="sm"
          variant="ghost"
          leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
          onClick={handleResetTypography}
        >
          Reset
        </Button>
      </header>

      <section
        aria-label="Active template"
        className="flex items-center justify-between gap-3 rounded-lg border border-border bg-canvas/70 px-3 py-2"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-ink/10"
            style={{ backgroundColor: draft.design.accentColor }}
          />
          <div className="min-w-0">
            <span className="block text-[11px] leading-tight text-ink-secondary">
              Active template
            </span>
            <div className="flex items-center gap-1.5">
              <span className="truncate text-xs font-semibold text-ink">{activeTemplateName}</span>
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
          className="shrink-0"
        >
          Change template
        </Button>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-ink">Accent color</span>
          <span className="font-mono text-[11px] text-ink-secondary">{draft.design.accentColor}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {ACCENT_SWATCHES.map((swatch) => {
            const active = draft.design.accentColor.toUpperCase() === swatch.hex.toUpperCase();
            return (
              <button
                key={swatch.hex}
                type="button"
                title={swatch.label}
                aria-label={`Set accent color to ${swatch.label}`}
                onClick={() => handleSwatchClick(swatch.hex)}
                className={cn(
                  'h-7 w-7 rounded-full border transition-transform',
                  active ? 'scale-110 ring-2 ring-accent ring-offset-2 border-surface' : 'border-border',
                )}
                style={{ backgroundColor: swatch.hex }}
              />
            );
          })}
          <Input
            aria-label="Custom accent hex color"
            value={hexInput}
            onChange={(e) => handleHexChange(e.target.value)}
            placeholder="#2563EB"
            maxLength={7}
            className="h-7 w-24 font-mono text-xs"
            containerClassName="ml-auto"
          />
        </div>
      </section>

      <Select
        label="Typeface"
        options={FONT_OPTIONS}
        value={draft.design.fontFamily}
        onChange={(e) => updateDesign({ fontFamily: e.target.value as FontFamily })}
      />

      <div className="space-y-4 border-t border-border pt-4">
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
      </div>

      <div className="border-t border-border pt-5">
        <SectionOrderList />
      </div>
    </div>
  );
}
