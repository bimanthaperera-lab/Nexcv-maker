// @vitest-environment jsdom
import type { TemplateBundle, TemplateCategory, TemplateMetadata, TemplateTier } from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminTemplatesPage } from './AdminTemplatesPage';
import { SAMPLE_PREVIEW_CV } from './sampleCvData';

const NativeRequest = globalThis.Request;
function stripIncompatibleSignal(init?: RequestInit): RequestInit | undefined {
  if (!init?.signal) return init;
  try {
    new NativeRequest('http://localhost', { signal: init.signal });
    return init;
  } catch {
    const { signal: _ignored, ...rest } = init;
    return rest;
  }
}
class JsdomCompatibleRequest extends NativeRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) { super(input, stripIncompatibleSignal(init)); }
}

const DEFAULT_DESIGN: TemplateBundle['defaultDesign'] = {
  accentColor: '#2563EB', fontFamily: 'Inter', fontScale: 1, lineHeight: 1.45, sectionGap: 16,
};

function makeBundle(
  index: number,
  overrides: Partial<TemplateBundle> & { slug: string; name: string; category: TemplateCategory },
): TemplateBundle {
  return {
    id: `tpl-${index}`, description: `Specimen template ${index}`, tier: index % 2 === 0 ? 'free' : 'pro',
    version: '1.0.0', previewImageUrl: null, tags: [overrides.category, 'a4'],
    defaultDesign: { ...DEFAULT_DESIGN }, isActive: true,
    html: `<article class="cv-sheet"><h1>{{personal.fullName}}</h1><p>Template ${index}</p></article>`,
    css: '.cv-sheet { color: var(--cv-accent); }',
    createdAt: '2026-03-01T09:00:00.000Z', updatedAt: '2026-04-01T09:00:00.000Z',
    ...overrides,
  };
}

const createEightTemplates = (): TemplateBundle[] => [
  makeBundle(1, { slug: 'classic-minimal', name: 'Classic Minimal', category: 'ats', isActive: true }),
  makeBundle(2, { slug: 'modern-two-column', name: 'Modern Two Column', category: 'modern', isActive: true }),
  makeBundle(3, { slug: 'technical-clean', name: 'Technical Clean', category: 'tech', isActive: true }),
  makeBundle(4, { slug: 'executive-serif', name: 'Executive Serif', category: 'executive', isActive: false }),
  makeBundle(5, { slug: 'compact-ats', name: 'Compact ATS', category: 'ats', isActive: true }),
  makeBundle(6, { slug: 'studio-modern', name: 'Studio Modern', category: 'modern', isActive: true }),
  makeBundle(7, { slug: 'systems-tech', name: 'Systems Tech', category: 'tech', isActive: false }),
  makeBundle(8, { slug: 'boardroom-exec', name: 'Boardroom Exec', category: 'executive', isActive: true }),
];

const toMetadata = ({ html: _h, css: _c, ...meta }: TemplateBundle): TemplateMetadata => meta;
const jsonRes = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const parseUrl = (input: RequestInfo | URL): URL =>
  new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, 'http://localhost');

interface MockRecord { method: string; pathname: string; body?: Record<string, unknown> }

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => { resolve = res; });
  return { promise, resolve };
}

