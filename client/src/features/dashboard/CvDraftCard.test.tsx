// @vitest-environment jsdom
import {
  createDefaultCvDesign,
  createEmptyCvContent,
  type AccountQuotaSummaryResponse,
  type CvDocument,
  type UserProfile,
} from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import toast from 'react-hot-toast';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetBuilderSyncForAuthChange } from '../builder/hooks/useBuilderSync';
import { useCvBuilderStore } from '../builder/store/cvBuilderStore';
import { createNewDraft, type StudioCvDraft } from '../builder/store/types';
import { AccountQuotaStrip } from '../account/AccountQuotaStrip';
import { CvDraftCard, formatTemplateLabel, getSafeAccentHex } from './CvDraftCard';
import { DashboardPage } from './DashboardPage';

const SIGNED_IN_USER: UserProfile = {
  id: 'user-1',
  name: 'Bimantha Silva',
  email: 'bimantha@nexcv.dev',
  plan: 'free',
  role: 'user',
  isSuspended: false,
  createdAt: '2026-01-10T09:00:00.000Z',
  updatedAt: '2026-04-01T09:00:00.000Z',
};

const QUOTA_SUMMARY: AccountQuotaSummaryResponse = {
  user: SIGNED_IN_USER,
  quota: {
    monthKey: '2026-04',
    pdfExportCount: 1,
    aiSummaryCount: 2,
    aiBulletsCount: 3,
    limits: { pdfExports: 5, aiSummary: 10, aiBullets: 15 },
  },
};

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const parseUrl = (input: RequestInfo | URL): URL =>
  new URL(
    typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
    'http://localhost',
  );

function makeDraft(overrides: Partial<StudioCvDraft> = {}): StudioCvDraft {
  const base = createNewDraft(overrides.title ?? 'Staff Product Designer');
  return {
    ...base,
    ...overrides,
    design: { ...base.design, ...(overrides.design ?? {}) },
    content: overrides.content ?? base.content,
  };
}

function makeRichServerCv(
  id: string,
  title: string,
  templateSlug: string | null,
  level: 'empty' | 'partial' | 'rich',
  updatedAt = '2026-04-01T10:00:00.000Z',
): CvDocument {
  const content = createEmptyCvContent();
  if (level === 'partial' || level === 'rich') {
    content.personal.fullName = 'Bimantha Silva';
    content.personal.email = 'bimantha@nexcv.dev';
    content.personal.headline = 'Principal Engineer';
  }
  if (level === 'rich') {
    content.summary = 'Experienced engineering leader building resilient web platforms.';
    content.experience = [
      {
        id: 'exp-1',
        role: 'Principal Engineer',
        company: 'NexCV Labs',
        location: 'Remote',
        startDate: '2022',
        endDate: 'Present',
        current: true,
        summary: 'Platform engineering lead',
        highlights: ['Led architecture migration'],
      },
    ];
    content.education = [
      {
        id: 'edu-1',
        institution: 'Tech University',
        degree: 'BSc Computer Science',
        fieldOfStudy: 'Computer Science',
        location: 'Colombo',
        startDate: '2014',
        endDate: '2018',
        gpa: '3.9',
        highlights: [],
      },
    ];
    content.skills = [
      { id: 'sk-1', category: 'Core', items: ['TypeScript', 'React', 'Node.js'] },
    ];
  }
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
    updatedAt,
  };
}

function makePopulatedDraft(overrides: Partial<StudioCvDraft> = {}): StudioCvDraft {
  const content = createEmptyCvContent();
  content.personal.fullName = 'Elena Rostova';
  content.personal.headline = 'Principal Product Designer';
  content.personal.email = 'elena@nexcv.dev';
  content.summary = 'Design systems leader crafting resilient enterprise tools.';
  content.experience = [
    {
      id: 'exp-1',
      role: 'Staff Designer',
      company: 'Studio North',
      location: 'Remote',
      startDate: '2022',
      endDate: 'Present',
      current: true,
      summary: 'Led cross-platform design architecture.',
      highlights: ['Unified 40+ core components'],
    },
  ];
  content.education = [
    {
      id: 'edu-1',
      institution: 'Design Institute',
      degree: 'BDes',
      fieldOfStudy: 'Interaction Design',
      location: 'Berlin',
      startDate: '2014',
      endDate: '2018',
      gpa: '',
      highlights: [],
    },
  ];
  content.skills = [{ id: 'sk-1', category: 'Design', items: ['Figma', 'Design Systems'] }];
  return makeDraft({
    title: 'Elena Executive CV',
    templateSlug: 'executive-serif',
    content,
    ...overrides,
  });
}

