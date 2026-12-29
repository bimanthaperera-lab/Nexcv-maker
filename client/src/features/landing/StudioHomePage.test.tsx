// @vitest-environment jsdom
import type { TemplateBundle, TemplateMetadata, UserProfile } from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StudioHomePage } from './StudioHomePage';

const AUTH_USER: UserProfile = {
  id: 'user-landing-1',
  name: 'Jordan Lee',
  email: 'jordan@nexcv.dev',
  plan: 'free',
  role: 'user',
  isSuspended: false,
  createdAt: '2026-04-01T10:00:00.000Z',
  updatedAt: '2026-04-01T10:00:00.000Z',
};

function makeBundle(
  overrides: Partial<TemplateBundle> & Pick<TemplateBundle, 'id' | 'slug' | 'name' | 'category'>,
): TemplateBundle {
  return {
    description: `${overrides.name} resume layout`,
    tier: 'free',
    version: '1.0.0',
    previewImageUrl: null,
    tags: [overrides.category],
    defaultDesign: {
      accentColor: '#2563EB',
      fontFamily: 'Inter',
      fontScale: 1,
      lineHeight: 1.45,
      sectionGap: 16,
    },
    isActive: true,
    createdAt: '2026-04-01T10:00:00.000Z',
    updatedAt: '2026-04-01T10:00:00.000Z',
    html: `<article data-template="${overrides.slug}"><h1>{{personal.fullName}}</h1><p>{{personal.headline}}</p></article>`,
    css: '.cv { color: #111827; }',
    ...overrides,
  };
}

const SEEDED_BUNDLES: TemplateBundle[] = [
  makeBundle({
    id: 'tpl-1',
    slug: 'classic-minimal',
    name: 'Classic Minimal',
    category: 'ats',
    defaultDesign: { accentColor: '#1E293B', fontFamily: 'Inter', fontScale: 1, lineHeight: 1.45, sectionGap: 16 },
  }),
  makeBundle({
    id: 'tpl-2',
    slug: 'compact-ats',
    name: 'Compact ATS',
    category: 'ats',
    defaultDesign: { accentColor: '#334155', fontFamily: 'Inter', fontScale: 0.96, lineHeight: 1.4, sectionGap: 14 },
  }),
  makeBundle({
    id: 'tpl-3',
    slug: 'modern-two-column',
    name: 'Modern Two-Column',
    category: 'modern',
    defaultDesign: { accentColor: '#2563EB', fontFamily: 'Plus Jakarta Sans', fontScale: 1, lineHeight: 1.45, sectionGap: 16 },
  }),
  makeBundle({
    id: 'tpl-4',
    slug: 'technical-clean',
    name: 'Technical Clean',
    category: 'tech',
    defaultDesign: { accentColor: '#0F766E', fontFamily: 'IBM Plex Sans', fontScale: 0.98, lineHeight: 1.4, sectionGap: 14 },
  }),
  makeBundle({
    id: 'tpl-5',
    slug: 'executive-serif',
    name: 'Executive Serif',
    category: 'executive',
    defaultDesign: { accentColor: '#7C2D12', fontFamily: 'Merriweather', fontScale: 1.02, lineHeight: 1.5, sectionGap: 18 },
  }),
];

function toMetadataList(bundles: readonly TemplateBundle[]): TemplateMetadata[] {
  return bundles.map(({ html: _html, css: _css, ...meta }) => meta);
}

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const parseUrl = (input: RequestInfo | URL): URL =>
  new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, 'http://localhost');