function setupTemplateApiMock(
  initialBundles: TemplateBundle[],
  options?: { deferredDetailSlugs?: Record<string, Promise<Response>> },
) {
  let store = initialBundles.map((item) => ({ ...item, defaultDesign: { ...item.defaultDesign } }));
  const mutations: MockRecord[] = [];
  const notFound = () => jsonRes({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);

  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const { pathname } = parseUrl(input);
    const method = (init?.method ?? 'GET').toUpperCase();

    if (pathname === '/api/v1/admin/templates' && method === 'GET') {
      return jsonRes({ success: true, data: store.map(toMetadata) });
    }
    if (pathname === '/api/v1/admin/templates' && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      mutations.push({ method, pathname, body });
      const created = makeBundle(store.length + 1, {
        slug: String(body.slug ?? 'new-template'), name: String(body.name ?? 'New Template'),
        description: String(body.description ?? ''), category: (body.category as TemplateCategory) ?? 'ats',
        tier: (body.tier as TemplateTier) ?? 'free', version: String(body.version ?? '1.0.0'),
        tags: Array.isArray(body.tags) ? (body.tags as string[]) : [],
        isActive: typeof body.isActive === 'boolean' ? body.isActive : true,
        defaultDesign: (body.defaultDesign as TemplateBundle['defaultDesign']) ?? DEFAULT_DESIGN,
        html: String(body.html ?? '<article>{{personal.fullName}}</article>'), css: String(body.css ?? ''),
      });
      store = [...store, created];
      return jsonRes({ success: true, data: created }, 201);
    }

    const match = /^\/api\/v1\/admin\/templates\/([^/]+)$/.exec(pathname);
    if (match) {
      const slug = decodeURIComponent(match[1]!);
      const found = store.find((item) => item.slug === slug);
      if (method === 'GET') {
        const deferred = options?.deferredDetailSlugs?.[slug];
        if (deferred) return deferred;
        return found ? jsonRes({ success: true, data: found }) : notFound();
      }
      if (method === 'PATCH') {
        if (!found) return notFound();
        const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        mutations.push({ method, pathname, body });
        const updated: TemplateBundle = {
          ...found,
          ...(typeof body.name === 'string' ? { name: body.name } : {}),
          ...(typeof body.description === 'string' ? { description: body.description } : {}),
          ...(typeof body.version === 'string' ? { version: body.version } : {}),
          ...(typeof body.isActive === 'boolean' ? { isActive: body.isActive } : {}),
          ...(typeof body.html === 'string' ? { html: body.html } : {}),
          ...(typeof body.css === 'string' ? { css: body.css } : {}),
          ...(body.defaultDesign
            ? { defaultDesign: { ...found.defaultDesign, ...(body.defaultDesign as Partial<TemplateBundle['defaultDesign']>) } }
            : {}),
        };
        store = store.map((item) => (item.slug === slug ? updated : item));
        return jsonRes({ success: true, data: updated });
      }
      if (method === 'DELETE') {
        mutations.push({ method, pathname });
        store = store.filter((item) => item.slug !== slug);
        return jsonRes({ success: true, data: { deleted: true, slug } });
      }
    }
    return notFound();
  });

  return { mutations };
}

function renderTemplatesPage(initialEntry = '/admin/templates', gcTime = 0) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(
    [
      { path: '/admin/templates', element: <AdminTemplatesPage /> },
      { path: '/admin', element: <h1>Overview Screen</h1> },
    ],
    { initialEntries: [initialEntry] },
  );
  return render(<QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>);
}

