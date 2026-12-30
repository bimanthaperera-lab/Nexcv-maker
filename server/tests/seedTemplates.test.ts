import {
  CreateTemplateInputSchema,
  createDefaultCvDesign,
  createEmptyCvContent,
  renderCvHtml,
  type CvRenderInput,
} from '@nexcv/shared';
import { describe, expect, it } from 'vitest';

import { STARTER_TEMPLATES } from '../src/data/starterTemplates.js';
import { seedStarterTemplates } from '../src/scripts/seedTemplates.js';
import { InMemoryTemplateRepository } from './helpers/inMemoryRepos.js';

const EXPECTED_CATALOG = [
  { slug: 'classic-minimal', category: 'ats', tier: 'free' },
  { slug: 'modern-two-column', category: 'modern', tier: 'free' },
  { slug: 'technical-clean', category: 'tech', tier: 'free' },
  { slug: 'executive-serif', category: 'executive', tier: 'pro' },
  { slug: 'compact-ats', category: 'ats', tier: 'free' },
] as const;

const REQUIRED_CSS_VARS = [
  'var(--cv-accent)',
  'var(--cv-font)',
  'var(--cv-scale)',
  'var(--cv-line-height)',
  'var(--cv-section-gap)',
] as const;

function makePopulatedCv(overrides?: { photoUrl?: string }): CvRenderInput {
  const content = createEmptyCvContent();
  content.personal = {
    fullName: 'Elena Vance', headline: 'Principal Distributed Systems Engineer',
    email: 'elena.vance@example.com', phone: '+1 (415) 555-0192', location: 'San Francisco, CA',
    website: 'https://elenavance.dev', linkedin: 'linkedin.com/in/elenavance', github: 'github.com/elenavance',
    photoUrl: overrides?.photoUrl ?? 'https://cdn.example.com/avatars/elena.jpg',
  };
  content.summary = '<p>Architect of <strong>high-throughput</strong> cloud platforms serving 40M+ daily users.</p>';
  content.experience = [{
    id: 'exp-1', company: 'Meridian Cloud', role: 'Principal Engineer', location: 'San Francisco, CA',
    startDate: '2022-03', endDate: '', current: true, summary: 'Owned multi-region control plane reliability.',
    highlights: [
      'Reduced p99 API latency by 42% across 18 global PoPs',
      'Led platform migration to zero-downtime blue/green deploys',
    ],
  }];
  content.education = [{
    id: 'edu-1', institution: 'Stanford University', degree: 'M.S.', fieldOfStudy: 'Computer Science',
    location: 'Stanford, CA', startDate: '2014', endDate: '2016', gpa: '3.94',
    highlights: ['Distributed Systems Lab Fellow'],
  }];
  content.skills = [
    { id: 'sk-1', category: 'Languages & Runtime', items: ['TypeScript', 'Go', 'Rust', 'Node.js'] },
    { id: 'sk-2', category: 'Infrastructure', items: ['Kubernetes', 'PostgreSQL', 'MongoDB', 'Terraform'] },
  ];
  content.projects = [{
    id: 'pr-1', name: 'ChronicleDB', role: 'Creator & Maintainer', url: 'https://github.com/elenavance/chronicledb',
    startDate: '2023', endDate: '2025', description: 'Append-only event store with deterministic replay.',
    technologies: ['Rust', 'gRPC', 'Raft'], highlights: ['4.8k GitHub stars and adopted by 12 production teams'],
  }];
  content.certifications = [{
    id: 'cert-1', name: 'AWS Certified Solutions Architect – Professional', issuer: 'Amazon Web Services',
    issueDate: '2024-01', expiryDate: '2027-01', credentialId: 'AWS-SAP-9041', url: 'https://aws.amazon.com/verification',
  }];
  content.languages = [
    { id: 'lang-1', name: 'English', proficiency: 'Native' },
    { id: 'lang-2', name: 'German', proficiency: 'Professional' },
  ];
  content.references = [{
    id: 'ref-1', name: 'Marcus Chen', title: 'VP of Engineering', company: 'Meridian Cloud',
    email: 'm.chen@example.com', phone: '+1 (415) 555-0144', relationship: 'Direct Manager',
  }];
  return { title: 'Elena Vance — Principal Engineer CV', design: createDefaultCvDesign(), content };
}

