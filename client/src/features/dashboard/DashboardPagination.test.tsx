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
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetBuilderSyncForAuthChange } from '../builder/hooks/useBuilderSync';
import { useCvBuilderStore } from '../builder/store/cvBuilderStore';
import { createNewDraft, type StudioCvDraft } from '../builder/store/types';
import { DashboardPage } from './DashboardPage';
import {
  DASHBOARD_PAGE_SIZE,
  DashboardPagination,
  formatShowingLabel,
  paginateItems,
} from './DashboardPagination';

const SIGNED_IN_USER: UserProfile = {
  id: 'user-pag-1',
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

const RESUME_NAMES = [
  'Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot',
  'Golf', 'Hotel', 'India', 'Juliet', 'Kilo', 'Lima', 'Mike',
  'November', 'Oscar', 'Papa', 'Quebec', 'Romeo', 'Sierra',
] as const;

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const parseUrl = (input: RequestInfo | URL): URL =>
  new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, 'http://localhost');

function makeServerCvs(count: number): CvDocument[] {
  return Array.from({ length: count }, (_, idx) => {
    const day = String(idx + 1).padStart(2, '0');
    const name = RESUME_NAMES[idx] ?? `Resume ${day}`;
    return {
      id: `cv-${day}`,
      userId: SIGNED_IN_USER.id,
      title: `${name} Resume`,
      templateSlug: null,
      design: createDefaultCvDesign(),
      content: createEmptyCvContent(),
      isPublic: false,
      shareSlug: null,
      createdAt: `2026-04-${day}T09:00:00.000Z`,
      updatedAt: `2026-04-${day}T12:00:00.000Z`,
    };
  });
}

