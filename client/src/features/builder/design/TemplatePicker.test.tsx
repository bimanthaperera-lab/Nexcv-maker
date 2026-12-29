// @vitest-environment jsdom
import type { TemplateBundle, TemplateMetadata } from '@nexcv/shared';
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SAMPLE_PREVIEW_CV } from '../../../lib/samplePreviewCv';
import { useDeleteAdminTemplate, useUpdateAdminTemplate } from '../../admin/api/adminTemplatesApi';
import {
  TEMPLATE_BUNDLE_STALE_TIME_MS,
  templateBundleQueryKey,
  useTemplateBundlePreview,
} from '../api/templateApi';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import { createNewDraft } from '../store/types';
import { TemplatePicker } from './TemplatePicker';

const TEMPLATE_BUNDLES: readonly TemplateBundle[] = [
  {
    id: 'tpl-1', slug: 'classic-minimal', name: 'Classic Minimal',
    description: 'Clean single-column ATS template.', category: 'ats', tier: 'free', version: '1.0.0',
    previewImageUrl: null, tags: ['ats'], isActive: true,
    defaultDesign: { accentColor: '#1D4ED8', fontFamily: 'Inter', fontScale: 1, lineHeight: 1.45, sectionGap: 16 },
    createdAt: '2026-04-01T00:00:00.000Z', updatedAt: '2026-04-01T00:00:00.000Z',
    html: '<article class="cv"><h1>{{personal.fullName}}</h1><p>{{summary}}</p></article>',
    css: '.cv { color: var(--accent); }',
  },
  {
    id: 'tpl-2', slug: 'modern-two-column', name: 'Modern Two-Column',
    description: 'Two-column editorial layout.', category: 'modern', tier: 'free', version: '1.1.0',
    previewImageUrl: null, tags: ['modern'], isActive: true,
    defaultDesign: { accentColor: '#0F766E', fontFamily: 'Plus Jakarta Sans', fontScale: 1.05, lineHeight: 1.5, sectionGap: 18 },
    createdAt: '2026-04-01T00:00:00.000Z', updatedAt: '2026-04-01T00:00:00.000Z',
    html: '<article class="modern"><h1>{{personal.fullName}}</h1></article>',
    css: '.modern { display: grid; }',
  },
  {
    id: 'tpl-3', slug: 'technical-clean', name: 'Technical Clean',
    description: 'Structured engineering resume.', category: 'tech', tier: 'free', version: '1.0.0',
    previewImageUrl: 'https://cdn.nexcv.dev/previews/technical-clean.png', tags: ['tech'], isActive: true,
    defaultDesign: { accentColor: '#334155', fontFamily: 'IBM Plex Sans', fontScale: 0.95, lineHeight: 1.4, sectionGap: 14 },
    createdAt: '2026-04-01T00:00:00.000Z', updatedAt: '2026-04-01T00:00:00.000Z',
    html: '<article class="tech"><h1>{{personal.fullName}}</h1></article>',
    css: '.tech { font-family: sans-serif; }',
  },
  {
    id: 'tpl-4', slug: 'executive-serif', name: 'Executive Serif',
    description: 'Editorial leadership layout.', category: 'executive', tier: 'pro', version: '2.0.0',
    previewImageUrl: null, tags: ['executive'], isActive: true,
    defaultDesign: { accentColor: '#7C2D12', fontFamily: 'Merriweather', fontScale: 1.1, lineHeight: 1.6, sectionGap: 22 },
    createdAt: '2026-04-01T00:00:00.000Z', updatedAt: '2026-04-01T00:00:00.000Z',
    html: '<article class="exec"><h1>{{personal.fullName}}</h1></article>',
    css: '.exec { letter-spacing: 0.01em; }',
  },
];

function toMetadata(bundle: TemplateBundle): TemplateMetadata {
  const { html: _html, css: _css, ...meta } = bundle;
  return meta;
}