function mockLandingFetch(options: {
  user: UserProfile | null;
  bundles?: readonly TemplateBundle[];
  shouldFailList?: () => boolean;
}) {
  const bundles = options.bundles ?? SEEDED_BUNDLES;
  const bundleBySlug = new Map(bundles.map((b) => [b.slug, b]));

  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = parseUrl(input);
    if (url.pathname === '/api/v1/auth/me') {
      return options.user
        ? jsonResponse({ success: true, data: { user: options.user } })
        : jsonResponse({ success: false, error: { code: 'UNAUTHORIZED', message: 'Not signed in' } }, 401);
    }
    if (url.pathname === '/api/v1/templates') {
      if (options.shouldFailList?.()) {
        return jsonResponse(
          { success: false, error: { code: 'INTERNAL_ERROR', message: 'MongoDB replica set unreachable' } },
          500,
        );
      }
      return jsonResponse({ success: true, data: toMetadataList(bundles) });
    }
    if (url.pathname.startsWith('/api/v1/templates/')) {
      const slug = decodeURIComponent(url.pathname.slice('/api/v1/templates/'.length));
      const found = bundleBySlug.get(slug);
      return found
        ? jsonResponse({ success: true, data: found })
        : jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Template not found' } }, 404);
    }
    if (url.pathname.startsWith('/avatars/')) {
      return new Response(null, { status: 404 });
    }
    return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
  });
}

