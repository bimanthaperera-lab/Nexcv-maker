import {
  CreateTemplateInputSchema,
  UpdateTemplateInputSchema,
  type CreateTemplateInput,
  type TemplateBundle,
  type TemplateCategory,
  type TemplateDefaultDesign,
  type TemplateTier,
  type UpdateTemplateInput,
} from '@nexcv/shared';

export { SAMPLE_PREVIEW_CV } from '../../../lib/samplePreviewCv';

export interface TemplateDraftForm {
  name: string;
  slug: string;
  description: string;
  category: TemplateCategory;
  tier: TemplateTier;
  version: string;
  tagsInput: string;
  isActive: boolean;
  defaultDesign: TemplateDefaultDesign;
  html: string;
  css: string;
}

export type SemverPart = 'patch' | 'minor' | 'major';

export const HTML_MUSTACHE_TOKENS = [
  '{{personal.fullName}}', '{{personal.headline}}', '{{#hasSummary}}', '{{{summary}}}',
  '{{#hasExperience}}', '{{#experience}}', '{{dateRange}}', '{{#hasHighlights}}',
  '{{#hasEducation}}', '{{#hasSkills}}', '{{itemsText}}', '{{#hasProjects}}',
  '{{technologiesText}}', '{{#hasCertifications}}', '{{#hasLanguages}}', '{{#hasReferences}}',
] as const;

export const CSS_DESIGN_VARIABLES = [
  'var(--cv-accent)', 'var(--cv-font)', 'var(--cv-scale)', 'var(--cv-line-height)', 'var(--cv-section-gap)',
] as const;

