import type { TemplateMetadata } from '@nexcv/shared';
import { useQuery } from '@tanstack/react-query';
import { Check, Database, Loader2, Sparkles } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Badge, Button } from '../../../components/ui';
import { cn } from '../../../lib/cn';
import { getTemplateBundleApi, listTemplatesApi } from '../api/templateApi';
import { useCvBuilderStore } from '../store/cvBuilderStore';

export function TemplatePicker() {
  const draft = useCvBuilderStore((state) => state.getActiveDraft());
  const activeTemplateBundle = useCvBuilderStore((state) => state.activeTemplateBundle);
  const setActiveTemplateBundle = useCvBuilderStore((state) => state.setActiveTemplateBundle);
  const setTemplateSlug = useCvBuilderStore((state) => state.setTemplateSlug);
  const [loadingSlug, setLoadingSlug] = useState<string | null>(null);

  const templatesQuery = useQuery<TemplateMetadata[]>({
    queryKey: ['templates'],
    queryFn: () => listTemplatesApi(),
    retry: false,
    staleTime: 60_000,
  });

  const handleSelectTemplate = async (template: TemplateMetadata) => {
    setLoadingSlug(template.slug);
    try {
      const bundle = await getTemplateBundleApi(template.slug);
      setActiveTemplateBundle({
        slug: bundle.slug,
        name: bundle.name,
        html: bundle.html,
        css: bundle.css,
        version: bundle.version,
      });
      setTemplateSlug(bundle.slug);
      toast.success(`Switched template to ${bundle.name}.`);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Unable to load template from MongoDB.';
      toast.error(message);
    } finally {
      setLoadingSlug(null);
    }
  };

  const handleClearTemplate = () => {
    setActiveTemplateBundle(null);
    setTemplateSlug(null);
  };

  const templates = templatesQuery.data ?? [];

  return (
    <section className="rounded-lg border border-border bg-canvas/70 p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-ink">
          <Database className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
          <span>Dynamic template</span>
        </div>
        <div className="flex items-center gap-1.5">
          {activeTemplateBundle && (
            <Button size="sm" variant="ghost" onClick={handleClearTemplate}>
              Wireframe
            </Button>
          )}
          <Badge variant={activeTemplateBundle ? 'success' : 'neutral'} mono>
            {activeTemplateBundle ? `v${activeTemplateBundle.version}` : 'MongoDB'}
          </Badge>
        </div>
      </div>

      {templatesQuery.isLoading ? (
        <div className="flex items-center gap-2 py-2 text-xs text-ink-secondary">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          <span>Loading published templates from MongoDB...</span>
        </div>
      ) : templatesQuery.isError ? (
        <p className="text-xs leading-relaxed text-ink-secondary">
          Connect MongoDB to load dynamic templates. While offline, your live preview uses the
          neutral Studio wireframe sheet.
        </p>
      ) : templates.length === 0 ? (
        <p className="text-xs leading-relaxed text-ink-secondary">
          No published templates in MongoDB yet. Templates are loaded dynamically from the database
          (never hardcoded) and will appear here as soon as they are seeded or published via the
          Admin API.
        </p>
      ) : (
        <div className="grid gap-2">
          {templates.map((tpl) => {
            const selected = draft.templateSlug === tpl.slug;
            const busy = loadingSlug === tpl.slug;
            return (
              <button
                key={tpl.slug}
                type="button"
                disabled={busy}
                onClick={() => void handleSelectTemplate(tpl)}
                className={cn(
                  'flex w-full items-start justify-between gap-3 rounded-md border p-2.5 text-left transition-colors',
                  selected
                    ? 'border-accent bg-surface ring-1 ring-accent/25'
                    : 'border-border bg-surface hover:border-border-strong',
                )}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-semibold text-ink">{tpl.name}</span>
                    {tpl.tier === 'pro' && (
                      <Sparkles className="h-3 w-3 shrink-0 text-accent" aria-hidden="true" />
                    )}
                  </div>
                  {tpl.description && (
                    <p className="line-clamp-2 text-[11px] text-ink-secondary">{tpl.description}</p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Badge variant="neutral" mono>
                    {tpl.category}
                  </Badge>
                  {busy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
                  ) : selected ? (
                    <Check className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