function renderHomePage(initialEntry = '/') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: 0 } },
  });
  return render(
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <StudioHomePage />
        </MemoryRouter>
      </QueryClientProvider>
    </MotionConfig>,
  );
}

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('StudioHomePage consumer storefront (TC-UI-001)', () => {
  it('renders Guest storefront with NexCV branding, editorial Hero showcase, workflow, spotlight, FAQ, bottom CTA, and footer with zero dev jargon', async () => {
    mockLandingFetch({ user: null });

    renderHomePage();

    const header = screen.getByRole('banner');
    const heroSection = screen.getByRole('heading', { level: 1 }).closest('section')!;
    const templatesSection = document.getElementById('templates')!;

    await waitFor(() => {
      expect(within(header).getByRole('link', { name: 'Sign in' })).toBeTruthy();
      expect(within(templatesSection).getAllByRole('article')).toHaveLength(SEEDED_BUNDLES.length);
    });

    // Official NexCV branding in header & footer
    const headerBrand = within(header).getByRole('link', { name: /Nex\s*CV/i });
    expect(headerBrand.getAttribute('href')).toBe('/');
    expect(headerBrand.textContent).toBe('NexCV');

    // Zero developer diagnostics, internal jargon, pricing copy, or guest-split clutter
    const pageText = document.body.textContent ?? '';
    expect(pageText).not.toMatch(/HealthStatusCard|Studio tokens|Platform architecture|Studio settings/i);
    expect(pageText).not.toMatch(/\b(MongoDB|MERN|Puppeteer|Multer|Gemini|Zod|Phase\s*1)\b/i);
    expect(pageText).not.toContain('@nexcv/shared');
    expect(pageText).not.toMatch(/upgrade to pro|pricing|subscribe|\$\d+/i);
    expect(pageText).not.toMatch(/Start as a guest/i);

    // Editorial dual-sheet A4 Hero showcase (no Hero template switcher or Use this template link)
    const avatar = within(heroSection).getByRole('img', { name: 'Elena Rostova portrait' });
    expect(avatar.getAttribute('src')).toBe('/hero-avatar.jpg');
    expect(within(heroSection).getByText('ELENA ROSTOVA')).toBeTruthy();
    expect(within(heroSection).queryByRole('group', { name: 'Preview resume template' })).toBeNull();
    expect(within(heroSection).queryByRole('link', { name: 'Use this template' })).toBeNull();
    expect(heroSection.querySelector('iframe')).toBeNull();

    // Role-aware Guest Hero CTAs
    expect(within(heroSection).getByRole('link', { name: 'Start building free' }).getAttribute('href')).toBe('/builder');
    expect(within(heroSection).getByRole('link', { name: 'Browse templates' }).getAttribute('href')).toBe('/#templates');
    expect(within(heroSection).queryByRole('link', { name: 'My resumes' })).toBeNull();
    expect(within(heroSection).queryByRole('link', { name: 'Sign in' })).toBeNull();

    // #how-it-works 3-step workflow & 2x2 capabilities
    const workflowSection = document.getElementById('how-it-works')!;
    expect(within(workflowSection).getByText('01')).toBeTruthy();
    expect(within(workflowSection).getByText('02')).toBeTruthy();
    expect(within(workflowSection).getByText('03')).toBeTruthy();
    expect(within(workflowSection).getByText('Exact A4 print parity')).toBeTruthy();
    expect(within(workflowSection).getByText('Non-destructive template switching')).toBeTruthy();
    expect(within(workflowSection).getByText('Guided writing refinement')).toBeTruthy();
    expect(within(workflowSection).getByText('Automatic cloud autosave')).toBeTruthy();

    // Midnight Navy Studio Account Highlights spotlight (no "Start as a guest")
    const spotlightSection = screen
      .getByRole('heading', { name: /Everything you need in one calm workspace/i })
      .closest('section')!;
    expect(within(spotlightSection).getByRole('link', { name: 'Create free account' }).getAttribute('href')).toBe('/register');
    expect(within(spotlightSection).queryByText(/Start as a guest/i)).toBeNull();

    // #faq accordion & bottom CTA banner
    expect(document.getElementById('faq')).toBeTruthy();
    const bottomCta = screen.getByRole('heading', { name: /Ready to build a sharper resume\?/i }).closest('section')!;
    expect(within(bottomCta).getByRole('link', { name: 'Start building free' }).getAttribute('href')).toBe('/builder');
    expect(within(bottomCta).getByRole('link', { name: 'Browse templates' }).getAttribute('href')).toBe('/#templates');

    // Top-level <footer> landmark outside <main>
    const footer = screen.getByRole('contentinfo');
    expect(footer.tagName).toBe('FOOTER');
    expect(footer.closest('main')).toBeNull();
    const footerBrand = within(footer).getByRole('link', { name: /Nex\s*CV/i });
    expect(footerBrand.getAttribute('href')).toBe('/');
    expect(footerBrand.textContent).toBe('NexCV');
    expect(within(footer).getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/login');
    expect(within(footer).getByRole('link', { name: 'Create account' }).getAttribute('href')).toBe('/register');
  });

  it('renders Authenticated role-aware CTAs across Hero, Spotlight, Bottom CTA, and Footer with zero dev diagnostics', async () => {
    mockLandingFetch({ user: AUTH_USER });

    renderHomePage();

    const heroSection = screen.getByRole('heading', { level: 1 }).closest('section')!;
    await waitFor(() => {
      expect(within(heroSection).getByRole('link', { name: 'My resumes' })).toBeTruthy();
    });

    expect(within(heroSection).getByRole('link', { name: 'Open builder' }).getAttribute('href')).toBe('/builder');
    expect(within(heroSection).getByRole('link', { name: 'My resumes' }).getAttribute('href')).toBe('/dashboard');
    expect(within(heroSection).queryByRole('link', { name: 'Browse templates' })).toBeNull();

    const spotlightSection = screen
      .getByRole('heading', { name: /Everything you need in one calm workspace/i })
      .closest('section')!;
    expect(within(spotlightSection).getByRole('link', { name: 'Open my dashboard' }).getAttribute('href')).toBe('/dashboard');

    const bottomCta = screen.getByRole('heading', { name: /Ready to build a sharper resume\?/i }).closest('section')!;
    expect(within(bottomCta).getByRole('link', { name: 'Open builder' }).getAttribute('href')).toBe('/builder');
    expect(within(bottomCta).getByRole('link', { name: 'My resumes' }).getAttribute('href')).toBe('/dashboard');

    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: 'Dashboard' }).getAttribute('href')).toBe('/dashboard');
    expect(document.body.textContent ?? '').not.toMatch(/\b(MongoDB|MERN|Puppeteer|Multer|Gemini|Zod|Phase\s*1)\b/i);
  });
});