function makeLocalDrafts(count: number): StudioCvDraft[] {
  return Array.from({ length: count }, (_, idx) => {
    const day = String(idx + 1).padStart(2, '0');
    return {
      ...createNewDraft(`Guest Draft ${day}`),
      id: `local-${day}`,
      isServerBacked: false,
      templateSlug: null,
      updatedAt: `2026-04-${day}T12:00:00.000Z`,
    };
  });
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

const getCardTitles = () =>
  screen.getAllByRole('heading', { level: 2 }).map((el) => el.textContent?.trim());

const getPaginationNav = () => screen.getByRole('navigation', { name: 'Resume pagination' });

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

describe('TC-UI-020 — Dashboard pagination (signed-in, guest, and helpers)', () => {
  it('paginates 19 signed-in resumes across 3 pages (9, 9, 1), clamps on last-page delete, and resets on search and sort', async () => {
    const user = userEvent.setup();
    let serverDocs = makeServerCvs(19);

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === '/api/v1/health') return jsonResponse({ success: true, data: { status: 'ok' } });
      if (url.pathname === '/api/v1/auth/me') return jsonResponse({ success: true, data: { user: SIGNED_IN_USER } });
      if (url.pathname === '/api/v1/users/me') return jsonResponse({ success: true, data: QUOTA_SUMMARY });
      if (url.pathname === '/api/v1/cvs' && method === 'GET') return jsonResponse({ success: true, data: serverDocs });
      if (url.pathname.startsWith('/api/v1/cvs/') && method === 'DELETE') {
        const deletedId = decodeURIComponent(url.pathname.replace('/api/v1/cvs/', ''));
        serverDocs = serverDocs.filter((doc) => doc.id !== deletedId);
        return jsonResponse({ success: true, data: { deleted: true, id: deletedId } });
      }
      return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    renderDashboard();
    await screen.findByText('Sierra Resume');

    expect(screen.getAllByRole('article')).toHaveLength(9);
    expect(getCardTitles()).toEqual([
      'Sierra Resume', 'Romeo Resume', 'Quebec Resume',
      'Papa Resume', 'Oscar Resume', 'November Resume',
      'Mike Resume', 'Lima Resume', 'Kilo Resume',
    ]);
    expect(screen.getByText('Showing 1–9 of 19')).toBeTruthy();

    const nav = getPaginationNav();
    expect((within(nav).getByRole('button', { name: 'Previous' }) as HTMLButtonElement).disabled).toBe(true);
    expect(within(nav).getByRole('button', { name: 'Page 1' }).getAttribute('aria-current')).toBe('page');

    await user.click(within(nav).getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(screen.getByText('Showing 10–18 of 19')).toBeTruthy());
    expect(screen.getAllByRole('article')).toHaveLength(9);
    expect(getCardTitles()).toEqual([
      'Juliet Resume', 'India Resume', 'Hotel Resume',
      'Golf Resume', 'Foxtrot Resume', 'Echo Resume',
      'Delta Resume', 'Charlie Resume', 'Bravo Resume',
    ]);
    expect(within(nav).getByRole('button', { name: 'Page 2' }).getAttribute('aria-current')).toBe('page');

    // Backward navigation via Previous button returns cleanly to Page 1
    await user.click(within(nav).getByRole('button', { name: 'Previous' }));
    await waitFor(() => expect(screen.getByText('Showing 1–9 of 19')).toBeTruthy());
    expect(screen.getAllByRole('article')).toHaveLength(9);
    expect(getCardTitles()).toEqual([
      'Sierra Resume', 'Romeo Resume', 'Quebec Resume',
      'Papa Resume', 'Oscar Resume', 'November Resume',
      'Mike Resume', 'Lima Resume', 'Kilo Resume',
    ]);
    expect((within(nav).getByRole('button', { name: 'Previous' }) as HTMLButtonElement).disabled).toBe(true);
    expect(within(nav).getByRole('button', { name: 'Page 1' }).getAttribute('aria-current')).toBe('page');

    await user.click(within(nav).getByRole('button', { name: 'Page 3' }));
    await waitFor(() => expect(screen.getByText('Showing 19–19 of 19')).toBeTruthy());
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(getCardTitles()).toEqual(['Alpha Resume']);
    expect((within(nav).getByRole('button', { name: 'Next' }) as HTMLButtonElement).disabled).toBe(true);
    expect(within(nav).getByRole('button', { name: 'Page 3' }).getAttribute('aria-current')).toBe('page');

    // Delete sole resume on Page 3 -> clamps to Page 2 with 9 cards and zero empty state
    await user.click(screen.getByRole('button', { name: 'More actions for Alpha Resume' }));
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(screen.getByText('Showing 10–18 of 18')).toBeTruthy());
    expect(screen.getAllByRole('article')).toHaveLength(9);
    expect(getCardTitles()).toEqual([
      'Juliet Resume', 'India Resume', 'Hotel Resume',
      'Golf Resume', 'Foxtrot Resume', 'Echo Resume',
      'Delta Resume', 'Charlie Resume', 'Bravo Resume',
    ]);
    expect(within(getPaginationNav()).getByRole('button', { name: 'Page 2' }).getAttribute('aria-current')).toBe('page');
    expect(screen.queryByText(/No resumes yet|No matching resumes/i)).toBeNull();

    // Search while on Page 2 -> resets to Page 1 and hides pagination nav (<= 9 items)
    const searchInput = screen.getByLabelText('Search resumes');
    await user.type(searchInput, 'Kilo');
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(1));
    expect(getCardTitles()).toEqual(['Kilo Resume']);
    expect(screen.getByText('Showing 1 of 18')).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Resume pagination' })).toBeNull();

    // Clear search -> back on Page 1
    await user.clear(searchInput);
    await waitFor(() => expect(screen.getByText('Showing 1–9 of 18')).toBeTruthy());
    expect(within(getPaginationNav()).getByRole('button', { name: 'Page 1' }).getAttribute('aria-current')).toBe('page');

    // Navigate to Page 2, then sort by title -> resets cleanly to Page 1
    await user.click(within(getPaginationNav()).getByRole('button', { name: 'Page 2' }));
    await waitFor(() => expect(screen.getByText('Showing 10–18 of 18')).toBeTruthy());

    await user.selectOptions(screen.getByLabelText('Sort resumes'), 'title');
    await waitFor(() => expect(screen.getByText('Showing 1–9 of 18')).toBeTruthy());
    expect(within(getPaginationNav()).getByRole('button', { name: 'Page 1' }).getAttribute('aria-current')).toBe('page');
    expect(getCardTitles()).toEqual([
      'Bravo Resume', 'Charlie Resume', 'Delta Resume',
      'Echo Resume', 'Foxtrot Resume', 'Golf Resume',
      'Hotel Resume', 'India Resume', 'Juliet Resume',
    ]);
  });

  it('paginates 10 local drafts in guest mode and hides pagination when 9 or fewer drafts exist', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = parseUrl(input);
      if (url.pathname === '/api/v1/health') return jsonResponse({ success: true, data: { status: 'ok' } });
      return jsonResponse({ success: false, error: { code: 'UNAUTHORIZED', message: 'Guest' } }, 401);
    });

    const tenDrafts = makeLocalDrafts(10);
    useCvBuilderStore.setState({ drafts: tenDrafts, activeDraftId: tenDrafts[0]?.id ?? '', syncStatus: 'local' });

    renderDashboard();
    await screen.findByText('Guest Draft 10');

    expect(screen.getAllByRole('article')).toHaveLength(9);
    expect(screen.getByText('Showing 1–9 of 10')).toBeTruthy();
    const nav = getPaginationNav();
    expect(within(nav).getByRole('button', { name: 'Page 1' }).getAttribute('aria-current')).toBe('page');

    await user.click(within(nav).getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(screen.getByText('Showing 10–10 of 10')).toBeTruthy());
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(getCardTitles()).toEqual(['Guest Draft 01']);

    await user.click(screen.getByRole('button', { name: 'More actions for Guest Draft 01' }));
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(screen.queryByRole('navigation', { name: 'Resume pagination' })).toBeNull());
    expect(screen.getAllByRole('article')).toHaveLength(9);
    expect(screen.getByText('Showing 9 of 9')).toBeTruthy();
  });

  it('handles paginateItems and formatShowingLabel edge cases and renders compact ellipsis windows when totalPages > 7', () => {
    expect(DASHBOARD_PAGE_SIZE).toBe(9);

    expect(paginateItems([], 1)).toEqual({
      totalItems: 0, totalPages: 1, safePage: 1, rangeStart: 0, rangeEnd: 0, pageItems: [],
    });

    const items = Array.from({ length: 19 }, (_, idx) => idx + 1);
    expect(paginateItems(items, 0)).toMatchObject({
      safePage: 1, totalPages: 3, rangeStart: 1, rangeEnd: 9, pageItems: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    });
    expect(paginateItems(items, -1)).toMatchObject({ safePage: 1, rangeStart: 1, rangeEnd: 9 });
    expect(paginateItems(items, 99)).toMatchObject({ safePage: 3, rangeStart: 19, rangeEnd: 19, pageItems: [19] });

    expect(formatShowingLabel(0, 18, 0, 0, 1)).toBe('Showing 0 of 18');
    expect(formatShowingLabel(4, 18, 1, 4, 1)).toBe('Showing 4 of 18');
    expect(formatShowingLabel(19, 19, 10, 18, 3)).toBe('Showing 10–18 of 19');

    const { container, rerender } = render(
      <DashboardPagination
        currentPage={5}
        totalPages={10}
        totalItems={90}
        rangeStart={37}
        rangeEnd={45}
        onPageChange={vi.fn()}
      />,
    );

    const nav = getPaginationNav();
    const pageLabels = within(nav)
      .getAllByRole('button', { name: /^Page \d+$/ })
      .map((btn) => btn.textContent?.trim());
    expect(pageLabels).toEqual(['1', '4', '5', '6', '10']);
    expect(within(nav).getByRole('button', { name: 'Page 5' }).getAttribute('aria-current')).toBe('page');
    expect(Array.from(container.querySelectorAll('span')).filter((el) => el.textContent === '…')).toHaveLength(2);

    rerender(
      <DashboardPagination
        currentPage={1}
        totalPages={1}
        totalItems={4}
        rangeStart={1}
        rangeEnd={4}
        onPageChange={vi.fn()}
      />,
    );
    expect(screen.queryByRole('navigation', { name: 'Resume pagination' })).toBeNull();
  });
});
