import type { CreateTemplateInput } from '@nexcv/shared';

const COMPACT_ATS_HTML = `<article class="ats-page">
  {{#hasPersonal}}
  <header class="ats-header">
    <div class="ats-top">
      <div>
        {{#personal.fullName}}<h1 class="ats-name">{{personal.fullName}}</h1>{{/personal.fullName}}
        {{#personal.headline}}<span class="ats-headline">{{personal.headline}}</span>{{/personal.headline}}
      </div>
      {{#personal.photoUrl}}<img class="ats-photo" src="{{personal.photoUrl}}" alt="{{personal.fullName}}" />{{/personal.photoUrl}}
    </div>
    <p class="ats-contact">
      {{#personal.email}}<span>{{personal.email}}</span>{{/personal.email}}
      {{#personal.phone}}<span>{{personal.phone}}</span>{{/personal.phone}}
      {{#personal.location}}<span>{{personal.location}}</span>{{/personal.location}}
      {{#personal.linkedin}}<span>{{personal.linkedin}}</span>{{/personal.linkedin}}
      {{#personal.github}}<span>{{personal.github}}</span>{{/personal.github}}
      {{#personal.website}}<span>{{personal.website}}</span>{{/personal.website}}
    </p>
  </header>
  {{/hasPersonal}}

  {{#hasSummary}}
  <section class="ats-section">
    <h2 class="ats-title">Summary</h2>
    <div class="ats-rich">{{{summary}}}</div>
  </section>
  {{/hasSummary}}

  {{#hasSkills}}
  <section class="ats-section">
    <h2 class="ats-title">Skills</h2>
    {{#skills}}<p class="ats-skill"><strong>{{category}}:</strong> {{#hasItems}}{{itemsText}}{{/hasItems}}</p>{{/skills}}
  </section>
  {{/hasSkills}}

  {{#hasExperience}}
  <section class="ats-section">
    <h2 class="ats-title">Experience</h2>
    {{#experience}}
    <div class="ats-entry">
      <div class="ats-row">
        <span class="ats-lead"><strong>{{role}}</strong>, {{company}}{{#location}} ({{location}}){{/location}}</span>
        {{#dateRange}}<span class="ats-date">{{dateRange}}</span>{{/dateRange}}
      </div>
      {{#summary}}<div class="ats-rich">{{{summary}}}</div>{{/summary}}
      {{#hasHighlights}}<ul class="ats-list">{{#highlights}}<li>{{.}}</li>{{/highlights}}</ul>{{/hasHighlights}}
    </div>
    {{/experience}}
  </section>
  {{/hasExperience}}

  {{#hasProjects}}
  <section class="ats-section">
    <h2 class="ats-title">Projects</h2>
    {{#projects}}
    <div class="ats-entry">
      <div class="ats-row">
        <span class="ats-lead"><strong>{{name}}</strong>{{#role}} — {{role}}{{/role}}{{#url}} ({{url}}){{/url}}</span>
        {{#dateRange}}<span class="ats-date">{{dateRange}}</span>{{/dateRange}}
      </div>
      {{#description}}<p class="ats-text">{{description}}</p>{{/description}}
      {{#hasTechnologies}}<p class="ats-meta">Stack: {{technologiesText}}</p>{{/hasTechnologies}}
      {{#hasHighlights}}<ul class="ats-list">{{#highlights}}<li>{{.}}</li>{{/highlights}}</ul>{{/hasHighlights}}
    </div>
    {{/projects}}
  </section>
  {{/hasProjects}}

  {{#hasEducation}}
  <section class="ats-section">
    <h2 class="ats-title">Education</h2>
    {{#education}}
    <div class="ats-entry">
      <div class="ats-row">
        <span class="ats-lead"><strong>{{institution}}</strong> — {{degree}}{{#fieldOfStudy}} in {{fieldOfStudy}}{{/fieldOfStudy}}{{#gpa}} (GPA {{gpa}}){{/gpa}}</span>
        {{#dateRange}}<span class="ats-date">{{dateRange}}</span>{{/dateRange}}
      </div>
      {{#location}}<p class="ats-meta">{{location}}</p>{{/location}}
      {{#hasHighlights}}<ul class="ats-list">{{#highlights}}<li>{{.}}</li>{{/highlights}}</ul>{{/hasHighlights}}
    </div>
    {{/education}}
  </section>
  {{/hasEducation}}

  {{#hasCertifications}}
  <section class="ats-section">
    <h2 class="ats-title">Certifications</h2>
    {{#certifications}}
    <div class="ats-row ats-compact">
      <span><strong>{{name}}</strong>{{#issuer}} · {{issuer}}{{/issuer}}{{#credentialId}} · {{credentialId}}{{/credentialId}}</span>
      {{#issueDate}}<span class="ats-date">{{issueDate}}</span>{{/issueDate}}
    </div>
    {{/certifications}}
  </section>
  {{/hasCertifications}}

  {{#hasLanguages}}
  <section class="ats-section">
    <h2 class="ats-title">Languages</h2>
    <p class="ats-inline">{{#languages}}<span>{{name}}{{#proficiency}} ({{proficiency}}){{/proficiency}}</span>{{/languages}}</p>
  </section>
  {{/hasLanguages}}

  {{#hasReferences}}
  <section class="ats-section">
    <h2 class="ats-title">References</h2>
    {{#references}}
    <p class="ats-compact"><strong>{{name}}</strong>{{#title}}, {{title}}{{/title}}{{#company}} · {{company}}{{/company}}{{#email}} · {{email}}{{/email}}{{#phone}} · {{phone}}{{/phone}}</p>
    {{/references}}
  </section>
  {{/hasReferences}}
</article>`;