describe('TemplateShowcaseSection infinite carousel & preview overlay CTA (TC-UI-002, TC-UI-015)', () => {
  it('omits category tablist, wraps infinitely via side Prev/Next arrows & pagination dots, and renders Use template inside preview stage', async () => {
    const user = userEvent.setup();
    mockLandingFetch({ user: null });

    renderHomePage();

    const templatesSection = document.getElementById('templates')!;
    const carousel = await within(templatesSection).findByRole('region', { name: 'Resume templates carousel' });

    // Category filter tablist removed in favor of direct full-catalog browsing
    expect(within(templatesSection).queryByRole('tablist')).toBeNull();
    expect(carousel.getAttribute('aria-roledescription')).toBe('carousel');
    expect(within(carousel).getAllByRole('article')).toHaveLength(SEEDED_BUNDLES.length);

    // Side-mounted Prev/Next buttons sit inside the carousel region and are never disabled
    const prevBtn = within(carousel).getByRole('button', { name: 'Previous template' }) as HTMLButtonElement;
    const nextBtn = within(carousel).getByRole('button', { name: 'Next template' }) as HTMLButtonElement;
    const getDots = () => within(within(carousel).getByRole('group', { name: 'Template slides' })).getAllByRole('button');

    expect(prevBtn.disabled).toBe(false);
    expect(nextBtn.disabled).toBe(false);
    expect(getDots()).toHaveLength(5);
    expect(getDots()[0]!.getAttribute('aria-current')).toBe('true');

    // Previous from index 0 wraps infinitely to index 4
    await user.click(prevBtn);
    expect(prevBtn.disabled).toBe(false);
    expect(nextBtn.disabled).toBe(false);
    expect(getDots()[0]!.getAttribute('aria-current')).toBeNull();
    expect(getDots()[4]!.getAttribute('aria-current')).toBe('true');

    // Next from index 4 wraps infinitely back to index 0
    await user.click(nextBtn);
    expect(getDots()[4]!.getAttribute('aria-current')).toBeNull();
    expect(getDots()[0]!.getAttribute('aria-current')).toBe('true');

    // Next from index 0 advances to index 1
    await user.click(nextBtn);
    expect(getDots()[1]!.getAttribute('aria-current')).toBe('true');

    // Clicking pagination dot 3 selects slide 3
    await user.click(getDots()[3]!);
    expect(getDots()[3]!.getAttribute('aria-current')).toBe('true');

    // Preview-overlay Use template link sits inside preview stage (NOT footer below metadata) and is focusable
    const modernCard = within(carousel).getByRole('heading', { name: 'Modern Two-Column' }).closest('article')!;
    const previewStage = modernCard.firstElementChild as HTMLElement;
    const metadataRow = modernCard.lastElementChild as HTMLElement;
    expect(within(metadataRow).queryByRole('link')).toBeNull();

    const useTemplateLink = within(previewStage).getByRole('link', { name: 'Use template (Modern Two-Column)' });
    expect(useTemplateLink.getAttribute('href')).toBe('/builder?template=modern-two-column');
    useTemplateLink.focus();
    expect(document.activeElement).toBe(useTemplateLink);
  });

  it('exposes hover overlay and clickable builder links on infinite-loop clone cards while preserving screen-reader and keyboard deduplication', async () => {
    const user = userEvent.setup();
    mockLandingFetch({ user: null });

    function BuilderRouteProbe() {
      const location = useLocation();
      return <div data-testid="builder-location">{`${location.pathname}${location.search}`}</div>;
    }

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: 0 } },
    });
    render(
      <MotionConfig reducedMotion="user">
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/']}>
            <Routes>
              <Route path="/" element={<StudioHomePage />} />
              <Route path="/builder" element={<BuilderRouteProbe />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </MotionConfig>,
    );

    const templatesSection = document.getElementById('templates')!;
    const carousel = await within(templatesSection).findByRole('region', { name: 'Resume templates carousel' });

    // Only the 5 real slides expose semantic article roles and headings (no duplicate articles or headings)
    expect(within(carousel).getAllByRole('article')).toHaveLength(SEEDED_BUNDLES.length);
    expect(within(carousel).getAllByRole('heading', { level: 3 })).toHaveLength(SEEDED_BUNDLES.length);

    const allTemplateLinks = Array.from(carousel.querySelectorAll<HTMLAnchorElement>('a[href^="/builder?template="]'));
    const realLinks = allTemplateLinks.filter((link) => link.closest('article') !== null);
    const cloneLinks = allTemplateLinks.filter((link) => link.closest('article') === null);

    expect(realLinks).toHaveLength(SEEDED_BUNDLES.length);
    expect(cloneLinks).toHaveLength(6);

    // Real cards keep keyboard focus-within overlay reveal
    for (const realLink of realLinks) {
      const realOverlay = realLink.parentElement!;
      expect(realLink.getAttribute('tabindex')).toBeNull();
      expect(realOverlay.className).toContain('group-focus-within:opacity-100');
      expect(realOverlay.className).toContain('group-focus-within:pointer-events-auto');
    }

    // Clone cards keep screen-reader/keyboard deduplication while enabling pointer hover overlay & clicks
    for (const cloneLink of cloneLinks) {
      const cloneOverlay = cloneLink.parentElement!;
      expect(cloneLink.closest('[aria-hidden="true"]')).toBeTruthy();
      expect(cloneLink.getAttribute('tabindex')).toBe('-1');
      expect(cloneLink.getAttribute('aria-hidden')).toBe('true');
      expect(cloneLink.className).not.toContain('pointer-events-none');
      expect(cloneOverlay.className).toContain('group-hover:opacity-100');
      expect(cloneOverlay.className).toContain('group-hover:pointer-events-auto');
      expect(cloneOverlay.className).toContain('max-sm:opacity-100');
      expect(cloneOverlay.className).toContain('max-sm:pointer-events-auto');
      expect(cloneOverlay.className).not.toContain('group-focus-within:opacity-100');
      expect(cloneOverlay.className).not.toContain('group-focus-within:pointer-events-auto');
    }

    // Visible left-neighbor clone on initial load (Executive Serif) navigates cleanly to /builder
    const leftNeighborCloneLink = cloneLinks[2]!;
    expect(leftNeighborCloneLink.getAttribute('href')).toBe('/builder?template=executive-serif');
    await user.click(leftNeighborCloneLink);
    expect(screen.getByTestId('builder-location').textContent).toBe('/builder?template=executive-serif');
  });
});