const TEMPLATE_LIST: TemplateMetadata[] = TEMPLATE_BUNDLES.map(toMetadata);

function createJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function parseUrl(input: RequestInfo | URL): URL {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  return new URL(raw, 'http://localhost');
}

function mockCatalogFetch(bundles: readonly TemplateBundle[] = TEMPLATE_BUNDLES) {
  const list = bundles.map(toMetadata);
  const bySlug = new Map(bundles.map((b) => [b.slug, b]));

  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = parseUrl(input);
    if (url.pathname === '/api/v1/templates') {
      return createJsonResponse({ success: true, data: list });
    }
    const match = /^\/api\/v1\/templates\/([^/]+)$/.exec(url.pathname);
    if (match) {
      const bundle = bySlug.get(decodeURIComponent(match[1]!));
      if (bundle) return createJsonResponse({ success: true, data: bundle });
      return createJsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    }
    return createJsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Unexpected' } }, 404);
  });
}

function renderTemplatePicker() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <TemplatePicker />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  const freshDraft = createNewDraft('Test Resume');
  useCvBuilderStore.setState({
    drafts: [freshDraft],
    activeDraftId: freshDraft.id,
    activeTemplateBundle: null,
    syncStatus: 'local',
    lastSavedAt: null,
    editRevision: 0,
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('TemplatePicker — Scaled A4 Specimen Cards & Badges (TC-TPL-006)', () => {
  it('renders sandboxed A4 previews, image previews, badges, design hints, and active highlight', async () => {
    const user = userEvent.setup();
    mockCatalogFetch();

    renderTemplatePicker();

    const classicBtn = await screen.findByRole('button', { name: /Classic Minimal/i });
    const execBtn = screen.getByRole('button', { name: /Executive Serif/i });
    const techBtn = screen.getByRole('button', { name: /Technical Clean/i });

    expect(classicBtn.textContent).toContain('ATS');
    expect(classicBtn.textContent).not.toContain('Inter');
    expect(execBtn.textContent).toContain('Executive');
    expect(execBtn.textContent).toContain('Pro');
    expect(execBtn.textContent).not.toContain('Merriweather');

    await waitFor(() => {
      const classicIframe = classicBtn.querySelector('iframe');
      expect(classicIframe).not.toBeNull();
      expect(classicIframe?.getAttribute('sandbox')).toBe('');
      expect(classicIframe?.getAttribute('srcdoc')).toContain(SAMPLE_PREVIEW_CV.content.personal.fullName);
    });

    const techImg = techBtn.querySelector('img');
    expect(techImg?.getAttribute('src')).toBe('https://cdn.nexcv.dev/previews/technical-clean.png');

    expect(execBtn.getAttribute('aria-pressed')).toBe('false');
    await user.click(execBtn);

    await waitFor(() => {
      expect(execBtn.getAttribute('aria-pressed')).toBe('true');
      expect(execBtn.className).toContain('border-accent');
      expect(classicBtn.getAttribute('aria-pressed')).toBe('false');
    });
  });
});

describe('TemplatePicker — Category Filter Tabs & Empty Category (TC-TPL-007)', () => {
  it('filters across All/ATS/Modern/Tech/Executive tabs, supports keyboard nav, and resets empty categories', async () => {
    const user = userEvent.setup();
    mockCatalogFetch();

    renderTemplatePicker();
    await screen.findByRole('button', { name: /Classic Minimal/i });

    const tablist = screen.getByRole('tablist', { name: 'Filter templates by category' });
    const atsTab = within(tablist).getByRole('tab', { name: /ATS/i });
    const modernTab = within(tablist).getByRole('tab', { name: /Modern/i });
    const techTab = within(tablist).getByRole('tab', { name: /Tech/i });
    const execTab = within(tablist).getByRole('tab', { name: /Executive/i });
    const allTab = within(tablist).getByRole('tab', { name: /All/i });

    await user.click(atsTab);
    expect(atsTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.queryByRole('button', { name: /Classic Minimal/i })).not.toBeNull();
    expect(screen.queryByRole('button', { name: /Modern Two-Column/i })).toBeNull();

    await user.click(modernTab);
    expect(screen.queryByRole('button', { name: /Modern Two-Column/i })).not.toBeNull();
    expect(screen.queryByRole('button', { name: /Classic Minimal/i })).toBeNull();

    await user.click(techTab);
    expect(screen.queryByRole('button', { name: /Technical Clean/i })).not.toBeNull();

    await user.click(execTab);
    expect(screen.queryByRole('button', { name: /Executive Serif/i })).not.toBeNull();

    await user.keyboard('{Home}');
    expect(allTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.queryByRole('button', { name: /Classic Minimal/i })).not.toBeNull();
    expect(screen.queryByRole('button', { name: /Executive Serif/i })).not.toBeNull();

    cleanup();
    vi.restoreAllMocks();
    mockCatalogFetch(TEMPLATE_BUNDLES.filter((tpl) => tpl.category !== 'executive'));

    renderTemplatePicker();
    await screen.findByRole('button', { name: /Classic Minimal/i });

    await user.click(screen.getByRole('tab', { name: /Executive/i }));
    expect(screen.getByText('No templates in Executive yet.')).not.toBeNull();

    await user.click(screen.getByRole('button', { name: 'Show all' }));
    expect(screen.getByRole('tab', { name: /All/i }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('button', { name: /Classic Minimal/i })).not.toBeNull();
  });
});

describe('TemplatePicker — defaultDesign Isolation (TC-TPL-008 & TC-TPL-009)', () => {
  it('applies defaultDesign on a brand-new unmodified CV while preserving content, order, and hiddenSections (TC-TPL-008)', async () => {
    const user = userEvent.setup();
    mockCatalogFetch();

    const store = useCvBuilderStore.getState();
    store.updatePersonal({ fullName: 'Ada Lovelace', headline: 'Principal Architect' });
    store.updateSummary('Analytical engine pioneer.');
    store.reorderSections(3, 1);
    store.toggleSectionVisibility('references');
    const expectedOrder = [...useCvBuilderStore.getState().getActiveDraft().design.sectionOrder];
    const expectedHidden = [...useCvBuilderStore.getState().getActiveDraft().design.hiddenSections];

    renderTemplatePicker();
    await user.click(await screen.findByRole('button', { name: /Classic Minimal/i }));
    await waitFor(() => {
      expect(useCvBuilderStore.getState().getActiveDraft().templateSlug).toBe('classic-minimal');
    });

    await user.click(screen.getByRole('button', { name: /Executive Serif/i }));
    await waitFor(() => {
      const draft = useCvBuilderStore.getState().getActiveDraft();
      expect(draft.templateSlug).toBe('executive-serif');
      expect(draft.hasCustomDesign).toBe(false);
      expect(draft.design.accentColor).toBe('#7C2D12');
      expect(draft.design.fontFamily).toBe('Merriweather');
      expect(draft.design.fontScale).toBe(1.1);
      expect(draft.design.lineHeight).toBe(1.6);
      expect(draft.design.sectionGap).toBe(22);
      expect(draft.design.sectionOrder).toEqual(expectedOrder);
      expect(draft.design.hiddenSections).toEqual(expectedHidden);
      expect(draft.content.personal.fullName).toBe('Ada Lovelace');
      expect(draft.content.summary).toBe('Analytical engine pioneer.');
    });
    expect(screen.queryByText(/Custom design preserved/i)).toBeNull();
  });

  it('preserves customized draft design and displays notice when switching templates (TC-TPL-009)', async () => {
    const user = userEvent.setup();
    mockCatalogFetch();

    const store = useCvBuilderStore.getState();
    store.updatePersonal({ fullName: 'Grace Hopper' });
    store.updateDesign({ accentColor: '#DC2626', fontFamily: 'Lato' });

    renderTemplatePicker();
    await screen.findByRole('button', { name: /Executive Serif/i });

    expect(screen.getByText(/Custom design preserved/i)).not.toBeNull();

    await user.click(screen.getByRole('button', { name: /Executive Serif/i }));
    await waitFor(() => {
      const draft = useCvBuilderStore.getState().getActiveDraft();
      expect(draft.templateSlug).toBe('executive-serif');
      expect(draft.design.accentColor).toBe('#DC2626');
      expect(draft.design.fontFamily).toBe('Lato');
      expect(draft.content.personal.fullName).toBe('Grace Hopper');
      expect(useCvBuilderStore.getState().activeTemplateBundle?.slug).toBe('executive-serif');
    });
  });
});

describe('TemplatePicker — Skeleton, Empty Catalog & Error Retry (TC-TPL-010 & TC-TPL-011)', () => {
  it('renders loading skeleton while pending and empty-catalog state for [] (TC-TPL-010)', async () => {
    let releaseCatalog!: (response: Response) => void;
    const pendingCatalog = new Promise<Response>((resolve) => {
      releaseCatalog = resolve;
    });

    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(pendingCatalog);

    try {
      renderTemplatePicker();
      expect(screen.getByRole('status', { name: 'Loading templates' })).not.toBeNull();
      expect(screen.queryByRole('alert')).toBeNull();
    } finally {
      releaseCatalog(createJsonResponse({ success: true, data: [] }));
      await pendingCatalog;
    }

    await waitFor(() => {
      expect(screen.getByText('No published templates available')).not.toBeNull();
    });
  });

  it('shows error alert on 500 failure and loads catalog when Retry is clicked (TC-TPL-011)', async () => {
    const user = userEvent.setup();
    let listCalls = 0;
    const bySlug = new Map(TEMPLATE_BUNDLES.map((b) => [b.slug, b]));

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = parseUrl(input);
      if (url.pathname === '/api/v1/templates') {
        listCalls += 1;
        if (listCalls === 1) {
          return createJsonResponse(
            { success: false, error: { code: 'INTERNAL_ERROR', message: 'Database unavailable' } },
            500,
          );
        }
        return createJsonResponse({ success: true, data: TEMPLATE_LIST });
      }
      const match = /^\/api\/v1\/templates\/([^/]+)$/.exec(url.pathname);
      if (match) {
        const bundle = bySlug.get(decodeURIComponent(match[1]!));
        if (bundle) return createJsonResponse({ success: true, data: bundle });
      }
      return createJsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Unexpected' } }, 404);
    });

    renderTemplatePicker();

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Unable to load templates');

    await user.click(within(alert).getByRole('button', { name: /retry/i }));

    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.getByRole('button', { name: /Classic Minimal/i })).not.toBeNull();
    });
    expect(listCalls).toBe(2);
  });
});