const STARTER_HTML = `<article class="cv-sheet">
  {{#hasPersonal}}
  <header class="cv-header">
    {{#personal.fullName}}<h1 class="cv-name">{{personal.fullName}}</h1>{{/personal.fullName}}
    {{#personal.headline}}<p class="cv-headline">{{personal.headline}}</p>{{/personal.headline}}
    <p class="cv-contact">{{#personal.email}}<span>{{personal.email}}</span>{{/personal.email}}{{#personal.phone}}<span>{{personal.phone}}</span>{{/personal.phone}}{{#personal.location}}<span>{{personal.location}}</span>{{/personal.location}}{{#personal.website}}<span>{{personal.website}}</span>{{/personal.website}}{{#personal.linkedin}}<span>{{personal.linkedin}}</span>{{/personal.linkedin}}{{#personal.github}}<span>{{personal.github}}</span>{{/personal.github}}</p>
  </header>
  {{/hasPersonal}}

  {{#hasSummary}}
  <section class="cv-section">
    <h2 class="cv-heading">Summary</h2>
    <div class="cv-body">{{{summary}}}</div>
  </section>
  {{/hasSummary}}

  {{#hasExperience}}
  <section class="cv-section">
    <h2 class="cv-heading">Experience</h2>
    {{#experience}}
    <div class="cv-item">
      <div class="cv-row"><h3 class="cv-item-title">{{role}}{{#company}} — {{company}}{{/company}}</h3>{{#dateRange}}<span class="cv-date">{{dateRange}}</span>{{/dateRange}}</div>
      {{#location}}<p class="cv-meta">{{location}}</p>{{/location}}
      {{#summary}}<div class="cv-body">{{{summary}}}</div>{{/summary}}
      {{#hasHighlights}}<ul class="cv-list">{{#highlights}}<li>{{.}}</li>{{/highlights}}</ul>{{/hasHighlights}}
    </div>
    {{/experience}}
  </section>
  {{/hasExperience}}

  {{#hasProjects}}
  <section class="cv-section">
    <h2 class="cv-heading">Projects</h2>
    {{#projects}}
    <div class="cv-item">
      <div class="cv-row"><h3 class="cv-item-title">{{name}}{{#role}} · {{role}}{{/role}}</h3>{{#dateRange}}<span class="cv-date">{{dateRange}}</span>{{/dateRange}}</div>
      {{#description}}<p class="cv-body">{{description}}</p>{{/description}}
      {{#hasTechnologies}}<p class="cv-meta">{{technologiesText}}</p>{{/hasTechnologies}}
      {{#hasHighlights}}<ul class="cv-list">{{#highlights}}<li>{{.}}</li>{{/highlights}}</ul>{{/hasHighlights}}
    </div>
    {{/projects}}
  </section>
  {{/hasProjects}}

  {{#hasEducation}}
  <section class="cv-section">
    <h2 class="cv-heading">Education</h2>
    {{#education}}
    <div class="cv-item">
      <div class="cv-row"><h3 class="cv-item-title">{{institution}}</h3>{{#dateRange}}<span class="cv-date">{{dateRange}}</span>{{/dateRange}}</div>
      <p class="cv-meta">{{degree}}{{#fieldOfStudy}} in {{fieldOfStudy}}{{/fieldOfStudy}}{{#gpa}} · GPA {{gpa}}{{/gpa}}</p>
    </div>
    {{/education}}
  </section>
  {{/hasEducation}}

  {{#hasSkills}}
  <section class="cv-section">
    <h2 class="cv-heading">Skills</h2>
    {{#skills}}<p class="cv-body"><strong>{{category}}:</strong> {{#hasItems}}{{itemsText}}{{/hasItems}}</p>{{/skills}}
  </section>
  {{/hasSkills}}

  {{#hasCertifications}}
  <section class="cv-section">
    <h2 class="cv-heading">Certifications</h2>
    {{#certifications}}<div class="cv-row cv-compact"><span><strong>{{name}}</strong>{{#issuer}} — {{issuer}}{{/issuer}}</span>{{#issueDate}}<span class="cv-date">{{issueDate}}</span>{{/issueDate}}</div>{{/certifications}}
  </section>
  {{/hasCertifications}}

  {{#hasLanguages}}
  <section class="cv-section">
    <h2 class="cv-heading">Languages</h2>
    <p class="cv-body">{{#languages}}<span class="cv-inline-tag">{{name}}{{#proficiency}} ({{proficiency}}){{/proficiency}}</span>{{/languages}}</p>
  </section>
  {{/hasLanguages}}

  {{#hasReferences}}
  <section class="cv-section">
    <h2 class="cv-heading">References</h2>
    <div class="cv-ref-grid">{{#references}}<div class="cv-ref"><strong>{{name}}</strong>{{#title}}, {{title}}{{/title}}{{#company}} · {{company}}{{/company}}<div class="cv-meta">{{#email}}{{email}}{{/email}}{{#phone}} · {{phone}}{{/phone}}</div></div>{{/references}}</div>
  </section>
  {{/hasReferences}}
</article>`;

const STARTER_CSS = `* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: var(--cv-font); font-size: calc(13px * var(--cv-scale)); line-height: var(--cv-line-height); color: #111827; background: #ffffff; }
.cv-sheet { padding: 40px 44px; }
.cv-header { border-bottom: 2px solid var(--cv-accent); padding-bottom: 14px; }
.cv-name { font-size: calc(24px * var(--cv-scale)); font-weight: 700; letter-spacing: -0.02em; }
.cv-headline { margin-top: 2px; font-size: calc(13px * var(--cv-scale)); font-weight: 500; color: var(--cv-accent); }
.cv-contact { margin-top: 8px; display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: calc(11px * var(--cv-scale)); color: #4b5563; }
.cv-section { margin-top: var(--cv-section-gap); }
.cv-heading { font-size: calc(10.5px * var(--cv-scale)); font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--cv-accent); border-bottom: 1px solid #e5e7eb; padding-bottom: 4px; margin-bottom: 8px; }
.cv-item + .cv-item { margin-top: 10px; }
.cv-row { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
.cv-item-title { font-size: calc(13px * var(--cv-scale)); font-weight: 600; color: #111827; }
.cv-date { font-size: calc(11px * var(--cv-scale)); color: #6b7280; white-space: nowrap; }
.cv-meta { font-size: calc(11.5px * var(--cv-scale)); color: #4b5563; margin-top: 2px; }
.cv-body { font-size: calc(12px * var(--cv-scale)); color: #1f2937; margin-top: 3px; }
.cv-list { margin-top: 4px; padding-left: 16px; font-size: calc(12px * var(--cv-scale)); color: #1f2937; }
.cv-list li + li { margin-top: 2px; }
.cv-compact { font-size: calc(12px * var(--cv-scale)); margin-top: 4px; }
.cv-inline-tag { margin-right: 12px; }
.cv-ref-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.cv-ref { font-size: calc(11.5px * var(--cv-scale)); }`;