describe('Starter Templates Catalog (STARTER_TEMPLATES)', () => {
  it('contains the exact 5 curated templates matching slugs, categories, tiers, and Zod schema', () => {
    expect(STARTER_TEMPLATES).toHaveLength(5);

    const summary = STARTER_TEMPLATES.map((tpl) => ({
      slug: tpl.slug,
      category: tpl.category,
      tier: tpl.tier,
    }));
    expect(summary).toEqual(EXPECTED_CATALOG);

    for (const raw of STARTER_TEMPLATES) {
      const parsed = CreateTemplateInputSchema.parse(raw);
      expect(parsed.version).toBe('1.0.0');
      expect(parsed.isActive).toBe(true);
      expect(parsed.description.length).toBeGreaterThan(10);
      expect(parsed.tags.length).toBeGreaterThan(0);
      expect(parsed.defaultDesign).toBeDefined();
      expect(parsed.html).toContain('{{#personal.photoUrl}}');

      for (const cssVar of REQUIRED_CSS_VARS) {
        expect(parsed.css).toContain(cssVar);
      }

      // Zero disallowed tags or inline event handlers in template HTML
      expect(parsed.html).not.toMatch(
        /<\s*(?:script|style|iframe|object|embed|link|meta|base)\b/i,
      );
      expect(parsed.html).not.toMatch(/\son[a-z]+\s*=/i);
    }
  });

  it('renders complete, sanitized HTML for every template with zero raw Mustache leakage', () => {
    const cv = makePopulatedCv();

    for (const tpl of STARTER_TEMPLATES) {
      const rendered = renderCvHtml(cv, { html: tpl.html, css: tpl.css });

      expect(rendered.length).toBeGreaterThan(500);
      expect(rendered).toContain('Elena Vance');
      expect(rendered).toContain('Principal Distributed Systems Engineer');
      expect(rendered).toContain('high-throughput');
      expect(rendered).toContain('Meridian Cloud');
      expect(rendered).toContain('Principal Engineer');
      expect(rendered).toContain('Reduced p99 API latency by 42%');
      expect(rendered).toContain('Stanford University');
      expect(rendered).toContain('Languages &amp; Runtime');
      expect(rendered).toContain('TypeScript, Go, Rust, Node.js');
      expect(rendered).toContain('ChronicleDB');
      expect(rendered).toContain('Rust · gRPC · Raft');
      expect(rendered).toContain('AWS Certified Solutions Architect');
      expect(rendered).toContain('German');
      expect(rendered).toContain('Marcus Chen');
      expect(rendered).toContain('https://cdn.example.com/avatars/elena.jpg');

      // No unrendered Mustache tokens leak into HTML body
      expect(rendered).not.toContain('{{');
      expect(rendered).not.toContain('}}');
    }
  });

  it('omits photo markup when photoUrl is empty and strips XSS payloads in CV data', () => {
    const cvNoPhoto = makePopulatedCv({ photoUrl: '' });
    cvNoPhoto.content.personal.fullName = 'Elena <script>alert("name")</script> Vance';
    cvNoPhoto.content.summary =
      '<p>Lead engineer <img src="x" onerror="alert(1)" /><script>alert("sum")</script></p>';
    cvNoPhoto.content.experience[0]!.highlights = [
      'Shipped <iframe src="https://evil.example"></iframe> safely',
    ];

    for (const tpl of STARTER_TEMPLATES) {
      const rendered = renderCvHtml(cvNoPhoto, { html: tpl.html, css: tpl.css });
      const bodyMatch = rendered.match(/<body>([\s\S]*)<\/body>/i);
      const body = bodyMatch?.[1] ?? '';

      expect(body).not.toMatch(/<img\b/i);
      expect(body).not.toMatch(/<script\b/i);
      expect(body).not.toMatch(/<iframe\b/i);
      expect(body).not.toMatch(/\bonerror\s*=/i);
      expect(body).not.toContain('alert("sum")');
      expect(body).toContain('Elena &lt;script&gt;alert(&quot;name&quot;)&lt;/script&gt; Vance');
      expect(body).toContain('Lead engineer');
    }
  });

  it('respects hiddenSections and strips dangerous javascript: photoUrl across all templates', () => {
    const cv = makePopulatedCv({ photoUrl: 'javascript:alert(1)' });
    cv.design.hiddenSections = ['certifications', 'references'];

    for (const tpl of STARTER_TEMPLATES) {
      const rendered = renderCvHtml(cv, { html: tpl.html, css: tpl.css });
      const bodyMatch = rendered.match(/<body>([\s\S]*)<\/body>/i);
      const body = bodyMatch?.[1] ?? '';

      expect(body).not.toContain('AWS Certified Solutions Architect');
      expect(body).not.toContain('Marcus Chen');
      expect(body).not.toMatch(/javascript:/i);
    }
  });

  it('TC-TPL-013: preserves portrait classes/framing, print hygiene, and tabular numerals across all 5 templates', () => {
    const expectedPhotos: Record<string, { className: string; size: string }> = {
      'classic-minimal': { className: 'cv-photo', size: '120px' },
      'modern-two-column': { className: 'sb-photo', size: '136px' },
      'technical-clean': { className: 'tech-photo', size: '120px' },
      'executive-serif': { className: 'exec-photo', size: '120px' },
      'compact-ats': { className: 'ats-photo', size: '108px' },
    };

    for (const tpl of STARTER_TEMPLATES) {
      const photo = expectedPhotos[tpl.slug]!;
      expect(tpl.html).toContain(`class="${photo.className}"`);
      expect(tpl.css).toContain(`.${photo.className}`);
      expect(tpl.css).toContain(`width: ${photo.size}`);
      expect(tpl.css).toContain(`height: ${photo.size}`);
      expect(tpl.css).toContain('object-position: top center');
      expect(tpl.css).toContain('break-after: avoid');
      expect(tpl.css).toContain('break-inside: avoid');
      expect(tpl.css).toContain('@media print');
      expect(tpl.css).toContain('font-variant-numeric: tabular-nums');
    }

    const executive = STARTER_TEMPLATES.find((t) => t.slug === 'executive-serif');
    expect(executive?.defaultDesign).toMatchObject({ accentColor: '#1E3A5F', lineHeight: 1.52, sectionGap: 17 });
    const compact = STARTER_TEMPLATES.find((t) => t.slug === 'compact-ats');
    expect(compact?.defaultDesign).toMatchObject({ accentColor: '#1D4ED8', fontScale: 0.96, lineHeight: 1.38, sectionGap: 12 });
  });

  it('TC-TPL-013: uses dynamic CSS counters and JetBrains Mono import in technical-clean without hardcoded section numbers', () => {
    const tech = STARTER_TEMPLATES.find((t) => t.slug === 'technical-clean')!;
    expect(tech.css.trimStart().startsWith("@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono")).toBe(true);
    expect(tech.css).toContain('counter-reset:');
    expect(tech.css).toContain('counter-increment:');
    expect(tech.css).toMatch(/counter\(\s*tech-sec/);
    expect(tech.html).not.toMatch(/0[1-8]\s*\/\//);

    const rendered = renderCvHtml(makePopulatedCv(), { html: tech.html, css: tech.css });
    expect(rendered).toContain('fonts.googleapis.com/css2?family=JetBrains+Mono');
    const body = rendered.match(/<body>([\s\S]*)<\/body>/i)?.[1] ?? '';
    expect(body).not.toMatch(/0[1-8]\s*\/\//);
  });

  it('TC-TPL-013: renders compact-ats blank-role experience without stray leading comma and guards modern-two-column empty contact', () => {
    const compact = STARTER_TEMPLATES.find((t) => t.slug === 'compact-ats')!;
    const cvBlankRole = makePopulatedCv();
    cvBlankRole.content.experience = [{
      id: 'exp-blank-role', company: 'Acme Cloud Systems', role: '', location: 'Austin, TX',
      startDate: '2021', endDate: '2024', current: false, summary: 'Led reliability.', highlights: ['Faster deploys'],
    }];
    const compactBody = renderCvHtml(cvBlankRole, { html: compact.html, css: compact.css }).match(/<body>([\s\S]*)<\/body>/i)?.[1] ?? '';
    const leadMatch = compactBody.match(/<span class="ats-lead">([\s\S]*?)<\/span>/);
    expect(leadMatch).not.toBeNull();
    const plainLead = (leadMatch?.[1] ?? '').replace(/<[^>]+>/g, '').trim();
    expect(plainLead).toContain('Acme Cloud Systems');
    expect(plainLead.startsWith(',')).toBe(false);
    expect(compactBody).not.toContain('</strong>, Acme Cloud Systems');

    const modern = STARTER_TEMPLATES.find((t) => t.slug === 'modern-two-column')!;
    expect(modern.css).toMatch(/\.sb-section-contact:not\(:has\(li\)\)\s*\{\s*display:\s*none;/);
    expect(modern.html).toContain('class="sb-section sb-section-contact"');
    expect(modern.html).not.toMatch(/<section class="sb-section">\s*<h2 class="sb-title">Contact<\/h2>/);

    const cvNoContact = makePopulatedCv({ photoUrl: '' });
    cvNoContact.content.personal = {
      fullName: 'Ada Lovelace', headline: 'Analytical Engine Architect',
      email: '', phone: '', location: '', website: '', linkedin: '', github: '', photoUrl: '',
    };
    const modernBody = renderCvHtml(cvNoContact, { html: modern.html, css: modern.css }).match(/<body>([\s\S]*)<\/body>/i)?.[1] ?? '';
    const contactBlock = modernBody.match(/<section class="sb-section sb-section-contact">[\s\S]*?<\/section>/);
    expect(contactBlock).not.toBeNull();
    expect(contactBlock?.[0]).not.toMatch(/<li\b/i);
  });

  it('TC-TPL-013: emits zero stray leading middots or commas for empty optional education and reference fields across all 5 templates', () => {
    const cv = makePopulatedCv();
    cv.content.education = [
      { id: 'edu-gpa', institution: 'MIT', degree: '', fieldOfStudy: '', location: '', startDate: '2016', endDate: '2020', gpa: '3.9', highlights: [] },
      { id: 'edu-loc', institution: 'Caltech', degree: '', fieldOfStudy: 'Physics', location: 'Pasadena, CA', startDate: '2012', endDate: '2016', gpa: '', highlights: [] },
    ];
    cv.content.references = [
      { id: 'ref-email', name: 'Grace Hopper', title: '', company: '', email: 'grace@example.com', phone: '', relationship: '' },
      { id: 'ref-phone', name: 'Alan Turing', title: '', company: '', email: '', phone: '+44 555 0100', relationship: '' },
    ];

    for (const tpl of STARTER_TEMPLATES) {
      const body = renderCvHtml(cv, { html: tpl.html, css: tpl.css }).match(/<body>([\s\S]*)<\/body>/i)?.[1] ?? '';
      const sections = body.match(/<section\b[\s\S]*?<\/section>/gi) ?? [];
      const eduAndRef = sections.filter((s) => /Education|References/i.test(s)).join('\n');

      expect(eduAndRef).toContain('MIT');
      expect(eduAndRef).toContain('3.9');
      expect(eduAndRef).toContain('Pasadena, CA');
      expect(eduAndRef).toContain('Grace Hopper');
      expect(eduAndRef).toContain('grace@example.com');
      expect(eduAndRef).toContain('Alan Turing');
      expect(eduAndRef).toContain('+44 555 0100');

      expect(eduAndRef, `${tpl.slug} emitted stray leading middot`).not.toMatch(/<(?:p|div|span|h[1-6]|li)\b[^>]*>\s*·/);
      expect(eduAndRef, `${tpl.slug} emitted stray leading comma`).not.toMatch(/<(?:p|div|span|h[1-6]|li)\b[^>]*>\s*,/);
      expect(eduAndRef, `${tpl.slug} emitted middot/comma after empty tag`).not.toMatch(/<[a-z0-9]+\b[^>]*>\s*<\/[a-z0-9]+>\s*[·,]/i);
    }
  });

  it('TC-TPL-013: enforces rich-text rules, WCAG contrast, layout semantics, URL wrapping, and font weights', () => {
    const richPrefixes: Record<string, string> = {
      'classic-minimal': 'cv',
      'modern-two-column': 'main',
      'technical-clean': 'tech',
      'executive-serif': 'exec',
      'compact-ats': 'ats',
    };

    for (const tpl of STARTER_TEMPLATES) {
      const p = richPrefixes[tpl.slug]!;
      expect(tpl.css).toContain(`.${p}-rich p + p { margin-top: 4px; }`);
      expect(tpl.css).toContain(`.${p}-rich ul, .${p}-rich ol { margin: 4px 0 0 16px; }`);
      expect(tpl.css).toContain(`.${p}-rich a { color: var(--cv-accent); }`);
    }

    const modern = STARTER_TEMPLATES.find((t) => t.slug === 'modern-two-column')!;
    expect(modern.css).toMatch(/\.sb-cert-meta\s*\{[^}]*color:\s*#475569;/);
    expect(modern.html.trimStart().startsWith('<div class="cv-layout">')).toBe(true);
    expect(modern.html.trimEnd().endsWith('</div>')).toBe(true);
    expect(modern.css).not.toMatch(/\.sb-section\s*\{[^}]*break-inside:\s*avoid/);
    expect(modern.css).toMatch(/\.sb-skill-group\s*\{[^}]*break-inside:\s*avoid;\s*page-break-inside:\s*avoid;/);
    expect(modern.css).toContain('.sb-skill-cat:empty { display: none; }');

    const tech = STARTER_TEMPLATES.find((t) => t.slug === 'technical-clean')!;
    expect(tech.css).not.toMatch(/\.tech-heading::before\s*\{[^}]*opacity:\s*0\.72/);
    expect(tech.css).toContain('.tech-header-inner > div { flex: 1; min-width: 0; }');
    expect(tech.css).toMatch(/\.tech-links\s*\{[^}]*overflow-wrap:\s*anywhere;/);
    expect(tech.css).toMatch(/\.tech-url\s*\{[^}]*overflow-wrap:\s*anywhere;/);
    expect(tech.css).toContain('JetBrains+Mono:wght@400;600;700&display=swap');
    expect(tech.css).not.toContain('JetBrains+Mono:wght@400;500;600;700');
  });
});

describe('seedStarterTemplates (idempotent seeding)', () => {
  it('creates all 5 templates on first run and updates without duplicates on second run', async () => {
    const repo = new InMemoryTemplateRepository();

    const first = await seedStarterTemplates(repo);
    expect(first).toEqual({
      total: 5,
      created: 5,
      updated: 0,
      slugs: EXPECTED_CATALOG.map((item) => item.slug),
    });
    expect(await repo.listMetadata({ includeInactive: true })).toHaveLength(5);

    const second = await seedStarterTemplates(repo);
    expect(second).toEqual({
      total: 5,
      created: 0,
      updated: 5,
      slugs: EXPECTED_CATALOG.map((item) => item.slug),
    });
    expect(await repo.listMetadata({ includeInactive: true })).toHaveLength(5);
  });

  it('preserves admin isActive: false toggles across subsequent re-seed runs', async () => {
    const repo = new InMemoryTemplateRepository();

    await seedStarterTemplates(repo);
    const deactivated = await repo.updateBySlug('executive-serif', { isActive: false });
    expect(deactivated?.isActive).toBe(false);

    const reseed = await seedStarterTemplates(repo);
    expect(reseed.total).toBe(5);
    expect(reseed.created).toBe(0);
    expect(reseed.updated).toBe(5);

    const hiddenFromPublic = await repo.findBySlug('executive-serif', false);
    expect(hiddenFromPublic).toBeNull();

    const visibleToAdmin = await repo.findBySlug('executive-serif', true);
    expect(visibleToAdmin).not.toBeNull();
    expect(visibleToAdmin?.isActive).toBe(false);

    const stats = await repo.countStats();
    expect(stats).toEqual({ total: 5, active: 4, inactive: 1 });
  });

  it('rejects duplicate starter template slugs before writing any template to the repository', async () => {
    const repo = new InMemoryTemplateRepository();
    const firstTemplate = STARTER_TEMPLATES[0]!;
    const secondTemplate = STARTER_TEMPLATES[1]!;

    await expect(
      seedStarterTemplates(repo, [
        secondTemplate,
        firstTemplate,
        { ...firstTemplate, name: 'Duplicate Classic' },
      ]),
    ).rejects.toThrow('Duplicate starter template slug detected: "classic-minimal"');

    expect(await repo.listMetadata({ includeInactive: true })).toHaveLength(0);
  });

  it('rejects case-insensitive duplicate starter template slugs before writing any template', async () => {
    const repo = new InMemoryTemplateRepository();
    const firstTemplate = STARTER_TEMPLATES[0]!;
    const secondTemplate = STARTER_TEMPLATES[1]!;

    await expect(
      seedStarterTemplates(repo, [
        secondTemplate,
        firstTemplate,
        { ...firstTemplate, slug: 'Classic-Minimal', name: 'Mixed Case Duplicate' },
      ]),
    ).rejects.toThrow('Duplicate starter template slug detected: "classic-minimal"');

    expect(await repo.listMetadata({ includeInactive: true })).toHaveLength(0);
  });
});