describe('Sandboxed iframe isolation & XSS stripping (TC-UI-009)', () => {
  it('renders #templates live previews strictly in <iframe sandbox=""> with <script> stripped from srcDoc', async () => {
    const xssBundle = makeBundle({
      id: 'tpl-xss',
      slug: 'xss-probe',
      name: 'XSS Probe Layout',
      category: 'ats',
      html: '<div><h1>{{personal.fullName}}</h1><script>window.__xss=1</script></div>',
    });
    mockLandingFetch({ user: null, bundles: [xssBundle] });

    renderHomePage();

    const templatesSection = document.getElementById('templates')!;
    await waitFor(() => {
      expect(templatesSection.querySelector('iframe')).toBeTruthy();
    });

    const iframes = Array.from(templatesSection.querySelectorAll('iframe'));
    expect(iframes.length).toBeGreaterThanOrEqual(1);

    for (const iframe of iframes) {
      const sandbox = iframe.getAttribute('sandbox');
      expect(sandbox).toBe('');
      expect(sandbox).not.toContain('allow-scripts');
      expect(sandbox).not.toContain('allow-same-origin');

      const srcDoc = iframe.getAttribute('srcdoc') ?? '';
      expect(srcDoc).toContain('Maya Lin');
      expect(srcDoc.toLowerCase()).not.toContain('<script');
      expect(srcDoc).not.toContain('window.__xss');
    }

    expect((window as unknown as { __xss?: number }).__xss).toBeUndefined();
  });
});