export const NEW_TEMPLATE_DRAFT: TemplateDraftForm = {
  name: 'Editorial Starter',
  slug: 'editorial-starter',
  description: 'Clean single-column ATS resume scaffold with hairline dividers and accent headings.',
  category: 'ats',
  tier: 'free',
  version: '1.0.0',
  tagsInput: 'ats, minimal, single-column',
  isActive: true,
  defaultDesign: { accentColor: '#2563EB', fontFamily: 'Inter', fontScale: 1, lineHeight: 1.45, sectionGap: 16 },
  html: STARTER_HTML,
  css: STARTER_CSS,
};

export function templateBundleToDraft(bundle: TemplateBundle): TemplateDraftForm {
  return {
    name: bundle.name,
    slug: bundle.slug,
    description: bundle.description,
    category: bundle.category,
    tier: bundle.tier,
    version: bundle.version,
    tagsInput: bundle.tags.join(', '),
    isActive: bundle.isActive,
    defaultDesign: { ...bundle.defaultDesign },
    html: bundle.html,
    css: bundle.css,
  };
}

export function parseTagsInput(raw: string): string[] {
  const seen = new Set<string>();
  return raw
    .split(',')
    .map((part) => part.trim())
    .filter((tag) => {
      if (tag.length === 0 || seen.has(tag)) return false;
      seen.add(tag);
      return true;
    });
}

export function bumpSemver(current: string, part: SemverPart): string {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(current.trim());
  const major = match ? Number(match[1]) : 1;
  const minor = match ? Number(match[2]) : 0;
  const patch = match ? Number(match[3]) : 0;
  if (part === 'major') return `${major + 1}.0.0`;
  if (part === 'minor') return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

export function parseCreateTemplateDraft(
  draft: TemplateDraftForm,
): { ok: true; data: CreateTemplateInput } | { ok: false; error: string } {
  const result = CreateTemplateInputSchema.safeParse({
    slug: draft.slug.trim(),
    name: draft.name.trim(),
    description: draft.description.trim(),
    category: draft.category,
    tier: draft.tier,
    version: draft.version.trim(),
    tags: parseTagsInput(draft.tagsInput),
    defaultDesign: draft.defaultDesign,
    html: draft.html,
    css: draft.css,
    isActive: draft.isActive,
  });
  return result.success
    ? { ok: true, data: result.data }
    : { ok: false, error: result.error.issues[0]?.message ?? 'Check template fields before creating.' };
}

export function parseUpdateTemplateDraft(
  draft: TemplateDraftForm,
): { ok: true; data: UpdateTemplateInput } | { ok: false; error: string } {
  const result = UpdateTemplateInputSchema.safeParse({
    name: draft.name.trim(),
    description: draft.description.trim(),
    category: draft.category,
    tier: draft.tier,
    version: draft.version.trim(),
    tags: parseTagsInput(draft.tagsInput),
    defaultDesign: draft.defaultDesign,
    html: draft.html,
    css: draft.css,
    isActive: draft.isActive,
  });
  return result.success
    ? { ok: true, data: result.data }
    : { ok: false, error: result.error.issues[0]?.message ?? 'Check template fields before saving.' };
}