function renderCard(draft: StudioCvDraft) {
  const onDuplicate = vi.fn();
  const onRename = vi.fn();
  const onDelete = vi.fn();
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <CvDraftCard
          draft={draft}
          onDuplicate={onDuplicate}
          onRename={onRename}
          onDelete={onDelete}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, onDuplicate, onRename, onDelete };
}

function renderDashboard() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/builder/:id" element={<div>Builder route</div>} />
          <Route path="/login" element={<div>Login route</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  resetBuilderSyncForAuthChange();
  localStorage.clear();
  useCvBuilderStore.setState({
    drafts: [],
    activeDraftId: '',
    activeTemplateBundle: null,
    syncStatus: 'local',
    editRevision: 0,
  });
});

afterEach(() => {
  resetBuilderSyncForAuthChange();
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('CvDraftCard — real scaled live A4 thumbnails & human-readable template labels', () => {
  it('formats known slugs, null standard layout, and unknown slugs into human-readable labels', () => {
    expect(formatTemplateLabel('executive-serif')).toBe('Executive Serif');
    expect(formatTemplateLabel('technical-clean')).toBe('Technical Clean');
    expect(formatTemplateLabel('modern-two-column')).toBe('Modern Two-Column');
    expect(formatTemplateLabel('classic-minimal')).toBe('Classic Minimal');
    expect(formatTemplateLabel('compact-ats')).toBe('Compact ATS');
    expect(formatTemplateLabel(null)).toBe('Standard layout');
    expect(formatTemplateLabel('editorial-grid')).toBe('Editorial Grid');
  });

  it('TC-UI-019 (a): fetches template bundle for populated templated draft, renders sandboxed iframe with real user content, and strips injected script tags', async () => {
    const requestedPaths: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = parseUrl(input);
      requestedPaths.push(url.pathname);
      if (url.pathname === '/api/v1/templates/executive-serif') {
        return jsonResponse({
          success: true,
          data: {
            slug: 'executive-serif',
            name: 'Executive Serif',
            category: 'executive',
            description: 'Editorial layout',
            version: '1.0.0',
            defaultDesign: createDefaultCvDesign(),
            html: '<main><h1>{{personal.fullName}}</h1><p>{{personal.headline}}</p><p>{{summary}}</p><script>window.__xss=1</script></main>',
            css: 'main { padding: 32px; }',
          },
        });
      }
      return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    const draft = makePopulatedDraft({ templateSlug: 'executive-serif' });
    const { container } = renderCard(draft);

    expect(screen.getByText('Executive Serif')).toBeTruthy();

    await waitFor(() => {
      const thumb = container.querySelector('[data-thumbnail-mode="template"]');
      expect(thumb).toBeTruthy();
    });

    expect(requestedPaths).toContain('/api/v1/templates/executive-serif');
    const iframe = container.querySelector('iframe');
    expect(iframe).toBeTruthy();
    expect(iframe?.getAttribute('sandbox')).toBe('');
    expect(iframe?.getAttribute('sandbox')).not.toContain('allow-scripts');
    expect(iframe?.getAttribute('sandbox')).not.toContain('allow-same-origin');
    expect(iframe?.getAttribute('tabindex')).toBe('-1');
    expect(iframe?.getAttribute('aria-hidden')).toBe('true');

    const srcDoc = iframe?.getAttribute('srcdoc') ?? '';
    expect(srcDoc).toContain('Elena Rostova');
    expect(srcDoc).toContain('Principal Product Designer');
    expect(srcDoc).toContain('Design systems leader crafting resilient enterprise tools.');
    expect(srcDoc).not.toContain('<script');
    expect(srcDoc).not.toContain('window.__xss');
  });

  it('TC-UI-019 (b): falls back to scaled real-text mini A4 sheet for standard drafts (no fetch) and 404 template bundles', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Template not found' } }, 404),
    );

    const standardDraft = makePopulatedDraft({ title: 'Standard Resume', templateSlug: null });
    const standardView = renderCard(standardDraft);

    expect(screen.getByText('Standard layout')).toBeTruthy();
    const standardThumb = standardView.container.querySelector('[data-thumbnail-mode="standard"]');
    expect(standardThumb).toBeTruthy();
    expect(standardThumb?.textContent).toContain('Elena Rostova');
    expect(standardThumb?.textContent).toContain('Principal Product Designer');
    expect(standardThumb?.textContent).toContain('Design systems leader crafting resilient enterprise tools.');
    expect(standardThumb?.textContent).toContain('Staff Designer');
    expect(standardView.container.querySelector('iframe')).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();

    standardView.unmount();

    const missingTemplateDraft = makePopulatedDraft({
      title: 'Missing Bundle Resume',
      templateSlug: 'executive-serif',
    });
    const fallbackView = renderCard(missingTemplateDraft);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalled();
    });
    const fallbackThumb = fallbackView.container.querySelector('[data-thumbnail-mode="standard"]');
    expect(fallbackThumb).toBeTruthy();
    expect(fallbackThumb?.textContent).toContain('Elena Rostova');
    expect(fallbackThumb?.textContent).toContain('Principal Product Designer');
    expect(fallbackThumb?.textContent).toContain('Design systems leader crafting resilient enterprise tools.');
    expect(fallbackThumb?.textContent).toContain('Staff Designer');
    expect(fallbackView.container.querySelector('iframe')).toBeNull();
  });

  it('uses the shared font stack on the standard thumbnail without forcing Inter', () => {
    const readFontStack = (fontFamily: 'Merriweather' | 'JetBrains Mono'): string => {
      const base = makePopulatedDraft({ templateSlug: null });
      const view = renderCard({ ...base, design: { ...base.design, fontFamily } });
      const thumb = view.container.querySelector('[data-thumbnail-mode="standard"]');
      const styled = Array.from(thumb?.querySelectorAll<HTMLElement>('*') ?? []).find(
        (el) => el.style.fontFamily,
      );
      const stack = styled?.style.fontFamily ?? '';
      view.unmount();
      return stack;
    };

    const serif = readFontStack('Merriweather');
    expect(serif).toContain('Georgia');
    expect(serif).toContain('serif');
    expect(serif).not.toContain('Inter');

    const mono = readFontStack('JetBrains Mono');
    expect(mono).toContain('ui-monospace');
    expect(mono).not.toContain('Inter');
  });

  it('TC-UI-019 (c): renders clean empty A4 prompt for 0% drafts without fetching template bundles or wireframe copy', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      jsonResponse({ success: true, data: {} }),
    );

    const emptyDraft = makeDraft({
      title: 'Blank Executive Draft',
      templateSlug: 'executive-serif',
    });
    const { container } = renderCard(emptyDraft);

    const emptyThumb = container.querySelector('[data-thumbnail-mode="empty"]');
    expect(emptyThumb).toBeTruthy();
    expect(emptyThumb?.closest('[aria-hidden="true"]')).toBeTruthy();
    expect(emptyThumb?.textContent).toContain('Empty draft');
    expect(emptyThumb?.textContent).toContain('Open to start');
    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.queryByText(/wireframe/i)).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('shows friendly empty draft subtitle and fires Rename, Duplicate, Delete actions with Open link', async () => {
    const user = userEvent.setup();
    const draft = makeDraft({
      id: 'draft-42',
      title: 'Untitled Resume',
      templateSlug: null,
    });
    const { onRename, onDuplicate, onDelete } = renderCard(draft);

    expect(screen.getByText('Empty draft · Ready to edit')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Open/i }).getAttribute('href')).toBe('/builder/draft-42');

    await user.click(screen.getByRole('button', { name: 'Rename Untitled Resume' }));
    await user.click(screen.getByRole('button', { name: 'Duplicate Untitled Resume' }));
    await user.click(screen.getByRole('button', { name: 'Delete Untitled Resume' }));

    expect(onRename).toHaveBeenCalledWith(draft);
    expect(onDuplicate).toHaveBeenCalledWith('draft-42');
    expect(onDelete).toHaveBeenCalledWith(draft);
  });
});