describe('Offline/error fallback and retry recovery (TC-UI-010)', () => {
  it('renders #templates alert fallback with Retry recovery while keeping Hero showcase & CTAs unaffected', async () => {
    const user = userEvent.setup();
    let shouldFail = true;
    mockLandingFetch({ user: null, shouldFailList: () => shouldFail });

    renderHomePage();

    const templatesSection = document.getElementById('templates')!;
    const alert = await within(templatesSection).findByRole('alert');
    expect(within(alert).getByRole('link', { name: 'Start in builder' }).getAttribute('href')).toBe('/builder');

    const heroSection = screen.getByRole('heading', { level: 1 }).closest('section')!;
    expect(within(heroSection).getByText('ELENA ROSTOVA')).toBeTruthy();
    expect(within(heroSection).getByRole('img', { name: 'Elena Rostova portrait' }).getAttribute('src')).toBe('/hero-avatar.jpg');
    expect(within(heroSection).getByRole('link', { name: 'Start building free' }).getAttribute('href')).toBe('/builder');
    expect(within(heroSection).getByRole('link', { name: 'Browse templates' }).getAttribute('href')).toBe('/#templates');
    expect(document.body.textContent ?? '').not.toMatch(/MongoDB/i);

    // Recover API and click Retry
    shouldFail = false;
    await user.click(within(alert).getByRole('button', { name: 'Retry' }));

    await waitFor(() => {
      expect(within(templatesSection).queryByRole('alert')).toBeNull();
      expect(within(templatesSection).getByRole('region', { name: 'Resume templates carousel' })).toBeTruthy();
      expect(within(templatesSection).getAllByRole('article')).toHaveLength(SEEDED_BUNDLES.length);
    });
  });
});

describe('FAQ accordion interaction & accessibility (TC-UI-014)', () => {
  it('renders 6 consumer-friendly Q&As with item 1 open by default and toggles cleanly via pointer click, Enter, and Space', async () => {
    const user = userEvent.setup();
    mockLandingFetch({ user: null });

    renderHomePage();

    const faqSection = document.getElementById('faq')!;
    const buttons = within(faqSection).getAllByRole('button');
    expect(buttons).toHaveLength(6);

    // Item 1 open by default with synced aria-expanded and role="region" panel
    expect(buttons[0]!.getAttribute('aria-expanded')).toBe('true');
    const panel0Id = buttons[0]!.getAttribute('aria-controls')!;
    const panel0 = document.getElementById(panel0Id);
    expect(panel0?.getAttribute('role')).toBe('region');
    expect(panel0?.getAttribute('aria-labelledby')).toBe(buttons[0]!.id);
    for (let idx = 1; idx < buttons.length; idx += 1) {
      expect(buttons[idx]!.getAttribute('aria-expanded')).toBe('false');
    }

    // Pointer click opens item 2 and closes item 1
    await user.click(buttons[1]!);
    expect(buttons[1]!.getAttribute('aria-expanded')).toBe('true');
    expect(buttons[0]!.getAttribute('aria-expanded')).toBe('false');
    const panel1Id = buttons[1]!.getAttribute('aria-controls')!;
    expect(document.getElementById(panel1Id)?.getAttribute('role')).toBe('region');
    await waitFor(() => {
      expect(document.getElementById(panel0Id)).toBeNull();
    });

    // Pointer click collapses item 2
    await user.click(buttons[1]!);
    expect(buttons[1]!.getAttribute('aria-expanded')).toBe('false');
    await waitFor(() => {
      expect(document.getElementById(panel1Id)).toBeNull();
    });

    // Keyboard Enter opens item 3 and Space closes it
    buttons[2]!.focus();
    await user.keyboard('{Enter}');
    expect(buttons[2]!.getAttribute('aria-expanded')).toBe('true');
    const panel2Id = buttons[2]!.getAttribute('aria-controls')!;
    expect(document.getElementById(panel2Id)?.getAttribute('role')).toBe('region');

    await user.keyboard(' ');
    expect(buttons[2]!.getAttribute('aria-expanded')).toBe('false');
    await waitFor(() => {
      expect(document.getElementById(panel2Id)).toBeNull();
    });

    // Zero internal stack or pricing jargon in FAQ copy
    const faqText = faqSection.textContent ?? '';
    expect(faqText).not.toMatch(/\b(MongoDB|MERN|Puppeteer|Multer|Gemini|Zod)\b/i);
    expect(faqText).not.toMatch(/upgrade to pro|pricing|subscribe|\$\d+/i);
  });
});