describe('Admin template mutations — cache invalidation & active bundle sync (TC-FIX-005)', () => {
  function setupActiveBundleState(bundle: TemplateBundle) {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    });
    queryClient.setQueryData(templateBundleQueryKey(bundle.slug), bundle);
    useCvBuilderStore.getState().setActiveTemplateBundle({
      slug: bundle.slug,
      name: bundle.name,
      html: bundle.html,
      css: bundle.css,
      version: bundle.version,
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    return { queryClient, wrapper };
  }

  it('invalidates ["template-bundle"] queries and updates Zustand activeTemplateBundle from v1.0.0 to v1.1.0', async () => {
    const classicV1 = TEMPLATE_BUNDLES[0]!;
    const classicV1_1: TemplateBundle = {
      ...classicV1,
      version: '1.1.0',
      html: '<article class="cv v2"><h1>{{personal.fullName}}</h1></article>',
      css: '.cv.v2 { color: var(--accent); border-top: 2px solid var(--accent); }',
    };
    const { queryClient, wrapper } = setupActiveBundleState(classicV1);
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = parseUrl(input);
      if (url.pathname === `/api/v1/admin/templates/${classicV1.slug}` && init?.method === 'PATCH') {
        return createJsonResponse({ success: true, data: classicV1_1 });
      }
      return createJsonResponse({ success: true, data: [] });
    });

    const { result } = renderHook(() => useUpdateAdminTemplate(), { wrapper });
    await result.current.mutateAsync({
      slug: classicV1.slug,
      input: { html: classicV1_1.html, css: classicV1_1.css, version: '1.1.0' },
    });

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['template-bundle'] });
    expect(queryClient.getQueryData<TemplateBundle>(templateBundleQueryKey(classicV1.slug))?.version).toBe('1.1.0');
    expect(useCvBuilderStore.getState().activeTemplateBundle).toEqual({
      slug: classicV1_1.slug,
      name: classicV1_1.name,
      html: classicV1_1.html,
      css: classicV1_1.css,
      version: '1.1.0',
    });
  });

  it('removes cached bundle entry and clears activeTemplateBundle when deactivating an active template', async () => {
    const classicV1 = TEMPLATE_BUNDLES[0]!;
    const deactivated: TemplateBundle = { ...classicV1, isActive: false };
    const { queryClient, wrapper } = setupActiveBundleState(classicV1);

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = parseUrl(input);
      if (url.pathname === `/api/v1/admin/templates/${classicV1.slug}` && init?.method === 'PATCH') {
        return createJsonResponse({ success: true, data: deactivated });
      }
      return createJsonResponse({ success: true, data: [] });
    });

    const { result } = renderHook(() => useUpdateAdminTemplate(), { wrapper });
    await result.current.mutateAsync({ slug: classicV1.slug, input: { isActive: false } });

    expect(queryClient.getQueryData(templateBundleQueryKey(classicV1.slug))).toBeUndefined();
    expect(queryClient.getQueryState(templateBundleQueryKey(classicV1.slug))).toBeUndefined();
    expect(useCvBuilderStore.getState().activeTemplateBundle).toBeNull();
  });

  it('removes cached bundle entry and clears activeTemplateBundle when deleting a template', async () => {
    const classicV1 = TEMPLATE_BUNDLES[0]!;
    const { queryClient, wrapper } = setupActiveBundleState(classicV1);

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = parseUrl(input);
      if (url.pathname === `/api/v1/admin/templates/${classicV1.slug}` && init?.method === 'DELETE') {
        return createJsonResponse({ success: true, data: { deleted: true, slug: classicV1.slug } });
      }
      return createJsonResponse({ success: true, data: [] });
    });

    const { result } = renderHook(() => useDeleteAdminTemplate(), { wrapper });
    await result.current.mutateAsync(classicV1.slug);

    expect(queryClient.getQueryData(templateBundleQueryKey(classicV1.slug))).toBeUndefined();
    expect(queryClient.getQueryState(templateBundleQueryKey(classicV1.slug))).toBeUndefined();
    expect(useCvBuilderStore.getState().activeTemplateBundle).toBeNull();
  });
});

describe('useTemplateBundlePreview — window focus refetch suppression', () => {
  it('does not refetch stale preview bundles when the window regains focus', async () => {
    let now = 1_700_000_000_000;
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    const fetchSpy = mockCatalogFetch();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    try {
      const { result } = renderHook(() => useTemplateBundlePreview('classic-minimal', true), { wrapper });
      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      const countBundleRequests = () =>
        fetchSpy.mock.calls.filter(([input]) => parseUrl(input).pathname === '/api/v1/templates/classic-minimal').length;

      expect(countBundleRequests()).toBe(1);

      now += TEMPLATE_BUNDLE_STALE_TIME_MS + 1;
      act(() => {
        focusManager.setFocused(false);
        focusManager.setFocused(true);
      });
      await new Promise((resolve) => setTimeout(resolve, 25));

      expect(countBundleRequests()).toBe(1);
    } finally {
      focusManager.setFocused(undefined);
    }
  });
});