describe('DashboardPage — sort control & consumer-safe copy', () => {
  it('sorts resumes by Last updated (default order), Most complete, and Title (A–Z)', async () => {
    const user = userEvent.setup();
    const serverDocs: CvDocument[] = [
      makeRichServerCv('cv-1', 'Zeta Resume', 'classic-minimal', 'partial'),
      makeRichServerCv('cv-2', 'Alpha Resume', 'technical-clean', 'empty'),
      makeRichServerCv('cv-3', 'Midway Resume', 'executive-serif', 'rich'),
    ];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = parseUrl(input);
      if (url.pathname === '/api/v1/health') {
        return jsonResponse({ success: true, data: { status: 'ok' } });
      }
      if (url.pathname === '/api/v1/auth/me') {
        return jsonResponse({ success: true, data: { user: SIGNED_IN_USER } });
      }
      if (url.pathname === '/api/v1/users/me') {
        return jsonResponse({ success: true, data: QUOTA_SUMMARY });
      }
      if (url.pathname === '/api/v1/cvs') {
        return jsonResponse({ success: true, data: serverDocs });
      }
      return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    renderDashboard();

    await screen.findByText('Zeta Resume');
    const getCardHeadings = () =>
      screen.getAllByRole('heading', { level: 2 }).map((el) => el.textContent?.trim());

    expect(getCardHeadings()).toEqual(['Zeta Resume', 'Alpha Resume', 'Midway Resume']);

    const sortSelect = screen.getByLabelText('Sort resumes') as HTMLSelectElement;
    expect(sortSelect.value).toBe('updated');

    await user.selectOptions(sortSelect, 'completeness');
    await waitFor(() => {
      expect(getCardHeadings()).toEqual(['Midway Resume', 'Zeta Resume', 'Alpha Resume']);
    });

    await user.selectOptions(sortSelect, 'title');
    await waitFor(() => {
      expect(getCardHeadings()).toEqual(['Alpha Resume', 'Midway Resume', 'Zeta Resume']);
    });

    await user.selectOptions(sortSelect, 'updated');
    await waitFor(() => {
      expect(getCardHeadings()).toEqual(['Zeta Resume', 'Alpha Resume', 'Midway Resume']);
    });
  });

  it('uses consumer-safe copy with zero MongoDB mentions and single Account settings trigger across synced and guest views', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = parseUrl(input);
      if (url.pathname === '/api/v1/health') {
        return jsonResponse({ success: true, data: { status: 'ok' } });
      }
      if (url.pathname === '/api/v1/auth/me') {
        return jsonResponse({ success: true, data: { user: SIGNED_IN_USER } });
      }
      if (url.pathname === '/api/v1/users/me') {
        return jsonResponse({ success: true, data: QUOTA_SUMMARY });
      }
      if (url.pathname === '/api/v1/cvs') {
        return jsonResponse({ success: true, data: [] });
      }
      return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    const { container } = renderDashboard();

    await screen.findByText(/Signed in as Bimantha Silva/i);
    expect(screen.getByText('All changes saved')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Account settings' })).toHaveLength(1);
    expect(container.textContent).not.toMatch(/mongodb/i);

    cleanup();
    vi.restoreAllMocks();

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = parseUrl(input);
      if (url.pathname === '/api/v1/health') {
        return jsonResponse({ success: true, data: { status: 'ok' } });
      }
      return jsonResponse({ success: false, error: { code: 'UNAUTHORIZED', message: 'Guest' } }, 401);
    });

    const guestView = renderDashboard();
    await screen.findByText(/Working in local draft mode/i);
    expect(guestView.container.textContent).not.toMatch(/mongodb/i);
  });

  it('P1-1: sorts Last updated newest-first with invalid timestamps last and restores order after Title sort', async () => {
    const user = userEvent.setup();
    const serverDocs: CvDocument[] = [
      makeRichServerCv('cv-old', 'Older Resume', 'classic-minimal', 'partial', '2026-03-10T09:00:00.000Z'),
      makeRichServerCv('cv-bad', 'Broken Date Resume', 'technical-clean', 'empty', 'not-a-date'),
      makeRichServerCv('cv-new', 'Newest Resume', 'executive-serif', 'rich', '2026-04-15T12:00:00.000Z'),
      makeRichServerCv('cv-mid', 'Middle Resume', 'modern-two-column', 'partial', '2026-04-01T08:00:00.000Z'),
    ];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = parseUrl(input);
      if (url.pathname === '/api/v1/health') return jsonResponse({ success: true, data: { status: 'ok' } });
      if (url.pathname === '/api/v1/auth/me') return jsonResponse({ success: true, data: { user: SIGNED_IN_USER } });
      if (url.pathname === '/api/v1/users/me') return jsonResponse({ success: true, data: QUOTA_SUMMARY });
      if (url.pathname === '/api/v1/cvs') return jsonResponse({ success: true, data: serverDocs });
      return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    renderDashboard();
    await screen.findByText('Newest Resume');

    const getCardHeadings = () =>
      screen.getAllByRole('heading', { level: 2 }).map((el) => el.textContent?.trim());

    expect(getCardHeadings()).toEqual([
      'Newest Resume',
      'Middle Resume',
      'Older Resume',
      'Broken Date Resume',
    ]);

    const sortSelect = screen.getByLabelText('Sort resumes') as HTMLSelectElement;
    await user.selectOptions(sortSelect, 'title');
    await waitFor(() => {
      expect(getCardHeadings()).toEqual([
        'Broken Date Resume',
        'Middle Resume',
        'Newest Resume',
        'Older Resume',
      ]);
    });

    await user.selectOptions(sortSelect, 'updated');
    await waitFor(() => {
      expect(getCardHeadings()).toEqual([
        'Newest Resume',
        'Middle Resume',
        'Older Resume',
        'Broken Date Resume',
      ]);
    });
  });

  it('P1-2: renders safe fallback errors for network failures and non-JSON 502 responses on queries and mutations', async () => {
    const user = userEvent.setup();
    const toastErrorSpy = vi.spyOn(toast, 'error').mockImplementation(() => '');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = parseUrl(input);
      if (url.pathname === '/api/v1/health') return jsonResponse({ success: true, data: { status: 'ok' } });
      if (url.pathname === '/api/v1/auth/me') return jsonResponse({ success: true, data: { user: SIGNED_IN_USER } });
      if (url.pathname === '/api/v1/users/me') throw new TypeError('Failed to fetch');
      if (url.pathname === '/api/v1/cvs') throw new TypeError('Failed to fetch');
      return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    const netView = renderDashboard();
    await screen.findByText('Check your connection and try again.');
    await screen.findByText('Unable to load monthly usage right now.');
    expect(netView.container.textContent).not.toContain('Failed to fetch');

    cleanup();
    vi.restoreAllMocks();
    const toastErrorSpy2 = vi.spyOn(toast, 'error').mockImplementation(() => '');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === '/api/v1/health') return jsonResponse({ success: true, data: { status: 'ok' } });
      if (url.pathname === '/api/v1/auth/me') return jsonResponse({ success: true, data: { user: SIGNED_IN_USER } });
      if (url.pathname === '/api/v1/users/me') {
        return new Response('<html>502 Bad Gateway</html>', { status: 502, headers: { 'Content-Type': 'text/html' } });
      }
      if (url.pathname === '/api/v1/cvs' && method === 'GET') {
        return new Response('<html>502 Bad Gateway</html>', { status: 502, headers: { 'Content-Type': 'text/html' } });
      }
      if (url.pathname === '/api/v1/cvs' && method === 'POST') {
        throw new TypeError('Failed to fetch');
      }
      return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    const badGatewayView = renderDashboard();
    await screen.findByText('Check your connection and try again.');
    await screen.findByText('Unable to load monthly usage right now.');
    expect(badGatewayView.container.textContent).not.toContain('Request failed with status 502.');

    await user.click(screen.getByRole('button', { name: 'New resume' }));
    await user.click(screen.getByRole('button', { name: 'Create and open' }));

    await waitFor(() => {
      expect(toastErrorSpy2).toHaveBeenCalledWith('Unable to create resume.');
    });
    expect(toastErrorSpy).not.toHaveBeenCalledWith('Failed to fetch');
    expect(toastErrorSpy2).not.toHaveBeenCalledWith('Failed to fetch');
  });

  it('P1-3: delete confirmation modal uses consumer-safe copy without MongoDB', async () => {
    const user = userEvent.setup();
    const serverDocs: CvDocument[] = [
      makeRichServerCv('cv-del', 'Principal Resume', 'executive-serif', 'rich'),
    ];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = parseUrl(input);
      if (url.pathname === '/api/v1/health') return jsonResponse({ success: true, data: { status: 'ok' } });
      if (url.pathname === '/api/v1/auth/me') return jsonResponse({ success: true, data: { user: SIGNED_IN_USER } });
      if (url.pathname === '/api/v1/users/me') return jsonResponse({ success: true, data: QUOTA_SUMMARY });
      if (url.pathname === '/api/v1/cvs') return jsonResponse({ success: true, data: serverDocs });
      return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    renderDashboard();
    await screen.findByText('Principal Resume');

    await user.click(screen.getByRole('button', { name: 'Delete Principal Resume' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('This permanently removes the resume from your account.')).toBeTruthy();
    expect(dialog.textContent).not.toMatch(/mongodb/i);
  });
});

