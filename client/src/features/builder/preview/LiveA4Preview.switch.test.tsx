// @vitest-environment jsdom
import {
  createDefaultCvDesign,
  createEmptyCvContent,
  getGoogleFontImportUrl,
  type CvDocument,
  type FontFamily,
  type TemplateBundle,
  type UserProfile,
} from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLayoutEffect } from 'react';
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_QUERY_KEY } from '../../auth/useAuth';
import { resetBuilderSyncForAuthChange } from '../hooks/useBuilderSync';
import { BuilderPage } from '../layout/BuilderPage';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import { LiveA4Preview } from './LiveA4Preview';

vi.mock('react-hot-toast', () => ({
  default: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn(), dismiss: vi.fn() }),
}));

const SIGNED_IN_USER: UserProfile = {
  id: 'user-switch-1',
  name: 'Alex Morgan',
  email: 'alex@nexcv.dev',
  plan: 'free',
  role: 'user',
  isSuspended: false,
  createdAt: '2026-01-10T09:00:00.000Z',
  updatedAt: '2026-04-01T09:00:00.000Z',
};

function makeTemplateBundle(
  slug: string,
  name: string,
  category: TemplateBundle['category'],
  version: string,
): TemplateBundle {
  return {
    id: `tpl-${slug}`,
    slug,
    name,
    description: `${name} layout`,
    category,
    tier: 'free',
    tags: [category],
    version,
    isActive: true,
    previewImageUrl: null,
    defaultDesign: { accentColor: '#1E40AF', fontFamily: 'Inter', fontScale: 1, lineHeight: 1.45, sectionGap: 18 },
    html: `<article data-tpl="${slug}"><h1>{{personal.fullName}}</h1></article>`,
    css: 'h1 { color: #111; }',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

const BUNDLE_A = makeTemplateBundle('modern-minimal', 'Modern Minimal', 'modern', '1.0.0');
const BUNDLE_B = makeTemplateBundle('executive-serif', 'Executive Serif', 'executive', '1.2.0');

function toActiveBundle(b: TemplateBundle) {
  return { slug: b.slug, name: b.name, html: b.html, css: b.css, version: b.version };
}

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => { resolve = res; });
  return { promise, resolve };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function parseUrl(input: RequestInfo | URL): URL {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  return new URL(raw, 'http://localhost');
}

function makeServerCv(id: string, title: string, fullName: string, templateSlug: string | null): CvDocument {
  const content = createEmptyCvContent();
  content.personal.fullName = fullName;
  return {
    id,
    userId: SIGNED_IN_USER.id,
    title,
    templateSlug,
    design: createDefaultCvDesign(),
    content,
    isPublic: false,
    shareSlug: null,
    createdAt: '2026-04-01T10:00:00.000Z',
    updatedAt: '2026-04-01T10:00:00.000Z',
  };
}

function getIframeSrcDoc(iframe: HTMLIFrameElement): string {
  return iframe.getAttribute('srcdoc') ?? iframe.srcdoc ?? '';
}

beforeEach(() => {
  localStorage.clear();
  resetBuilderSyncForAuthChange();
  useCvBuilderStore.setState({
    drafts: [],
    activeDraftId: '',
    activeSection: 'personal',
    activeTab: 'content',
    previewZoom: 0.75,
    activeTemplateBundle: null,
    syncStatus: 'local',
    lastSavedAt: null,
    editRevision: 0,
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('LiveA4Preview — stale template & CV switch regression', () => {
  it('ignores a mismatched activeTemplateBundle and falls back to WireframeSheet until the matching bundle arrives', () => {
    const cv2 = makeServerCv('cv-2', 'Grace CV', 'Grace Hopper', BUNDLE_B.slug);
    const store = useCvBuilderStore.getState();
    store.hydrateServerDrafts([cv2]);
    store.selectDraft(cv2.id);
    store.setActiveTemplateBundle(toActiveBundle(BUNDLE_A));

    const { rerender } = render(<LiveA4Preview />);

    expect(screen.queryByTitle('Live CV template preview')).toBeNull();
    expect(screen.getByText('Standard layout')).not.toBeNull();
    expect(screen.queryByText('Studio wireframe')).toBeNull();
    expect(screen.queryByText(BUNDLE_A.name)).toBeNull();
    expect(screen.getByRole('heading', { name: 'Grace Hopper' })).not.toBeNull();

    act(() => {
      useCvBuilderStore.getState().setActiveTemplateBundle(toActiveBundle(BUNDLE_B));
    });
    rerender(<LiveA4Preview />);

    const iframe = screen.getByTitle('Live CV template preview') as HTMLIFrameElement;
    expect(getIframeSrcDoc(iframe)).toContain('data-tpl="executive-serif"');
    expect(getIframeSrcDoc(iframe)).toContain('Grace Hopper');
    expect(screen.getByText(BUNDLE_B.name)).not.toBeNull();
  });

  it('mounts a fresh iframe DOM element when switching between CVs or templates', () => {
    const cv1 = makeServerCv('cv-1', 'Ada CV', 'Ada Lovelace', BUNDLE_A.slug);
    const cv2 = makeServerCv('cv-2', 'Grace CV', 'Grace Hopper', BUNDLE_A.slug);
    const store = useCvBuilderStore.getState();
    store.hydrateServerDrafts([cv1, cv2]);
    store.selectDraft(cv1.id);
    store.setActiveTemplateBundle(toActiveBundle(BUNDLE_A));

    const { rerender } = render(<LiveA4Preview />);

    const firstIframe = screen.getByTitle('Live CV template preview') as HTMLIFrameElement;
    expect(getIframeSrcDoc(firstIframe)).toContain('Ada Lovelace');

    act(() => {
      useCvBuilderStore.getState().selectDraft(cv2.id);
    });
    rerender(<LiveA4Preview />);

    const secondIframe = screen.getByTitle('Live CV template preview') as HTMLIFrameElement;
    expect(secondIframe).not.toBe(firstIframe);
    expect(getIframeSrcDoc(secondIframe)).toContain('Grace Hopper');
    expect(getIframeSrcDoc(secondIframe)).not.toContain('Ada Lovelace');

    act(() => {
      const s = useCvBuilderStore.getState();
      s.setTemplateSlug(BUNDLE_B.slug);
      s.setActiveTemplateBundle(toActiveBundle(BUNDLE_B));
    });
    rerender(<LiveA4Preview />);

    const thirdIframe = screen.getByTitle('Live CV template preview') as HTMLIFrameElement;
    expect(thirdIframe).not.toBe(secondIframe);
    expect(getIframeSrcDoc(thirdIframe)).toContain('data-tpl="executive-serif"');
    expect(screen.getByText(BUNDLE_B.name)).not.toBeNull();
  });

  it('never renders CV 1 or stale template bundle when switching via Dashboard or directly across server-backed CVs', async () => {
    const cv1 = makeServerCv('cv-1', 'Ada Resume', 'Ada Lovelace', BUNDLE_A.slug);
    const cv2 = makeServerCv('cv-2', 'Grace Resume', 'Grace Hopper', BUNDLE_B.slug);
    const cv3 = makeServerCv('cv-3', 'Linus Wireframe', 'Linus Torvalds', null);

    useCvBuilderStore.getState().hydrateServerDrafts([cv1, cv2, cv3]);
    const bundleBDeferred = createDeferred<Response>();

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (method === 'GET' && url.pathname === `/api/v1/cvs/${cv1.id}`) return Promise.resolve(jsonResponse({ success: true, data: cv1 }));
      if (method === 'GET' && url.pathname === `/api/v1/cvs/${cv2.id}`) return Promise.resolve(jsonResponse({ success: true, data: cv2 }));
      if (method === 'GET' && url.pathname === `/api/v1/cvs/${cv3.id}`) return Promise.resolve(jsonResponse({ success: true, data: cv3 }));
      if (method === 'GET' && url.pathname === `/api/v1/templates/${BUNDLE_A.slug}`) return Promise.resolve(jsonResponse({ success: true, data: BUNDLE_A }));
      if (method === 'GET' && url.pathname === `/api/v1/templates/${BUNDLE_B.slug}`) return bundleBDeferred.promise;
      return Promise.resolve(jsonResponse({ success: true, data: [] }));
    });

    const committedSnapshots: Array<{ path: string; title: string | null; iframeSrcDoc: string | null }> = [];

    function ObservedBuilderRoute() {
      const location = useLocation();
      const activeDraftId = useCvBuilderStore((s) => s.activeDraftId);
      const activeBundleSlug = useCvBuilderStore((s) => s.activeTemplateBundle?.slug ?? null);
      useLayoutEffect(() => {
        const titleInput = document.querySelector<HTMLInputElement>('input[aria-label="Resume title"]');
        const iframe = document.querySelector<HTMLIFrameElement>('iframe[title="Live CV template preview"]');
        committedSnapshots.push({
          path: location.pathname,
          title: titleInput ? titleInput.value : null,
          iframeSrcDoc: iframe ? getIframeSrcDoc(iframe) : null,
        });
      }, [location.pathname, activeDraftId, activeBundleSlug]);

      return (
        <div>
          <Link to="/dashboard">Go Dashboard</Link>
          <Link to={`/builder/${cv2.id}`}>Direct CV2</Link>
          <BuilderPage />
        </div>
      );
    }

    function FakeDashboard() {
      return (
        <div data-testid="fake-dashboard">
          <Link to={`/builder/${cv1.id}`}>Open CV1</Link>
          <Link to={`/builder/${cv2.id}`}>Open CV2</Link>
          <Link to={`/builder/${cv3.id}`}>Open CV3</Link>
        </div>
      );
    }

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 60_000 } },
    });
    queryClient.setQueryData(AUTH_QUERY_KEY, SIGNED_IN_USER);

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[`/builder/${cv1.id}`]}>
          <Routes>
            <Route path="/dashboard" element={<FakeDashboard />} />
            <Route path="/builder/:id" element={<ObservedBuilderRoute />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    // 1. Wait for CV 1 + Bundle A iframe
    await waitFor(() => {
      const iframe = screen.getByTitle('Live CV template preview') as HTMLIFrameElement;
      expect(getIframeSrcDoc(iframe)).toContain('Ada Lovelace');
      expect(getIframeSrcDoc(iframe)).toContain('data-tpl="modern-minimal"');
    });

    // 2. Dashboard -> CV 2 (different template, fetch pending)
    fireEvent.click(screen.getByRole('link', { name: 'Go Dashboard' }));
    await waitFor(() => expect(screen.getByTestId('fake-dashboard')).not.toBeNull());

    committedSnapshots.length = 0;
    fireEvent.click(screen.getByRole('link', { name: 'Open CV2' }));

    await waitFor(() => {
      expect((screen.getByLabelText('Resume title') as HTMLInputElement).value).toBe('Grace Resume');
      expect(useCvBuilderStore.getState().activeTemplateBundle).toBeNull();
    });

    const cv2Snapshots = committedSnapshots.filter((s) => s.path === `/builder/${cv2.id}`);
    expect(cv2Snapshots.some((s) => s.title === 'Ada Resume')).toBe(false);
    expect(cv2Snapshots.some((s) => s.iframeSrcDoc?.includes('Ada Lovelace'))).toBe(false);
    expect(cv2Snapshots.some((s) => s.iframeSrcDoc?.includes('data-tpl="modern-minimal"'))).toBe(false);
    expect(screen.queryByTitle('Live CV template preview')).toBeNull();
    expect(screen.getByText('Standard layout')).not.toBeNull();

    await act(async () => {
      bundleBDeferred.resolve(jsonResponse({ success: true, data: BUNDLE_B }));
    });

    await waitFor(() => {
      const iframe = screen.getByTitle('Live CV template preview') as HTMLIFrameElement;
      expect(getIframeSrcDoc(iframe)).toContain('Grace Hopper');
      expect(getIframeSrcDoc(iframe)).toContain('data-tpl="executive-serif"');
    });
    expect(screen.getByText(BUNDLE_B.name)).not.toBeNull();

    // 3. Dashboard -> CV 3 (template -> wireframe null)
    fireEvent.click(screen.getByRole('link', { name: 'Go Dashboard' }));
    await waitFor(() => expect(screen.getByTestId('fake-dashboard')).not.toBeNull());

    committedSnapshots.length = 0;
    fireEvent.click(screen.getByRole('link', { name: 'Open CV3' }));

    await waitFor(() => {
      expect((screen.getByLabelText('Resume title') as HTMLInputElement).value).toBe('Linus Wireframe');
      expect(useCvBuilderStore.getState().activeTemplateBundle).toBeNull();
    });

    const cv3Snapshots = committedSnapshots.filter((s) => s.path === `/builder/${cv3.id}`);
    expect(cv3Snapshots.some((s) => s.title === 'Grace Resume')).toBe(false);
    expect(cv3Snapshots.some((s) => s.iframeSrcDoc !== null)).toBe(false);
    expect(screen.getByText('Standard layout')).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Linus Torvalds' })).not.toBeNull();

    // 4. Direct /builder/cv1 -> /builder/cv2 switch
    fireEvent.click(screen.getByRole('link', { name: 'Go Dashboard' }));
    await waitFor(() => expect(screen.getByTestId('fake-dashboard')).not.toBeNull());
    fireEvent.click(screen.getByRole('link', { name: 'Open CV1' }));
    await waitFor(() => {
      expect(getIframeSrcDoc(screen.getByTitle('Live CV template preview') as HTMLIFrameElement)).toContain('Ada Lovelace');
    });

    committedSnapshots.length = 0;
    fireEvent.click(screen.getByRole('link', { name: 'Direct CV2' }));

    await waitFor(() => {
      const iframe = screen.getByTitle('Live CV template preview') as HTMLIFrameElement;
      expect(getIframeSrcDoc(iframe)).toContain('Grace Hopper');
      expect(getIframeSrcDoc(iframe)).toContain('data-tpl="executive-serif"');
    });
    const directCv2Snapshots = committedSnapshots.filter((s) => s.path === `/builder/${cv2.id}`);
    expect(directCv2Snapshots.some((s) => s.title === 'Ada Resume')).toBe(false);
    expect(directCv2Snapshots.some((s) => s.iframeSrcDoc?.includes('Ada Lovelace'))).toBe(false);
  });

  it('TC-UI-024: renders full-bleed drafting mat, specimen pill, interactive floating zoom dock, and strictly sandboxed template iframe', async () => {
    const user = userEvent.setup();
    const draft = makeServerCv('cv-mat', 'Draft Mat CV', 'Maya Lin', null);
    const store = useCvBuilderStore.getState();
    store.hydrateServerDrafts([draft]);
    store.selectDraft(draft.id);

    const { container, rerender } = render(<LiveA4Preview />);

    expect(container.querySelector('.studio-drafting-mat')).not.toBeNull();
    expect(screen.getByText('Standard layout')).not.toBeNull();
    expect(screen.queryByText('Studio wireframe')).toBeNull();
    expect(screen.getByText('A4 · 210×297mm')).not.toBeNull();

    const zoomDock = screen.getByRole('group', { name: 'Preview zoom controls' });
    expect(within(zoomDock).getByText('75%')).not.toBeNull();

    await user.click(within(zoomDock).getByRole('button', { name: 'Zoom in' }));
    expect(within(zoomDock).getByText('85%')).not.toBeNull();

    await user.click(within(zoomDock).getByRole('button', { name: 'Zoom out' }));
    await user.click(within(zoomDock).getByRole('button', { name: 'Zoom out' }));
    expect(within(zoomDock).getByText('65%')).not.toBeNull();

    await user.click(within(zoomDock).getByRole('button', { name: 'Reset zoom' }));
    expect(within(zoomDock).getByText('75%')).not.toBeNull();

    act(() => {
      const s = useCvBuilderStore.getState();
      s.setTemplateSlug(BUNDLE_B.slug);
      s.setActiveTemplateBundle(toActiveBundle(BUNDLE_B));
    });
    rerender(<LiveA4Preview />);

    expect(screen.getByText(BUNDLE_B.name)).not.toBeNull();
    expect(screen.queryByText('Standard layout')).toBeNull();
    expect(screen.queryByText('Studio wireframe')).toBeNull();
    expect(screen.getByText('A4 · 210×297mm')).not.toBeNull();

    const iframe = screen.getByTitle('Live CV template preview') as HTMLIFrameElement;
    expect(iframe.tagName).toBe('IFRAME');
    expect(iframe.getAttribute('sandbox')).toBe('');
    expect(getIframeSrcDoc(iframe)).toContain('data-tpl="executive-serif"');
    expect(getIframeSrcDoc(iframe)).toContain('Maya Lin');
  });

  it('TC-TPL-014: updates active template iframe Google Font @import and category-matched --cv-font stack when typeface changes', () => {
    const draft = makeServerCv('cv-font-tpl', 'Font Switch CV', 'Elena Vance', BUNDLE_A.slug);
    const store = useCvBuilderStore.getState();
    store.hydrateServerDrafts([draft]);
    store.selectDraft(draft.id);
    store.setActiveTemplateBundle(toActiveBundle(BUNDLE_A));

    const { rerender } = render(<LiveA4Preview />);

    const cases: Array<{ font: FontFamily; expectedFallback: string }> = [
      { font: 'Merriweather', expectedFallback: "Georgia, 'Times New Roman', serif" },
      { font: 'JetBrains Mono', expectedFallback: "ui-monospace, 'Cascadia Code', Consolas, monospace" },
      { font: 'Lato', expectedFallback: 'system-ui, -apple-system, sans-serif' },
    ];

    for (const { font, expectedFallback } of cases) {
      act(() => {
        useCvBuilderStore.getState().updateDesign({ fontFamily: font });
      });
      rerender(<LiveA4Preview />);

      const iframe = screen.getByTitle('Live CV template preview') as HTMLIFrameElement;
      expect(iframe.getAttribute('sandbox')).toBe('');
      const srcDoc = getIframeSrcDoc(iframe);
      const importUrl = getGoogleFontImportUrl(font);
      expect(importUrl).not.toBeNull();
      expect(srcDoc).toContain(`@import url('${importUrl}');`);
      expect(srcDoc).toContain(`--cv-font: '${font}', ${expectedFallback};`);
    }
  });

  it('TC-TPL-014: applies category-matched font stack and top-aligned portrait framing in Standard layout preview', () => {
    const draft = makeServerCv('cv-font-wireframe', 'Standard Font CV', 'Elena Vance', null);
    draft.content.personal.photoUrl = '/uploads/cv-photos/elena-vance.jpg';
    const store = useCvBuilderStore.getState();
    store.hydrateServerDrafts([draft]);
    store.selectDraft(draft.id);

    const { rerender } = render(<LiveA4Preview />);

    expect(screen.getByText('Standard layout')).not.toBeNull();
    const portrait = screen.getByRole('img', { name: 'Elena Vance headshot' });
    expect(portrait.className).toContain('object-cover');
    expect(portrait.className).toContain('object-top');

    const cases: Array<{ font: FontFamily; expectedToken: string; genericFamily: string }> = [
      { font: 'Merriweather', expectedToken: 'Georgia', genericFamily: 'serif' },
      { font: 'JetBrains Mono', expectedToken: 'ui-monospace', genericFamily: 'monospace' },
      { font: 'Source Sans 3', expectedToken: 'system-ui', genericFamily: 'sans-serif' },
    ];

    for (const { font, expectedToken, genericFamily } of cases) {
      act(() => {
        useCvBuilderStore.getState().updateDesign({ fontFamily: font });
      });
      rerender(<LiveA4Preview />);

      const sheet = screen.getByRole('heading', { name: 'Elena Vance' }).closest('header')
        ?.parentElement as HTMLElement;
      expect(sheet).not.toBeNull();
      expect(sheet.style.fontFamily).toContain(font);
      expect(sheet.style.fontFamily).toContain(expectedToken);
      expect(sheet.style.fontFamily).toContain(genericFamily);
      expect(sheet.style.fontFamily).not.toContain('Inter');
    }
  });
});
