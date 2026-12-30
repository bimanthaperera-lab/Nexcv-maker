// @vitest-environment jsdom
import {
  createDefaultCvDesign,
  createEmptyCvContent,
  type AccountQuotaSummaryResponse,
  type CvDocument,
  type UserProfile,
} from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
import { readDashboardViewMode, writeDashboardViewMode } from './DashboardToolbar';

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

function renderCard(draft: StudioCvDraft, viewMode?: 'grid' | 'list') {
  const onDuplicate = vi.fn();
  const onRename = vi.fn();
  const onDelete = vi.fn();
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route
            path="/dashboard"
            element={
              <CvDraftCard
                draft={draft}
                viewMode={viewMode}
                onDuplicate={onDuplicate}
                onRename={onRename}
                onDelete={onDelete}
              />
            }
          />
          <Route path="/builder/:id" element={<div data-testid="opened-builder">Builder opened</div>} />
        </Routes>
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

  it('renders minimal 2-line footer with stretched link and no subtitle, progress bar, or visible Open button', () => {
    const draft = makeDraft({
      id: 'draft-42',
      title: 'Untitled Resume',
      templateSlug: null,
      updatedAt: 'not-a-valid-date',
    });
    const { container } = renderCard(draft);

    expect(screen.queryByText('Empty draft · Ready to edit')).toBeNull();
    expect(screen.queryByText(/Profile completeness/i)).toBeNull();
    expect(screen.queryByText('Open')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Rename Untitled Resume' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Duplicate Untitled Resume' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete Untitled Resume' })).toBeNull();

    const openLink = screen.getByRole('link', { name: 'Open Untitled Resume' });
    expect(openLink.getAttribute('href')).toBe('/builder/draft-42');
    expect(openLink.textContent).toBe('Untitled Resume');
    expect(openLink.className).toContain('after:absolute');
    expect(openLink.className).toContain('after:inset-0');
    expect(openLink.querySelector('button')).toBeNull();

    expect(screen.getByText('Recently updated')).toBeTruthy();
    expect(screen.getByText('0%')).toBeTruthy();
    expect(container.querySelector('article')?.textContent).toContain('Recently updated·0%');

    const moreButton = screen.getByRole('button', { name: 'More actions for Untitled Resume' });
    expect(moreButton.getAttribute('aria-haspopup')).toBe('menu');
    expect(moreButton.getAttribute('aria-expanded')).toBe('false');
  });

  it('opens portal context menu on right-click, fires Rename/Duplicate/Delete/Open, and closes on Escape or outside pointerdown', async () => {
    const user = userEvent.setup();
    const draft = makeDraft({
      id: 'draft-ctx',
      title: 'Staff Resume',
      templateSlug: null,
    });
    const { onRename, onDuplicate, onDelete } = renderCard(draft);
    const article = screen.getByRole('article');

    const contextEvent = new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: 140,
      clientY: 220,
    });
    fireEvent(article, contextEvent);
    expect(contextEvent.defaultPrevented).toBe(true);

    const menu = screen.getByRole('menu', { name: 'Actions for Staff Resume' });
    expect(article.contains(menu)).toBe(false);
    expect(within(menu).getByRole('separator')).toBeTruthy();

    const menuItems = within(menu).getAllByRole('menuitem');
    expect(menuItems.map((item) => item.textContent?.trim())).toEqual([
      'Open',
      'Rename',
      'Duplicate',
      'Delete',
    ]);
    expect(menuItems[3]?.className).toContain('text-danger');

    // Escape closes and restores focus to card link
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Open Staff Resume' }));

    // Reopen and dismiss via outside pointerdown
    fireEvent.contextMenu(article, { clientX: 120, clientY: 160 });
    expect(screen.getByRole('menu', { name: 'Actions for Staff Resume' })).toBeTruthy();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('menu')).toBeNull();

    // Rename, Duplicate, Delete callbacks
    fireEvent.contextMenu(article, { clientX: 120, clientY: 160 });
    await user.click(screen.getByRole('menuitem', { name: 'Rename' }));
    expect(onRename).toHaveBeenCalledWith(draft);
    expect(screen.queryByRole('menu')).toBeNull();

    fireEvent.contextMenu(article, { clientX: 120, clientY: 160 });
    await user.click(screen.getByRole('menuitem', { name: 'Duplicate' }));
    expect(onDuplicate).toHaveBeenCalledWith('draft-ctx');
    expect(screen.queryByRole('menu')).toBeNull();

    fireEvent.contextMenu(article, { clientX: 120, clientY: 160 });
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalledWith(draft);
    expect(screen.queryByRole('menu')).toBeNull();

    // Open menuitem navigates to /builder/:id
    fireEvent.contextMenu(article, { clientX: 120, clientY: 160 });
    await user.click(screen.getByRole('menuitem', { name: 'Open' }));
    expect(await screen.findByTestId('opened-builder')).toBeTruthy();
  });

  it('closes an open card context menu immediately when another card opens its menu', () => {
    const first = makeDraft({ id: 'draft-1', title: 'Alpha Draft', templateSlug: null });
    const second = makeDraft({ id: 'draft-2', title: 'Beta Draft', templateSlug: null });
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <CvDraftCard draft={first} onDuplicate={vi.fn()} onRename={vi.fn()} onDelete={vi.fn()} />
          <CvDraftCard draft={second} onDuplicate={vi.fn()} onRename={vi.fn()} onDelete={vi.fn()} />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const [firstCard, secondCard] = screen.getAllByRole('article');
    fireEvent.contextMenu(firstCard!, { clientX: 100, clientY: 100 });
    expect(screen.getByRole('menu', { name: 'Actions for Alpha Draft' })).toBeTruthy();

    fireEvent.contextMenu(secondCard!, { clientX: 200, clientY: 120 });
    expect(screen.queryByRole('menu', { name: 'Actions for Alpha Draft' })).toBeNull();
    expect(screen.getByRole('menu', { name: 'Actions for Beta Draft' })).toBeTruthy();
    expect(screen.getAllByRole('menu')).toHaveLength(1);
  });

  it('opens menu via subtle More actions button with full ArrowDown/ArrowUp/Home/End/Escape keyboard navigation', async () => {
    const user = userEvent.setup();
    const draft = makeDraft({ id: 'draft-kbd', title: 'Keyboard Resume', templateSlug: null });
    renderCard(draft);

    const moreButton = screen.getByRole('button', { name: 'More actions for Keyboard Resume' });
    await user.click(moreButton);

    expect(moreButton.getAttribute('aria-expanded')).toBe('true');
    const menu = screen.getByRole('menu', { name: 'Actions for Keyboard Resume' });
    const [openItem, renameItem, duplicateItem, deleteItem] = within(menu).getAllByRole('menuitem');

    expect(document.activeElement).toBe(openItem);

    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(renameItem);

    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(duplicateItem);

    await user.keyboard('{End}');
    expect(document.activeElement).toBe(deleteItem);

    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(openItem);

    await user.keyboard('{ArrowUp}');
    expect(document.activeElement).toBe(deleteItem);

    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(openItem);

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(moreButton.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(moreButton);

    // Reopen and toggle closed via More actions button; dismiss on scroll and resize
    await user.click(moreButton);
    expect(screen.getByRole('menu', { name: 'Actions for Keyboard Resume' })).toBeTruthy();
    await user.click(moreButton);
    expect(screen.queryByRole('menu')).toBeNull();

    await user.click(moreButton);
    expect(screen.getByRole('menu', { name: 'Actions for Keyboard Resume' })).toBeTruthy();
    fireEvent.scroll(window);
    expect(screen.queryByRole('menu')).toBeNull();

    await user.click(moreButton);
    expect(screen.getByRole('menu', { name: 'Actions for Keyboard Resume' })).toBeTruthy();
    fireEvent(window, new Event('resize'));
    expect(screen.queryByRole('menu')).toBeNull();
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

    await user.click(screen.getByRole('button', { name: 'More actions for Principal Resume' }));
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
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

describe('Dashboard Grid / List view toggle & CvDraftCard list mode', () => {
  it('renders CvDraftCard in list mode as a compact single-row card with stretched Open link, zero iframes, and working context menu + More actions', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const draft = makePopulatedDraft({
      id: 'draft-list-1',
      title: 'Principal Systems Resume',
      templateSlug: 'executive-serif',
    });

    const { container, onRename, onDuplicate, onDelete } = renderCard(draft, 'list');

    const article = screen.getByRole('article');
    expect(article.getAttribute('data-view-mode')).toBe('list');
    expect(container.querySelector('iframe')).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();

    const openLink = screen.getByRole('link', { name: 'Open Principal Systems Resume' });
    expect(openLink.getAttribute('href')).toBe('/builder/draft-list-1');
    expect(openLink.className).toContain('after:absolute');
    expect(openLink.className).toContain('after:inset-0');
    expect(screen.getByText('Executive Serif')).toBeTruthy();

    // Right-click opens shared context menu and fires Rename
    fireEvent.contextMenu(article, { clientX: 140, clientY: 160 });
    expect(screen.getByRole('menu', { name: 'Actions for Principal Systems Resume' })).toBeTruthy();
    await user.click(screen.getByRole('menuitem', { name: 'Rename' }));
    expect(onRename).toHaveBeenCalledWith(draft);

    // More actions button opens menu and fires Duplicate & Delete
    const moreButton = screen.getByRole('button', { name: 'More actions for Principal Systems Resume' });
    await user.click(moreButton);
    await user.click(screen.getByRole('menuitem', { name: 'Duplicate' }));
    expect(onDuplicate).toHaveBeenCalledWith('draft-list-1');

    await user.click(moreButton);
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalledWith(draft);

    // Open item navigates to builder
    await user.click(moreButton);
    await user.click(screen.getByRole('menuitem', { name: 'Open' }));
    expect(await screen.findByTestId('opened-builder')).toBeTruthy();
  });

  it('toggles Grid and List views from DashboardToolbar, switches card layout, and persists view preference in localStorage across remounts', async () => {
    const user = userEvent.setup();
    const serverDocs: CvDocument[] = [
      makeRichServerCv('cv-a', 'Alpha Lead CV', 'classic-minimal', 'rich'),
      makeRichServerCv('cv-b', 'Beta Staff CV', 'technical-clean', 'partial'),
    ];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = parseUrl(input);
      if (url.pathname === '/api/v1/health') return jsonResponse({ success: true, data: { status: 'ok' } });
      if (url.pathname === '/api/v1/auth/me') return jsonResponse({ success: true, data: { user: SIGNED_IN_USER } });
      if (url.pathname === '/api/v1/users/me') return jsonResponse({ success: true, data: QUOTA_SUMMARY });
      if (url.pathname === '/api/v1/cvs') return jsonResponse({ success: true, data: serverDocs });
      return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    const firstView = renderDashboard();
    await screen.findByText('Alpha Lead CV');

    const group = screen.getByRole('group', { name: 'View layout' });
    const gridBtn = within(group).getByRole('button', { name: 'Grid view' });
    const listBtn = within(group).getByRole('button', { name: 'List view' });

    expect(gridBtn.getAttribute('aria-pressed')).toBe('true');
    expect(listBtn.getAttribute('aria-pressed')).toBe('false');
    expect(screen.getAllByRole('article').every((el) => el.getAttribute('data-view-mode') !== 'list')).toBe(true);

    // Switch to List view
    await user.click(listBtn);
    expect(gridBtn.getAttribute('aria-pressed')).toBe('false');
    expect(listBtn.getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem('nexcv:dashboard-view')).toBe('list');
    expect(screen.getAllByRole('article').every((el) => el.getAttribute('data-view-mode') === 'list')).toBe(true);

    // Remount DashboardPage -> restores persisted List view
    firstView.unmount();
    const secondView = renderDashboard();
    await screen.findByText('Alpha Lead CV');

    const group2 = screen.getByRole('group', { name: 'View layout' });
    expect(within(group2).getByRole('button', { name: 'List view' }).getAttribute('aria-pressed')).toBe('true');
    expect(within(group2).getByRole('button', { name: 'Grid view' }).getAttribute('aria-pressed')).toBe('false');
    expect(screen.getAllByRole('article').every((el) => el.getAttribute('data-view-mode') === 'list')).toBe(true);

    // Switch back to Grid view
    await user.click(within(group2).getByRole('button', { name: 'Grid view' }));
    expect(localStorage.getItem('nexcv:dashboard-view')).toBe('grid');
    expect(within(group2).getByRole('button', { name: 'Grid view' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getAllByRole('article').every((el) => el.getAttribute('data-view-mode') !== 'list')).toBe(true);

    // Invalid stored value falls back cleanly to grid
    secondView.unmount();
    localStorage.setItem('nexcv:dashboard-view', 'invalid-mode');
    renderDashboard();
    await screen.findByText('Alpha Lead CV');

    const group3 = screen.getByRole('group', { name: 'View layout' });
    expect(within(group3).getByRole('button', { name: 'Grid view' }).getAttribute('aria-pressed')).toBe('true');
    expect(within(group3).getByRole('button', { name: 'List view' }).getAttribute('aria-pressed')).toBe('false');
  });

  it('keeps h2 unclipped while Link truncates in grid and list modes', () => {
    const draft = makeDraft({ id: 'draft-trunc', title: 'Long Resume Title', templateSlug: null });

    for (const mode of ['grid', 'list'] as const) {
      const view = renderCard(draft, mode);
      const heading = screen.getByRole('heading', { level: 2 });
      const link = screen.getByRole('link', { name: 'Open Long Resume Title' });

      expect(heading.className.split(/\s+/)).not.toContain('truncate');
      expect(link.className.split(/\s+/)).toContain('truncate');
      view.unmount();
    }
  });

  it('stops contextmenu propagation inside open menu so it does not reposition, and clamps extreme coordinates to viewport', () => {
    const draft = makeDraft({ id: 'draft-pos', title: 'Positioned Resume', templateSlug: null });
    renderCard(draft);
    const article = screen.getByRole('article');

    fireEvent.contextMenu(article, { clientX: 120, clientY: 160 });
    const menu = screen.getByRole('menu', { name: 'Actions for Positioned Resume' });
    const initialLeft = menu.style.left;
    const initialTop = menu.style.top;

    const innerCtx = new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: 360,
      clientY: 380,
    });
    fireEvent(menu, innerCtx);
    expect(innerCtx.defaultPrevented).toBe(true);
    expect(menu.style.left).toBe(initialLeft);
    expect(menu.style.top).toBe(initialTop);

    // Extreme coordinates clamp inside window.innerWidth / window.innerHeight
    fireEvent.contextMenu(article, { clientX: 9999, clientY: 9999 });
    const clampedMenu = screen.getByRole('menu', { name: 'Actions for Positioned Resume' });
    const leftPx = Number.parseFloat(clampedMenu.style.left);
    const topPx = Number.parseFloat(clampedMenu.style.top);
    expect(leftPx).toBeGreaterThanOrEqual(8);
    expect(leftPx).toBeLessThan(window.innerWidth);
    expect(topPx).toBeGreaterThanOrEqual(8);
    expect(topPx).toBeLessThan(window.innerHeight);
  });

  it('restores focus to the opener on Tab and Duplicate menu actions', async () => {
    const user = userEvent.setup();
    const draft = makeDraft({ id: 'draft-focus', title: 'Focus Resume', templateSlug: null });
    const { onDuplicate } = renderCard(draft);
    const moreButton = screen.getByRole('button', { name: 'More actions for Focus Resume' });
    const cardLink = screen.getByRole('link', { name: 'Open Focus Resume' });
    const article = screen.getByRole('article');

    // Tab closes menu and restores focus to More actions button
    await user.click(moreButton);
    expect(screen.getByRole('menu')).toBeTruthy();
    await user.keyboard('{Tab}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(moreButton);

    // Duplicate closes menu and restores focus to More actions button
    await user.click(moreButton);
    await user.click(screen.getByRole('menuitem', { name: 'Duplicate' }));
    expect(onDuplicate).toHaveBeenCalledWith('draft-focus');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(moreButton);

    // When opened via card contextmenu, Tab and Duplicate restore focus to card link
    fireEvent.contextMenu(article, { clientX: 100, clientY: 100 });
    await user.keyboard('{Tab}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(cardLink);

    fireEvent.contextMenu(article, { clientX: 100, clientY: 100 });
    await user.click(screen.getByRole('menuitem', { name: 'Duplicate' }));
    expect(document.activeElement).toBe(cardLink);
  });

  it('recovers safely when localStorage throws in readDashboardViewMode and writeDashboardViewMode', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });

    expect(readDashboardViewMode()).toBe('grid');
    expect(() => writeDashboardViewMode('list')).not.toThrow();
  });
});
