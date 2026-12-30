// @vitest-environment jsdom
import type { TemplateBundle, UserProfile } from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import toast from 'react-hot-toast';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginPage } from '../../auth/LoginPage';
import { AUTH_QUERY_KEY } from '../../auth/useAuth';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import { SECTION_META_LIST } from '../store/sectionMeta';
import { createNewDraft } from '../store/types';
import { BuilderPage } from './BuilderPage';

const SAMPLE_USER: UserProfile = {
  id: 'user-1', name: 'Jordan Lee', email: 'jordan@nexcv.dev', plan: 'free', role: 'user',
  isSuspended: false, avatarUrl: null, createdAt: '2026-04-01T00:00:00.000Z', updatedAt: '2026-04-01T00:00:00.000Z',
};

const SAMPLE_BUNDLE: TemplateBundle = {
  id: 'tpl-1', slug: 'classic-minimal', name: 'Classic Minimal', description: 'Clean single-column ATS template.',
  category: 'ats', tier: 'free', version: '1.2.0', previewImageUrl: null, tags: ['ats'], isActive: true,
  defaultDesign: { accentColor: '#1D4ED8', fontFamily: 'Inter', fontScale: 1, lineHeight: 1.45, sectionGap: 16 },
  createdAt: '2026-04-01T00:00:00.000Z', updatedAt: '2026-04-01T00:00:00.000Z',
  html: '<article><h1>{{personal.fullName}}</h1></article>', css: 'article { color: var(--accent); }',
};

function createJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function mockBuilderFetch() {
  const { html: _html, css: _css, ...meta } = SAMPLE_BUNDLE;
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(raw, 'http://localhost');
    if (url.pathname === '/api/v1/templates') return createJsonResponse({ success: true, data: [meta] });
    if (url.pathname === `/api/v1/templates/${SAMPLE_BUNDLE.slug}`) return createJsonResponse({ success: true, data: SAMPLE_BUNDLE });
    return createJsonResponse({ success: false, error: { code: 'UNAUTHORIZED', message: 'Unauthenticated' } }, 401);
  });
}

function renderBuilderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  queryClient.setQueryData(AUTH_QUERY_KEY, null);
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/builder']}>
        <Routes>
          <Route path="/builder" element={<BuilderPage />} />
          <Route path="/builder/:id" element={<BuilderPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  const freshDraft = createNewDraft('Software Engineer Resume');
  useCvBuilderStore.setState({
    drafts: [freshDraft], activeDraftId: freshDraft.id, activeSection: 'personal', activeTab: 'content',
    previewZoom: 0.75, activeTemplateBundle: null, syncStatus: 'local', lastSavedAt: null, editRevision: 0,
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('BuilderPage — 3-tab workspace (Content | Templates | Design)', () => {
  it('TC-UI-022: renders strictly one workspace mode tablist with ARIA roles and supports ArrowRight, ArrowLeft, Home, and End navigation', async () => {
    const user = userEvent.setup();
    mockBuilderFetch();

    renderBuilderPage();

    const tablists = screen.getAllByRole('tablist', { name: 'Builder workspace mode' });
    expect(tablists).toHaveLength(1);
    const tablist = tablists[0]!;
    const contentTab = within(tablist).getByRole('tab', { name: 'Content' });
    const templatesTab = within(tablist).getByRole('tab', { name: 'Templates' });
    const designTab = within(tablist).getByRole('tab', { name: 'Design' });

    expect(contentTab.getAttribute('aria-selected')).toBe('true');
    expect(templatesTab.getAttribute('aria-selected')).toBe('false');
    expect(designTab.getAttribute('aria-selected')).toBe('false');

    const initialPanel = screen.getByRole('tabpanel');
    expect(contentTab.getAttribute('aria-controls')).toBe(initialPanel.id);
    expect(templatesTab.getAttribute('aria-controls')).toBeNull();
    expect(designTab.getAttribute('aria-controls')).toBeNull();
    expect(initialPanel.getAttribute('aria-labelledby')).toBe(contentTab.id);

    contentTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(templatesTab);
    expect(templatesTab.getAttribute('aria-selected')).toBe('true');
    expect(contentTab.getAttribute('aria-controls')).toBeNull();
    expect(templatesTab.getAttribute('aria-controls')).not.toBeNull();
    expect(useCvBuilderStore.getState().activeTab).toBe('templates');

    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(designTab);
    expect(designTab.getAttribute('aria-selected')).toBe('true');
    expect(useCvBuilderStore.getState().activeTab).toBe('design');

    await user.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(templatesTab);
    expect(templatesTab.getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{End}');
    expect(document.activeElement).toBe(designTab);
    expect(designTab.getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(contentTab);
    expect(contentTab.getAttribute('aria-selected')).toBe('true');
  });

  it('shows the Resume sections rail and active section form on the Content tab without the old 2-button toggle', async () => {
    const user = userEvent.setup();
    mockBuilderFetch();

    renderBuilderPage();

    const sectionRail = screen.getByRole('complementary', { name: 'Resume sections' });
    expect(sectionRail).not.toBeNull();
    expect(within(sectionRail).queryByRole('button', { name: 'Content' })).toBeNull();
    expect(within(sectionRail).queryByRole('button', { name: 'Design' })).toBeNull();

    expect(screen.getByRole('heading', { name: 'Personal details' })).not.toBeNull();

    await user.click(within(sectionRail).getByRole('button', { name: 'Summary' }));
    expect(screen.getByRole('heading', { name: 'Professional summary' })).not.toBeNull();
  });

  it('hides the Resume sections rail and renders the dedicated TemplatePicker gallery on the Templates tab', async () => {
    const user = userEvent.setup();
    mockBuilderFetch();

    renderBuilderPage();

    const tablist = screen.getByRole('tablist', { name: 'Builder workspace mode' });
    await user.click(within(tablist).getByRole('tab', { name: 'Templates' }));

    expect(screen.queryByRole('complementary', { name: 'Resume sections' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Templates' })).not.toBeNull();
    expect(await screen.findByRole('button', { name: /Classic Minimal/i })).not.toBeNull();
  });

  it('hides the Resume sections rail on Design, shows focused design controls and Active template strip without TemplatePicker, and navigates to Templates on Change template click', async () => {
    const user = userEvent.setup();
    mockBuilderFetch();

    useCvBuilderStore.getState().setTemplateSlug(SAMPLE_BUNDLE.slug);
    useCvBuilderStore.getState().setActiveTemplateBundle({
      slug: SAMPLE_BUNDLE.slug,
      name: SAMPLE_BUNDLE.name,
      html: SAMPLE_BUNDLE.html,
      css: SAMPLE_BUNDLE.css,
      version: SAMPLE_BUNDLE.version,
    });

    renderBuilderPage();

    const tablist = screen.getByRole('tablist', { name: 'Builder workspace mode' });
    await user.click(within(tablist).getByRole('tab', { name: 'Design' }));

    expect(screen.queryByRole('complementary', { name: 'Resume sections' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Design & layout' })).not.toBeNull();
    expect(screen.getByText('Accent color')).not.toBeNull();
    const cobaltSwatch = screen.getByRole('button', { name: 'Set accent color to Cobalt' });
    const violetSwatch = screen.getByRole('button', { name: 'Set accent color to Studio Violet' });
    expect(cobaltSwatch.getAttribute('aria-pressed')).toBe('true');
    expect(violetSwatch.getAttribute('aria-pressed')).toBe('false');
    await user.click(violetSwatch);
    expect(violetSwatch.getAttribute('aria-pressed')).toBe('true');
    expect(cobaltSwatch.getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByLabelText('Typeface')).not.toBeNull();
    expect(screen.getByLabelText('Font scale')).not.toBeNull();
    expect(screen.getByLabelText('Line height')).not.toBeNull();
    expect(screen.getByLabelText('Section spacing')).not.toBeNull();

    // TemplatePicker gallery must NOT be rendered inside DesignPanel
    expect(screen.queryByRole('tablist', { name: 'Filter templates by category' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Templates' })).toBeNull();

    // Active template summary strip shows active template name, version, and Change template CTA
    const activeTemplateStrip = screen.getByRole('region', { name: 'Active template' });
    expect(activeTemplateStrip.textContent).toContain('Classic Minimal');
    expect(activeTemplateStrip.textContent).toContain('v1.2.0');

    await user.click(within(activeTemplateStrip).getByRole('button', { name: 'Change template' }));

    await waitFor(() => {
      expect(useCvBuilderStore.getState().activeTab).toBe('templates');
      expect(within(tablist).getByRole('tab', { name: 'Templates' }).getAttribute('aria-selected')).toBe('true');
      expect(screen.getByRole('heading', { name: 'Templates' })).not.toBeNull();
    });
  });

  it('shows Standard layout in Active template strip when no dynamic template is active', async () => {
    const user = userEvent.setup();
    mockBuilderFetch();

    renderBuilderPage();

    const tablist = screen.getByRole('tablist', { name: 'Builder workspace mode' });
    await user.click(within(tablist).getByRole('tab', { name: 'Design' }));

    const activeTemplateStrip = screen.getByRole('region', { name: 'Active template' });
    expect(activeTemplateStrip.textContent).toContain('Standard layout');
    expect(activeTemplateStrip.textContent).not.toContain('Studio wireframe');
  });

  it('TC-UI-023: updates Resume strength meter live from 0% to 100%, hides decorative count badges from AT, and steps sequentially via Previous/Next', async () => {
    const user = userEvent.setup();
    mockBuilderFetch();

    renderBuilderPage();

    const sectionRail = screen.getByRole('complementary', { name: 'Resume sections' });
    const progressbar = within(sectionRail).getByRole('progressbar', { name: 'Resume strength' });
    expect(progressbar.getAttribute('aria-valuemin')).toBe('0');
    expect(progressbar.getAttribute('aria-valuemax')).toBe('100');
    expect(progressbar.getAttribute('aria-valuenow')).toBe('0');
    expect(within(sectionRail).getByText('0%')).not.toBeNull();
    expect(within(sectionRail).getByText('0 of 5 core sections filled')).not.toBeNull();

    // Populate personal name + email via real inputs -> 20%
    await user.type(screen.getByLabelText(/Full name/i), 'Jordan Lee');
    expect(progressbar.getAttribute('aria-valuenow')).toBe('0');
    await user.type(screen.getByLabelText(/Email/i), 'jordan@nexcv.dev');
    expect(progressbar.getAttribute('aria-valuenow')).toBe('20');
    expect(within(sectionRail).getByText('20%')).not.toBeNull();

    // Populate remaining 4 core sections -> 40%, 60%, 80%, 100%
    act(() => {
      useCvBuilderStore.getState().updateSummary('Staff engineer focused on resilient web apps.');
    });
    expect(progressbar.getAttribute('aria-valuenow')).toBe('40');

    act(() => {
      useCvBuilderStore.getState().setExperience([{
        id: 'exp-1', company: 'NexCV', role: 'Staff Engineer', location: 'Remote',
        startDate: '2023-01', endDate: '', current: true, summary: '', highlights: ['Led builder redesign'],
      }]);
    });
    expect(progressbar.getAttribute('aria-valuenow')).toBe('60');

    act(() => {
      useCvBuilderStore.getState().setEducation([{
        id: 'edu-1', institution: 'State University', degree: 'B.S.', fieldOfStudy: 'Computer Science',
        location: 'Boston, MA', startDate: '2016', endDate: '2020', gpa: '', highlights: [],
      }]);
    });
    expect(progressbar.getAttribute('aria-valuenow')).toBe('80');

    act(() => {
      useCvBuilderStore.getState().setSkills([{ id: 'sk-1', category: 'Frontend', items: ['React', 'TypeScript'] }]);
    });
    expect(progressbar.getAttribute('aria-valuenow')).toBe('100');
    expect(within(sectionRail).getByText('100%')).not.toBeNull();
    expect(within(sectionRail).getByText('All 5 core sections filled')).not.toBeNull();

    // Mobile section rail labels stay accessible via sr-only sm:not-sr-only, and decorative count badges carry aria-hidden="true"
    const personalBtn = within(sectionRail).getByRole('button', { name: 'Personal' });
    expect(within(personalBtn).getByText('Personal').className).toContain('sr-only sm:not-sr-only');
    const countBadge = within(personalBtn).getByText('2');
    expect(countBadge.closest('[aria-hidden="true"]')).not.toBeNull();

    // Previous/Next sequential navigation from personal (1 / 9) to references (9 / 9) and back
    const prevBtn = screen.getByRole('button', { name: 'Previous' }) as HTMLButtonElement;
    expect(prevBtn.disabled).toBe(true);
    expect(screen.getByText(`1 / ${SECTION_META_LIST.length}`)).not.toBeNull();

    for (let i = 0; i < SECTION_META_LIST.length - 1; i++) {
      const currentMeta = SECTION_META_LIST[i]!;
      const nextMeta = SECTION_META_LIST[i + 1]!;
      expect(
        within(sectionRail).getByRole('button', { name: currentMeta.shortLabel }).getAttribute('aria-current'),
      ).toBe('step');
      const nextBtn = screen.getByRole('button', { name: `Next: ${nextMeta.shortLabel}` }) as HTMLButtonElement;
      expect(nextBtn.disabled).toBe(false);
      await user.click(nextBtn);
      expect(screen.getByText(`${i + 2} / ${SECTION_META_LIST.length}`)).not.toBeNull();
    }

    const doneBtn = screen.getByRole('button', { name: 'Done' }) as HTMLButtonElement;
    expect(doneBtn.disabled).toBe(true);
    expect(prevBtn.disabled).toBe(false);
    expect(
      within(sectionRail).getByRole('button', { name: 'References' }).getAttribute('aria-current'),
    ).toBe('step');

    await user.click(prevBtn);
    expect(screen.getByText(`8 / ${SECTION_META_LIST.length}`)).not.toBeNull();
    expect(
      within(sectionRail).getByRole('button', { name: 'Languages' }).getAttribute('aria-current'),
    ).toBe('step');
    expect((screen.getByRole('button', { name: 'Next: References' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('TC-GSB-014: guest edits draft, clicks Sign in to download, signs in via /login?returnTo=%2Fbuilder, returns to /builder with draft intact, and opens PDF export modal', async () => {
    const user = userEvent.setup();
    vi.spyOn(toast, 'success').mockImplementation(() => 'toast-id');

    let signedIn = false;
    const { html: _html, css: _css, ...meta } = SAMPLE_BUNDLE;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const url = new URL(raw, 'http://localhost');
      if (url.pathname === '/api/v1/templates') return createJsonResponse({ success: true, data: [meta] });
      if (url.pathname === `/api/v1/templates/${SAMPLE_BUNDLE.slug}`) return createJsonResponse({ success: true, data: SAMPLE_BUNDLE });
      if (url.pathname === '/api/v1/auth/login') { signedIn = true; return createJsonResponse({ success: true, data: { user: SAMPLE_USER } }); }
      if (url.pathname === '/api/v1/auth/me') {
        return signedIn
          ? createJsonResponse({ success: true, data: { user: SAMPLE_USER } })
          : createJsonResponse({ success: false, error: { code: 'UNAUTHORIZED', message: 'Unauthenticated' } }, 401);
      }
      return createJsonResponse({ success: true, data: [] });
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
    });
    queryClient.setQueryData(AUTH_QUERY_KEY, null);

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/builder']}>
          <Routes>
            <Route path="/builder" element={<BuilderPage />} />
            <Route path="/builder/:id" element={<BuilderPage />} />
            <Route path="/login" element={<LoginPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    // 1. Guest edits draft title and full name
    const titleInput = screen.getByLabelText('Resume title') as HTMLInputElement;
    await user.clear(titleInput);
    await user.type(titleInput, 'Staff Frontend Engineer CV');

    const fullNameInput = screen.getByLabelText(/Full name/i) as HTMLInputElement;
    await user.clear(fullNameInput);
    await user.type(fullNameInput, 'Jordan Lee');

    // Verify guest download CTA link & mobile/focus accessibility classes
    const guestCta = screen.getByRole('link', { name: 'Sign in to download' });
    expect(guestCta.getAttribute('href')).toBe('/login?returnTo=%2Fbuilder');
    expect(guestCta.className).toContain('whitespace-nowrap');
    expect(guestCta.className).toContain('focus-visible:outline-2');
    expect(within(guestCta).getByText('Sign in to download').className).toContain(
      'sr-only sm:not-sr-only',
    );

    // 2. Click Sign in to download -> lands on /login?returnTo=%2Fbuilder
    await user.click(guestCta);
    expect(screen.getByRole('heading', { name: 'Sign in to NexCV' })).not.toBeNull();
    expect(screen.getByRole('link', { name: 'Create an account' }).getAttribute('href')).toBe(
      '/register?returnTo=%2Fbuilder',
    );

    // 3. Sign in -> returns to /builder with edited draft intact
    await user.type(screen.getByLabelText(/Email address/i), 'jordan@nexcv.dev');
    await user.type(screen.getByLabelText(/Password/i), 'StrongPass123!');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect((screen.getByLabelText('Resume title') as HTMLInputElement).value).toBe(
        'Staff Frontend Engineer CV',
      );
    });
    expect((screen.getByLabelText(/Full name/i) as HTMLInputElement).value).toBe('Jordan Lee');
    expect(screen.getByText('Saved locally')).not.toBeNull();
    expect(screen.queryByRole('link', { name: 'Sign in to download' })).toBeNull();

    // 4. Signed-in Download PDF CTA is enabled, accessible, and opens export modal
    const downloadBtn = screen.getByRole('button', { name: 'Download PDF' }) as HTMLButtonElement;
    expect(downloadBtn.disabled).toBe(false);
    expect(downloadBtn.className).toContain('whitespace-nowrap');
    expect(downloadBtn.className).toContain('focus-visible:outline-2');
    expect(within(downloadBtn).getByText('Download PDF').className).toContain(
      'sr-only sm:not-sr-only',
    );

    await user.click(downloadBtn);
    const pdfDialog = screen.getByRole('dialog', { name: 'PDF export' });
    expect(pdfDialog).not.toBeNull();
    expect(pdfDialog.textContent).not.toMatch(/Puppeteer|Phase|@nexcv\/shared/i);
  });
});
