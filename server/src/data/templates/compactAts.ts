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
    <p class="ats-contact">{{#personal.email}}<span>{{personal.email}}</span>{{/personal.email}}{{#personal.phone}}<span>{{personal.phone}}</span>{{/personal.phone}}{{#personal.location}}<span>{{personal.location}}</span>{{/personal.location}}{{#personal.linkedin}}<span>{{personal.linkedin}}</span>{{/personal.linkedin}}{{#personal.github}}<span>{{personal.github}}</span>{{/personal.github}}{{#personal.website}}<span>{{personal.website}}</span>{{/personal.website}}</p>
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
        <span class="ats-lead">{{#role}}<strong>{{role}}</strong>{{/role}}{{#company}}{{#role}}, {{/role}}{{company}}{{/company}}{{#location}} ({{location}}){{/location}}</span>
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
        <span class="ats-lead">{{#institution}}<strong>{{institution}}</strong>{{/institution}}{{#degree}}{{#institution}} — {{/institution}}{{degree}}{{#fieldOfStudy}} in {{fieldOfStudy}}{{/fieldOfStudy}}{{/degree}}{{^degree}}{{#fieldOfStudy}}{{#institution}} — {{/institution}}{{fieldOfStudy}}{{/fieldOfStudy}}{{/degree}}{{#gpa}} (GPA {{gpa}}){{/gpa}}</span>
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
    <div class="ats-compact">
      <div><strong>{{name}}</strong>{{#title}}, {{title}}{{/title}}{{#company}} — {{company}}{{/company}}</div>
      <div class="ats-meta">{{#relationship}}<span>{{relationship}}</span>{{/relationship}}{{#email}}<span>{{email}}</span>{{/email}}{{#phone}}<span>{{phone}}</span>{{/phone}}</div>
    </div>
    {{/references}}
  </section>
  {{/hasReferences}}
</article>`;

const COMPACT_ATS_CSS = `* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: var(--cv-font); font-size: calc(9.3pt * var(--cv-scale)); line-height: var(--cv-line-height); color: #1e293b; background: #ffffff; -webkit-font-smoothing: antialiased; }
.ats-page { max-width: 210mm; margin: 0 auto; padding: 20px 26px; }
.ats-header { border-bottom: 2px solid var(--cv-accent); padding-bottom: 10px; }
.ats-top { display: flex; justify-content: space-between; align-items: center; gap: 16px; }
.ats-name { font-size: calc(18.5pt * var(--cv-scale)); font-weight: 700; letter-spacing: -0.02em; color: #0f172a; line-height: 1.12; display: block; }
.ats-headline { font-size: calc(9.8pt * var(--cv-scale)); color: var(--cv-accent); font-weight: 600; display: block; margin-top: 3px; }
.ats-photo { width: 108px; height: 108px; border-radius: 10px; object-fit: cover; object-position: top center; border: 2px solid #ffffff; box-shadow: 0 0 0 1px #cbd5e1, 0 3px 8px rgba(15, 23, 42, 0.08); flex-shrink: 0; }
.ats-contact { display: flex; flex-wrap: wrap; align-items: center; row-gap: 2px; margin-top: 7px; font-size: calc(8.4pt * var(--cv-scale)); color: #475569; }
.ats-contact:empty { display: none; }
.ats-contact span + span::before { content: "·"; margin: 0 7px; color: #cbd5e1; font-weight: 700; }
.ats-section { margin-top: var(--cv-section-gap); }
.ats-title { font-size: calc(8.6pt * var(--cv-scale)); font-weight: 700; text-transform: uppercase; letter-spacing: 0.09em; color: var(--cv-accent); border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; margin-bottom: 6px; break-after: avoid; page-break-after: avoid; }
.ats-entry { margin-bottom: 8px; break-inside: avoid; page-break-inside: avoid; }
.ats-entry:last-child { margin-bottom: 0; }
.ats-row { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
.ats-lead { font-size: calc(9.8pt * var(--cv-scale)); color: #0f172a; line-height: 1.28; }
.ats-lead strong { font-weight: 700; }
.ats-date { font-size: calc(8.2pt * var(--cv-scale)); color: #64748b; white-space: nowrap; font-variant-numeric: tabular-nums; }
.ats-meta { font-size: calc(8.3pt * var(--cv-scale)); color: #475569; margin-top: 1px; }
.ats-meta:empty { display: none; }
.ats-meta span + span::before { content: "·"; margin: 0 6px; color: #cbd5e1; font-weight: 700; }
.ats-rich, .ats-text { margin-top: 3px; color: #334155; }
.ats-rich p + p { margin-top: 4px; }
.ats-rich ul, .ats-rich ol { margin: 4px 0 0 16px; }
.ats-rich a { color: var(--cv-accent); }
.ats-list { margin: 3px 0 0 15px; color: #334155; }
.ats-list li { margin-bottom: 2px; }
.ats-list li::marker { color: var(--cv-accent); }
.ats-skill { margin-bottom: 3px; color: #334155; }
.ats-skill strong { color: #0f172a; }
.ats-compact { margin-bottom: 3px; break-inside: avoid; page-break-inside: avoid; }
.ats-compact:last-child { margin-bottom: 0; }
.ats-inline { display: flex; flex-wrap: wrap; gap: 2px 16px; color: #334155; }
@media print { .ats-page { padding: 0; max-width: none; } }`;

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
    fontScale: 0.96,
    lineHeight: 1.38,
    sectionGap: 12,
  },
  html: COMPACT_ATS_HTML,
  css: COMPACT_ATS_CSS,
  isActive: true,
};