beforeEach(() => { vi.stubGlobal('Request', JsdomCompatibleRequest); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('AdminTemplatesPage — Catalog Grid, Sandboxed Iframes & Quick Toggle (TC-ADM-025)', () => {
  it('shows 6 specimen cards on page 1 with sandbox="" iframes and toggles Active/Inactive inline', async () => {
    const user = userEvent.setup();
    const { mutations } = setupTemplateApiMock(createEightTemplates());
    renderTemplatesPage();

    expect(await screen.findByText('Showing 1–6 of 8')).not.toBeNull();
    expect(screen.getAllByRole('article')).toHaveLength(6);

    await waitFor(() => {
      const iframes = Array.from(document.querySelectorAll('iframe'));
      expect(iframes).toHaveLength(6);
      for (const iframe of iframes) {
        expect(iframe.getAttribute('sandbox')).toBe('');
      }
    });

    const toggleButton = screen.getByRole('button', { name: 'Deactivate Classic Minimal' });
    await user.click(toggleButton);

    await waitFor(() => {
      expect(mutations).toContainEqual({
        method: 'PATCH',
        pathname: '/api/v1/admin/templates/classic-minimal',
        body: { isActive: false },
      });
      expect(screen.getByRole('button', { name: 'Activate Classic Minimal' })).not.toBeNull();
    });

    // Quick status toggle must keep operator in catalog mode (never entering editor)
    expect(screen.queryByRole('button', { name: /all templates/i })).toBeNull();
  });
});

describe('AdminTemplatesPage — Grid/List Toggle, Filtering & Page Clamp (TC-ADM-026)', () => {
  it('switches Grid (6/page) to List (10/page), resets page on filters, and clamps page 2 delete cleanly', async () => {
    const user = userEvent.setup();
    setupTemplateApiMock(createEightTemplates());
    renderTemplatesPage();

    expect(await screen.findByText('Showing 1–6 of 8')).not.toBeNull();

    // Switch to List view (10/page shows all 8 rows in table)
    await user.click(screen.getByRole('button', { name: 'List view' }));
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(9); // 1 header + 8 templates
    expect(screen.getByText('Showing 1–8 of 8')).not.toBeNull();

    // Switch back to Grid view and navigate to page 2
    await user.click(screen.getByRole('button', { name: 'Grid view' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Showing 7–8 of 8')).not.toBeNull();
    expect(screen.getByText('Page 2 of 2')).not.toBeNull();

    // Apply status, category, and search filters -> resets to page 1
    await user.click(screen.getByRole('button', { name: 'Inactive' }));
    expect(screen.getByText('Showing 1–2 of 2')).not.toBeNull();
    expect(screen.getByText('Page 1 of 1')).not.toBeNull();

    await user.selectOptions(screen.getByLabelText('Filter templates by category'), 'tech');
    expect(screen.getByText('Showing 1–1 of 1')).not.toBeNull();
    expect(screen.getByText('Systems Tech')).not.toBeNull();

    await user.type(screen.getByLabelText('Search templates by name or slug'), 'no-such-slug');
    expect(screen.getByText('No templates match these filters')).not.toBeNull();

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText('Showing 1–6 of 8')).not.toBeNull();

    // Delete the two page-2 items so deleting the sole remaining item on page 2 clamps cleanly to page 1
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Showing 7–8 of 8')).not.toBeNull();

    await user.click(screen.getByRole('button', { name: 'Edit Boardroom Exec' }));
    await screen.findByLabelText('Template name');
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete template' }));

    await waitFor(() => {
      expect(screen.getByText('Showing 7–7 of 7')).not.toBeNull();
      expect(screen.getByText('Page 2 of 2')).not.toBeNull();
    });

    await user.click(screen.getByRole('button', { name: 'Edit Systems Tech' }));
    await screen.findByLabelText('Template name');
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete template' }));

    await waitFor(() => {
      expect(screen.getByText('Showing 1–6 of 6')).not.toBeNull();
      expect(screen.getByText('Page 1 of 1')).not.toBeNull();
    });
  });
});

describe('AdminTemplatesPage — 2-Pane Editor, Tokens, Sandbox Preview & ?create=1 (TC-ADM-027)', () => {
  it('edits accent preset & Mustache token in dark HTML editor, updates sandboxed iframe, and saves via PATCH', async () => {
    const user = userEvent.setup();
    const { mutations } = setupTemplateApiMock(createEightTemplates());
    renderTemplatesPage();

    await screen.findByText('Showing 1–6 of 8');
    await user.click(screen.getByRole('button', { name: 'Edit Classic Minimal' }));

    await screen.findByLabelText('Template name');
    const previewIframe = screen.getByTitle('Template live preview') as HTMLIFrameElement;
    expect(previewIframe.getAttribute('sandbox')).toBe('');

    // Click accent preset swatch
    await user.click(screen.getByRole('button', { name: 'Set accent color #0D9488' }));
    expect((screen.getByLabelText('Accent color') as HTMLInputElement).value).toBe('#0D9488');
    expect(screen.getByText('Unsaved changes')).not.toBeNull();

    // Switch to dark HTML tab & insert Mustache token chip
    await user.click(screen.getByRole('tab', { name: /^HTML/i }));
    expect(screen.getByText('template.html')).not.toBeNull();
    await user.click(screen.getByRole('button', { name: '{{personal.headline}}' }));

    const htmlTextarea = screen.getByLabelText('Template HTML source') as HTMLTextAreaElement;
    expect(htmlTextarea.value).toContain('{{personal.headline}}');

    const updatedIframe = screen.getByTitle('Template live preview') as HTMLIFrameElement;
    expect(updatedIframe.getAttribute('sandbox')).toBe('');
    expect(updatedIframe.getAttribute('srcdoc')).toContain('#0D9488');
    expect(updatedIframe.getAttribute('srcdoc')).toContain(
      SAMPLE_PREVIEW_CV.content.personal.headline.split('·')[0]!.trim(),
    );

    // Save changes via PATCH and clear dirty state
    const saveButton = screen.getByRole('button', { name: 'Save changes' }) as HTMLButtonElement;
    await user.click(saveButton);

    await waitFor(() => {
      expect(mutations.some((m) => m.method === 'PATCH' && m.pathname === '/api/v1/admin/templates/classic-minimal')).toBe(true);
      expect(screen.queryByText('Unsaved changes')).toBeNull();
      expect(saveButton.disabled).toBe(true);
    });
  });

  it('opens directly in create mode via /admin/templates?create=1 and creates via POST', async () => {
    const user = userEvent.setup();
    const { mutations } = setupTemplateApiMock(createEightTemplates());
    renderTemplatesPage('/admin/templates?create=1');

    const slugInput = (await screen.findByLabelText('Slug')) as HTMLInputElement;
    expect(slugInput.disabled).toBe(false);
    expect(screen.getByTitle('Template live preview').getAttribute('sandbox')).toBe('');

    await user.click(screen.getByRole('button', { name: 'Zoom in' }));
    await user.clear(slugInput);
    await user.type(slugInput, 'editorial-fresh');
    await user.click(screen.getByRole('button', { name: 'Create template' }));

    await waitFor(() => {
      expect(mutations.some((m) => m.method === 'POST' && m.pathname === '/api/v1/admin/templates')).toBe(true);
      expect(screen.getByRole('button', { name: 'Save changes' })).not.toBeNull();
      expect(screen.queryByText('Unsaved changes')).toBeNull();
    });
  });
});

describe('AdminTemplatesPage — Dirty Navigation Guard (TC-ADM-028)', () => {
  it('blocks All templates & quick-switcher navigation when dirty, preserving edits on Keep editing and reverting on Discard', async () => {
    const user = userEvent.setup();
    setupTemplateApiMock(createEightTemplates());
    renderTemplatesPage();

    await screen.findByText('Showing 1–6 of 8');
    await user.click(screen.getByRole('button', { name: 'Edit Classic Minimal' }));

    const nameInput = (await screen.findByLabelText('Template name')) as HTMLInputElement;
    await user.type(nameInput, ' Draft');
    expect(screen.getByText('Unsaved changes')).not.toBeNull();

    // Attempt returning to All templates -> Keep editing preserves draft
    await user.click(screen.getByRole('button', { name: /all templates/i }));
    const keepDialog = await screen.findByRole('dialog');
    expect(keepDialog.textContent).toContain('Unsaved template changes');
    await user.click(within(keepDialog).getByRole('button', { name: 'Keep editing' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(nameInput.value).toBe('Classic Minimal Draft');

    // Attempt switching template via quick switcher <select> -> Discard changes reverts and switches
    await user.selectOptions(screen.getByLabelText('Switch template'), 'modern-two-column');
    const switchDialog = await screen.findByRole('dialog');
    await user.click(within(switchDialog).getByRole('button', { name: 'Discard changes' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
      expect((screen.getByLabelText('Template name') as HTMLInputElement).value).toBe('Modern Two Column');
      expect(screen.queryByText('Unsaved changes')).toBeNull();
    });

    // Make dirty again -> All templates -> Discard changes returns to catalog
    await user.type(screen.getByLabelText('Template name'), ' v2');
    await user.click(screen.getByRole('button', { name: /all templates/i }));
    const leaveDialog = await screen.findByRole('dialog');
    await user.click(within(leaveDialog).getByRole('button', { name: 'Discard changes' }));

    expect(await screen.findByText('Showing 1–6 of 8')).not.toBeNull();
  });
});

function trackLivePreviewCommits() {
  const writes: Array<{ iframe: HTMLIFrameElement; srcDoc: string; sandbox: string | null }> = [];
  const origSetAttribute = Element.prototype.setAttribute;
  vi.spyOn(Element.prototype, 'setAttribute').mockImplementation(function (this: Element, name: string, value: string) {
    origSetAttribute.call(this, name, value);
    if (this instanceof HTMLIFrameElement && name.toLowerCase() === 'srcdoc') {
      writes.push({ iframe: this, srcDoc: value, sandbox: this.getAttribute('sandbox') });
    }
  });
  return {
    getPreviewWrites: () => writes.filter((entry) => entry.iframe.getAttribute('title') === 'Template live preview'),
    clear: () => { writes.length = 0; },
  };
}

describe('AdminTemplatesPage — Stale Preview & Fresh Iframe Mount Regression', () => {
  it('never mounts Template live preview with STARTER_HTML when opening a cached Grid template or an uncached List template', async () => {
    const user = userEvent.setup();
    const bundles = createEightTemplates();
    const boardroomBundle = bundles.find((b) => b.slug === 'boardroom-exec')!;
    const deferredBoardroom = createDeferred<Response>();

    setupTemplateApiMock(bundles, {
      deferredDetailSlugs: { 'boardroom-exec': deferredBoardroom.promise },
    });
    const tracker = trackLivePreviewCommits();
    renderTemplatesPage('/admin/templates', 60_000);

    // 1. Cached template opened from Grid catalog (cards pre-populate adminTemplateDetailKey)
    expect(await screen.findByText('Showing 1–6 of 8')).not.toBeNull();
    await waitFor(() => {
      expect(document.querySelectorAll('iframe')).toHaveLength(6);
    });

    tracker.clear();
    await user.click(screen.getByRole('button', { name: 'Edit Modern Two Column' }));

    const cachedIframe = (await screen.findByTitle('Template live preview')) as HTMLIFrameElement;
    expect(cachedIframe.getAttribute('sandbox')).toBe('');
    expect(cachedIframe.getAttribute('srcdoc')).toContain('Template 2');
    expect(screen.queryByText('Editorial Starter')).toBeNull();

    const cachedWrites = tracker.getPreviewWrites();
    expect(cachedWrites.length).toBeGreaterThan(0);
    expect(cachedWrites.some((w) => w.srcDoc.includes('cv-headline') || w.srcDoc.includes('Editorial Starter'))).toBe(false);

    // 2. Uncached template opened from List view with deferred fetch
    await user.click(screen.getByRole('button', { name: /all templates/i }));
    expect(await screen.findByText('Showing 1–6 of 8')).not.toBeNull();
    await user.click(screen.getByRole('button', { name: 'List view' }));

    tracker.clear();
    await user.click(screen.getByRole('button', { name: 'Edit Boardroom Exec' }));

    // While pending: skeleton visible, no live preview iframe, header shows metadata fallback (not Editorial Starter)
    expect(screen.getByRole('status', { name: 'Loading template editor' })).not.toBeNull();
    expect(screen.queryByTitle('Template live preview')).toBeNull();
    expect(screen.queryByText('Editorial Starter')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Boardroom Exec' })).not.toBeNull();

    // Resolve deferred fetch and verify no render ever mounted STARTER_HTML
    await act(async () => {
      deferredBoardroom.resolve(jsonRes({ success: true, data: boardroomBundle }));
    });

    const uncachedIframe = (await screen.findByTitle('Template live preview')) as HTMLIFrameElement;
    expect(uncachedIframe.getAttribute('sandbox')).toBe('');
    expect(uncachedIframe.getAttribute('srcdoc')).toContain('Template 8');

    const uncachedWrites = tracker.getPreviewWrites();
    expect(uncachedWrites.length).toBeGreaterThan(0);
    expect(uncachedWrites.some((w) => w.srcDoc.includes('cv-headline') || w.srcDoc.includes('Editorial Starter'))).toBe(false);
  });

  it('mounts a fresh sandbox="" iframe DOM element when switching templates via Switch template select', async () => {
    const user = userEvent.setup();
    setupTemplateApiMock(createEightTemplates());
    const tracker = trackLivePreviewCommits();
    renderTemplatesPage('/admin/templates', 60_000);

    expect(await screen.findByText('Showing 1–6 of 8')).not.toBeNull();
    await waitFor(() => {
      expect(document.querySelectorAll('iframe')).toHaveLength(6);
    });

    await user.click(screen.getByRole('button', { name: 'Edit Classic Minimal' }));
    const firstIframe = (await screen.findByTitle('Template live preview')) as HTMLIFrameElement;
    expect(firstIframe.getAttribute('sandbox')).toBe('');
    expect(firstIframe.getAttribute('srcdoc')).toContain('Template 1');

    tracker.clear();
    await user.selectOptions(screen.getByLabelText('Switch template'), 'modern-two-column');

    await waitFor(() => {
      const current = screen.getByTitle('Template live preview') as HTMLIFrameElement;
      expect(current.getAttribute('srcdoc')).toContain('Template 2');
    });

    const secondIframe = screen.getByTitle('Template live preview') as HTMLIFrameElement;
    expect(secondIframe).not.toBe(firstIframe);
    expect(secondIframe.getAttribute('sandbox')).toBe('');

    const switchWrites = tracker.getPreviewWrites();
    expect(switchWrites.length).toBeGreaterThan(0);
    expect(switchWrites.some((w) => w.srcDoc.includes('cv-headline') || w.srcDoc.includes('Editorial Starter'))).toBe(false);
    expect(switchWrites.some((w) => w.srcDoc.includes('Template 1'))).toBe(false);
  });
});