describe('TC-UI-021 — P2 dashboard polish regressions', () => {
  it('displays "Recently updated" without double prefix for invalid updatedAt timestamps', () => {
    const draft = makeDraft({
      id: 'draft-invalid-date',
      title: 'Invalid Timestamp Resume',
      templateSlug: null,
      updatedAt: 'not-a-valid-date',
    });
    const { container } = renderCard(draft);

    expect(screen.getByText('Recently updated')).toBeTruthy();
    expect(container.textContent).not.toMatch(/Updated Recently updated/i);
  });

  it('exposes a unique accessible name "Open <title>" on each card Open link', () => {
    const draft = makeDraft({
      id: 'draft-untitled',
      title: 'Untitled Resume',
      templateSlug: null,
    });
    renderCard(draft);

    const openLink = screen.getByRole('link', { name: 'Open Untitled Resume' });
    expect(openLink).toBeTruthy();
    expect(openLink.getAttribute('href')).toBe('/builder/draft-untitled');
  });

  it('normalizes valid hex accents and rejects invalid or CSS-injection values via getSafeAccentHex', () => {
    expect(getSafeAccentHex('#0af')).toBe('#00aaff');
    expect(getSafeAccentHex('#10B981')).toBe('#10B981');
    expect(getSafeAccentHex('red; background:url(javascript:alert(1))')).toBe('#7C2AE8');
    expect(getSafeAccentHex('#12345')).toBe('#7C2AE8');
    expect(getSafeAccentHex('')).toBe('#7C2AE8');
    expect(getSafeAccentHex(undefined)).toBe('#7C2AE8');
  });

  it('clamps ARIA progressbar valuenow while preserving full over-quota valuetext in AccountQuotaStrip', async () => {
    const overQuotaSummary: AccountQuotaSummaryResponse = {
      user: SIGNED_IN_USER,
      quota: {
        monthKey: '2026-04',
        pdfExportCount: 7,
        aiSummaryCount: 2,
        aiBulletsCount: 3,
        limits: { pdfExports: 5, aiSummary: 10, aiBullets: 15 },
      },
    };

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = parseUrl(input);
      if (url.pathname === '/api/v1/users/me') {
        return jsonResponse({ success: true, data: overQuotaSummary });
      }
      return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <AccountQuotaStrip />
      </QueryClientProvider>,
    );

    const pdfBar = await screen.findByRole('progressbar', { name: 'PDF exports' });
    expect(pdfBar.getAttribute('aria-valuenow')).toBe('5');
    expect(pdfBar.getAttribute('aria-valuemax')).toBe('5');
    expect(pdfBar.getAttribute('aria-valuetext')).toBe('7 of 5');
  });
});