const COMPACT_ATS_CSS = `* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: var(--cv-font); font-size: calc(9.8pt * var(--cv-scale)); line-height: var(--cv-line-height); color: #111827; background: #ffffff; }
.ats-page { max-width: 210mm; margin: 0 auto; padding: 18px 24px; }
.ats-header { border-bottom: 1.5px solid var(--cv-accent); padding-bottom: 7px; }
.ats-top { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.ats-name { font-size: calc(17.5pt * var(--cv-scale)); font-weight: 700; color: #0f172a; display: inline; margin-right: 8px; }
.ats-headline { font-size: calc(10pt * var(--cv-scale)); color: var(--cv-accent); font-weight: 600; }
.ats-photo { width: 46px; height: 46px; border-radius: 6px; object-fit: cover; border: 1px solid #d1d5db; flex-shrink: 0; }
.ats-contact { display: flex; flex-wrap: wrap; gap: 2px 11px; margin-top: 4px; font-size: calc(8.4pt * var(--cv-scale)); color: #374151; }
.ats-section { margin-top: var(--cv-section-gap); }
.ats-title { font-size: calc(9pt * var(--cv-scale)); font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--cv-accent); border-bottom: 1px solid #d1d5db; padding-bottom: 2px; margin-bottom: 5px; }
.ats-entry { margin-bottom: 6px; break-inside: avoid; }
.ats-entry:last-child { margin-bottom: 0; }
.ats-row { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
.ats-lead { font-size: calc(9.8pt * var(--cv-scale)); color: #111827; }
.ats-date { font-size: calc(8.4pt * var(--cv-scale)); color: #4b5563; white-space: nowrap; }
.ats-meta { font-size: calc(8.5pt * var(--cv-scale)); color: #4b5563; }
.ats-rich, .ats-text { margin-top: 2px; color: #1f2937; }
.ats-list { margin: 2px 0 0 15px; color: #1f2937; }
.ats-list li { margin-bottom: 1px; }
.ats-skill, .ats-compact { margin-bottom: 2px; }
.ats-inline { display: flex; flex-wrap: wrap; gap: 2px 14px; }`;

export const compactAtsTemplate: CreateTemplateInput = {
  slug: 'compact-ats',
  name: 'Compact ATS',
  description:
    'High-density single-page ATS layout crafted for experienced professionals with extensive work histories.',
  category: 'ats',
  tier: 'free',
  version: '1.0.0',
  previewImageUrl: null,
  tags: ['ats', 'compact', 'single-page', 'high-density'],
  defaultDesign: {
    accentColor: '#1D4ED8',
    fontFamily: 'Source Sans 3',
    fontScale: 0.92,
    lineHeight: 1.35,
    sectionGap: 10,
  },
  html: COMPACT_ATS_HTML,
  css: COMPACT_ATS_CSS,
  isActive: true,
};
