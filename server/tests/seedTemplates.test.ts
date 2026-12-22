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
    fullName: 'Elena Vance',
    headline: 'Principal Distributed Systems Engineer',
    email: 'elena.vance@example.com',
    phone: '+1 (415) 555-0192',
    location: 'San Francisco, CA',
    website: 'https://elenavance.dev',
    linkedin: 'linkedin.com/in/elenavance',
    github: 'github.com/elenavance',
    photoUrl: overrides?.photoUrl ?? 'https://cdn.example.com/avatars/elena.jpg',
  };
  content.summary =
    '<p>Architect of <strong>high-throughput</strong> cloud platforms serving 40M+ daily users.</p>';
  content.experience = [
    {
      id: 'exp-1',
      company: 'Meridian Cloud',
      role: 'Principal Engineer',
      location: 'San Francisco, CA',
      startDate: '2022-03',
      endDate: '',
      current: true,
      summary: 'Owned multi-region control plane reliability.',
      highlights: [
        'Reduced p99 API latency by 42% across 18 global PoPs',
        'Led platform migration to zero-downtime blue/green deploys',
      ],
    },
  ];
  content.education = [
    {
      id: 'edu-1',
      institution: 'Stanford University',
      degree: 'M.S.',
      fieldOfStudy: 'Computer Science',
      location: 'Stanford, CA',
      startDate: '2014',
      endDate: '2016',
      gpa: '3.94',
      highlights: ['Distributed Systems Lab Fellow'],
    },
  ];
  content.skills = [
    {
      id: 'sk-1',
      category: 'Languages & Runtime',
      items: ['TypeScript', 'Go', 'Rust', 'Node.js'],
    },
    {
      id: 'sk-2',
      category: 'Infrastructure',
      items: ['Kubernetes', 'PostgreSQL', 'MongoDB', 'Terraform'],
    },
  ];
  content.projects = [
    {
      id: 'pr-1',
      name: 'ChronicleDB',
      role: 'Creator & Maintainer',
      url: 'https://github.com/elenavance/chronicledb',
      startDate: '2023',
      endDate: '2025',
      description: 'Append-only event store with deterministic replay.',
      technologies: ['Rust', 'gRPC', 'Raft'],
      highlights: ['4.8k GitHub stars and adopted by 12 production teams'],
    },
  ];
  content.certifications = [
    {
      id: 'cert-1',
      name: 'AWS Certified Solutions Architect – Professional',
      issuer: 'Amazon Web Services',
      issueDate: '2024-01',
      expiryDate: '2027-01',
      credentialId: 'AWS-SAP-9041',
      url: 'https://aws.amazon.com/verification',
    },
  ];
  content.languages = [
    { id: 'lang-1', name: 'English', proficiency: 'Native' },
    { id: 'lang-2', name: 'German', proficiency: 'Professional' },
  ];
  content.references = [
    {
      id: 'ref-1',
      name: 'Marcus Chen',
      title: 'VP of Engineering',
      company: 'Meridian Cloud',
      email: 'm.chen@example.com',
      phone: '+1 (415) 555-0144',
      relationship: 'Direct Manager',
    },
  ];

  return {
    title: 'Elena Vance — Principal Engineer CV',
    design: createDefaultCvDesign(),
    content,
  };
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
