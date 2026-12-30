// @vitest-environment jsdom
import { PLAN_MONTHLY_LIMITS, type AdminStatsResponse } from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminDashboardPage } from './AdminDashboardPage';

const SAMPLE_STATS: AdminStatsResponse = {
  users: {
    total: 120,
    active: 112,
    suspended: 8,
    admins: 3,
    freePlan: 90,
    proPlan: 30,
  },
  cvs: {
    total: 360,
  },
  templates: {
    total: 9,
    active: 7,
    inactive: 2,
  },
  monthlyUsage: {
    monthKey: '2026-04',
    pdfExportCount: 150,
    aiSummaryCount: 30,
    aiBulletsCount: 20,
  },
  recentSignups: [
    {
      id: 'u-1',
      name: 'Maya Patel',
      email: 'maya@example.com',
      plan: 'pro',
      role: 'user',
      isSuspended: false,
      createdAt: '2026-04-12T10:30:00.000Z',
    },
    {
      id: 'u-2',
      name: 'Liam Carter',
      email: 'liam@example.com',
      plan: 'free',
      role: 'user',
      isSuspended: true,
      createdAt: '2026-04-10T08:15:00.000Z',
    },
  ],
};

function createJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderDashboardPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/admin/templates" element={<h1>Template Studio Screen</h1>} />
          <Route path="/admin/users" element={<h1>User Directory Screen</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('AdminDashboardPage (TC-ADM-003, TC-ADM-024)', () => {
  it('renders a loading skeleton while the stats query is pending', async () => {
    let releaseStats!: (response: Response) => void;
    const pendingStats = new Promise<Response>((resolve) => {
      releaseStats = resolve;
    });

    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(pendingStats);

    try {
      renderDashboardPage();

      const status = screen.getByRole('status', { name: 'Loading platform overview' });
      expect(status).not.toBeNull();
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.queryByLabelText('Platform key metrics')).toBeNull();
    } finally {
      releaseStats(createJsonResponse({ success: true, data: SAMPLE_STATS }));
      await pendingStats;
    }
  });

  it('shows error fallback on 500 failure and recovers when Retry is clicked', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        createJsonResponse(
          {
            success: false,
            error: {
              code: 'INTERNAL_SERVER_ERROR',
              message: 'Stats aggregation failed',
            },
          },
          500,
        ),
      )
      .mockResolvedValueOnce(createJsonResponse({ success: true, data: SAMPLE_STATS }));

    renderDashboardPage();

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Unable to load platform overview');
    expect(alert.textContent).toContain('Stats aggregation failed');

    const retryButton = within(alert).getByRole('button', { name: /retry/i });
    await user.click(retryButton);

    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.getByLabelText('Platform key metrics')).not.toBeNull();
    });

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(String(fetchSpy.mock.calls[0]?.[0])).toContain('/api/v1/admin/stats');
    expect(screen.getByLabelText('Platform key metrics').textContent).toContain('120');
  });

  it('renders safe fallback copy instead of raw TypeError or non-JSON 502 error text', async () => {
    const safeFallback =
      'Unable to reach the admin metrics endpoint. Check your connection and try again.';

    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));
    renderDashboardPage();

    const networkAlert = await screen.findByRole('alert');
    expect(networkAlert.textContent).toContain(safeFallback);
    expect(networkAlert.textContent).not.toMatch(/failed to fetch/i);

    cleanup();

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('<html>502 Bad Gateway</html>', {
        status: 502,
        headers: { 'Content-Type': 'text/html' },
      }),
    );
    renderDashboardPage();

    const gatewayAlert = await screen.findByRole('alert');
    expect(gatewayAlert.textContent).toContain(safeFallback);
    expect(gatewayAlert.textContent).not.toContain('502');
    expect(gatewayAlert.textContent).not.toMatch(/bad gateway/i);
  });

  it('renders KPI metrics, monthly usage breakdown, recent signups, and working quick links', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      createJsonResponse({ success: true, data: SAMPLE_STATS }),
    );

    renderDashboardPage();

    const kpiSection = await screen.findByLabelText('Platform key metrics');
    expect(kpiSection.textContent).toContain('120');
    expect(kpiSection.textContent).toContain('112 active');
    expect(kpiSection.textContent).toContain('8 suspended');
    expect(kpiSection.textContent).toContain('25%');
    expect(kpiSection.textContent).toContain('Free 90');
    expect(kpiSection.textContent).toContain('Pro 30');
    expect(kpiSection.textContent).toContain('360');
    expect(kpiSection.textContent).toContain('3.0 average per user');
    expect(kpiSection.textContent).toContain('Templates');
    expect(kpiSection.textContent).toContain('9');
    expect(kpiSection.textContent).toContain('7 active');
    expect(kpiSection.textContent).toContain('2 inactive');

    const usageSection = screen.getByLabelText('Current-month usage breakdown');
    expect(usageSection.textContent).toContain('2026-04');
    expect(usageSection.textContent).toContain('200 total metered actions');

    const pdfRow = within(usageSection).getByText('PDF exports').parentElement;
    expect(pdfRow?.textContent).toContain('150');
    expect(pdfRow?.textContent).toContain('75%');

    const summaryRow = within(usageSection).getByText('AI summaries').parentElement;
    expect(summaryRow?.textContent).toContain('30');
    expect(summaryRow?.textContent).toContain('15%');

    const bulletsRow = within(usageSection).getByText('AI bullets').parentElement;
    expect(bulletsRow?.textContent).toContain('20');
    expect(bulletsRow?.textContent).toContain('10%');

    // TC-ADM-024: Free & Pro monthly limit reference cards sourced from PLAN_MONTHLY_LIMITS
    expect(PLAN_MONTHLY_LIMITS.free).toEqual({ pdfExports: 5, aiSummary: 10, aiBullets: 15 });
    expect(PLAN_MONTHLY_LIMITS.pro).toEqual({ pdfExports: 100, aiSummary: 200, aiBullets: 300 });
    const freeLimitsCard = within(usageSection).getByText('Free plan limits / mo').parentElement;
    expect(freeLimitsCard?.textContent).toContain(
      `${PLAN_MONTHLY_LIMITS.free.pdfExports} PDF / ${PLAN_MONTHLY_LIMITS.free.aiSummary} Summaries / ${PLAN_MONTHLY_LIMITS.free.aiBullets} Bullets`,
    );
    const proLimitsCard = within(usageSection).getByText('Pro plan limits / mo').parentElement;
    expect(proLimitsCard?.textContent).toContain(
      `${PLAN_MONTHLY_LIMITS.pro.pdfExports} PDF / ${PLAN_MONTHLY_LIMITS.pro.aiSummary} Summaries / ${PLAN_MONTHLY_LIMITS.pro.aiBullets} Bullets`,
    );

    const signupsSection = screen.getByLabelText('Recent signups');
    expect(signupsSection.textContent).toContain('2 latest');
    const rows = within(signupsSection).getAllByRole('row');
    expect(rows).toHaveLength(3); // 1 header row + 2 signup rows
    // TC-ADM-024: User monogram avatars in Recent Signups
    expect(within(rows[1]!).getByText('M').getAttribute('aria-hidden')).toBe('true');
    expect(rows[1]?.textContent).toContain('Maya Patel');
    expect(rows[1]?.textContent).toContain('maya@example.com');
    expect(rows[1]?.textContent).toContain('Pro');
    expect(rows[1]?.textContent).toContain('Active');
    expect(rows[1]?.textContent).toContain('Apr 12, 2026');
    expect(within(rows[2]!).getByText('L').getAttribute('aria-hidden')).toBe('true');
    expect(rows[2]?.textContent).toContain('Liam Carter');
    expect(rows[2]?.textContent).toContain('liam@example.com');
    expect(rows[2]?.textContent).toContain('Free');
    expect(rows[2]?.textContent).toContain('Suspended');
    expect(rows[2]?.textContent).toContain('Apr 10, 2026');

    const templatesLink = screen.getByRole('link', { name: /open template studio/i });
    const usersLink = screen.getByRole('link', { name: /manage users/i });
    expect(templatesLink.getAttribute('href')).toBe('/admin/templates');
    expect(usersLink.getAttribute('href')).toBe('/admin/users');

    await user.click(templatesLink);
    expect(await screen.findByText('Template Studio Screen')).not.toBeNull();
  });

  it('renders an empty state when recentSignups is empty', async () => {
    const user = userEvent.setup();
    const emptyStats: AdminStatsResponse = {
      ...SAMPLE_STATS,
      recentSignups: [],
    };

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      createJsonResponse({ success: true, data: emptyStats }),
    );

    renderDashboardPage();

    const signupsSection = await screen.findByLabelText('Recent signups');
    expect(signupsSection.textContent).toContain('0 latest');
    expect(signupsSection.textContent).toContain('No recent signups yet');
    expect(within(signupsSection).queryByRole('table')).toBeNull();

    const usersLink = screen.getByRole('link', { name: /manage users/i });
    expect(usersLink.getAttribute('href')).toBe('/admin/users');
    await user.click(usersLink);
    expect(await screen.findByText('User Directory Screen')).not.toBeNull();
  });
});
