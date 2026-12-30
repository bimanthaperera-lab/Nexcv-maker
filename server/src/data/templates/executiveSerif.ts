import type { CreateTemplateInput } from '@nexcv/shared';

const EXECUTIVE_SERIF_HTML = `<article class="exec-page">
  {{#hasPersonal}}
  <header class="exec-header">
    <div class="exec-header-row">
      {{#personal.photoUrl}}<img class="exec-photo" src="{{personal.photoUrl}}" alt="{{personal.fullName}}" />{{/personal.photoUrl}}
      <div class="exec-identity">
        {{#personal.fullName}}<h1 class="exec-name">{{personal.fullName}}</h1>{{/personal.fullName}}
        {{#personal.headline}}<p class="exec-headline">{{personal.headline}}</p>{{/personal.headline}}
        <div class="exec-contact">{{#personal.location}}<span>{{personal.location}}</span>{{/personal.location}}{{#personal.email}}<span>{{personal.email}}</span>{{/personal.email}}{{#personal.phone}}<span>{{personal.phone}}</span>{{/personal.phone}}{{#personal.linkedin}}<span>{{personal.linkedin}}</span>{{/personal.linkedin}}{{#personal.website}}<span>{{personal.website}}</span>{{/personal.website}}{{#personal.github}}<span>{{personal.github}}</span>{{/personal.github}}</div>
      </div>
    </div>
  </header>
  {{/hasPersonal}}

  {{#hasSummary}}
  <section class="exec-section">
    <h2 class="exec-title">Executive Profile</h2>
    <div class="exec-rich">{{{summary}}}</div>
  </section>
  {{/hasSummary}}

  {{#hasExperience}}
  <section class="exec-section">
    <h2 class="exec-title">Leadership &amp; Experience</h2>
    {{#experience}}
    <div class="exec-entry">
      <div class="exec-row">
        <h3 class="exec-role">{{#company}}{{company}}{{/company}}{{#location}}{{#company}}, {{/company}}<span class="exec-loc">{{location}}</span>{{/location}}</h3>
        {{#dateRange}}<span class="exec-date">{{dateRange}}</span>{{/dateRange}}
      </div>
      {{#role}}<p class="exec-position">{{role}}</p>{{/role}}
      {{#summary}}<div class="exec-rich">{{{summary}}}</div>{{/summary}}
      {{#hasHighlights}}<ul class="exec-list">{{#highlights}}<li>{{.}}</li>{{/highlights}}</ul>{{/hasHighlights}}
    </div>
    {{/experience}}
  </section>
  {{/hasExperience}}

  {{#hasProjects}}
  <section class="exec-section">
    <h2 class="exec-title">Key Initiatives</h2>
    {{#projects}}
    <div class="exec-entry">
      <div class="exec-row">
        <h3 class="exec-role">{{name}}{{#role}} — <span class="exec-loc">{{role}}</span>{{/role}}</h3>
        {{#dateRange}}<span class="exec-date">{{dateRange}}</span>{{/dateRange}}
      </div>
      {{#url}}<p class="exec-meta">{{url}}</p>{{/url}}
      {{#description}}<p class="exec-text">{{description}}</p>{{/description}}
      {{#hasTechnologies}}<p class="exec-meta">Focus: {{technologiesText}}</p>{{/hasTechnologies}}
      {{#hasHighlights}}<ul class="exec-list">{{#highlights}}<li>{{.}}</li>{{/highlights}}</ul>{{/hasHighlights}}
    </div>
    {{/projects}}
  </section>
  {{/hasProjects}}

  {{#hasEducation}}
  <section class="exec-section">
    <h2 class="exec-title">Education</h2>
    {{#education}}
    <div class="exec-entry">
      <div class="exec-row">
        <h3 class="exec-role">{{institution}}</h3>
        {{#dateRange}}<span class="exec-date">{{dateRange}}</span>{{/dateRange}}
      </div>
      <p class="exec-meta">{{#degree}}<span>{{degree}}{{#fieldOfStudy}}, {{fieldOfStudy}}{{/fieldOfStudy}}</span>{{/degree}}{{^degree}}{{#fieldOfStudy}}<span>{{fieldOfStudy}}</span>{{/fieldOfStudy}}{{/degree}}{{#location}}<span>{{location}}</span>{{/location}}{{#gpa}}<span>GPA {{gpa}}</span>{{/gpa}}</p>
      {{#hasHighlights}}<ul class="exec-list">{{#highlights}}<li>{{.}}</li>{{/highlights}}</ul>{{/hasHighlights}}
    </div>
    {{/education}}
  </section>
  {{/hasEducation}}

  {{#hasSkills}}
  <section class="exec-section">
    <h2 class="exec-title">Core Competencies</h2>
    {{#skills}}<p class="exec-skill"><strong>{{category}}:</strong> {{#hasItems}}{{itemsText}}{{/hasItems}}</p>{{/skills}}
  </section>
  {{/hasSkills}}

  {{#hasCertifications}}
  <section class="exec-section">
    <h2 class="exec-title">Board Credentials &amp; Certifications</h2>
    {{#certifications}}
    <div class="exec-row exec-compact">
      <span><strong>{{name}}</strong>{{#issuer}}, {{issuer}}{{/issuer}}{{#credentialId}} ({{credentialId}}){{/credentialId}}</span>
      {{#issueDate}}<span class="exec-date">{{issueDate}}</span>{{/issueDate}}
    </div>
    {{/certifications}}
  </section>
  {{/hasCertifications}}

  {{#hasLanguages}}
  <section class="exec-section">
    <h2 class="exec-title">Languages</h2>
    <p class="exec-inline">{{#languages}}<span><strong>{{name}}</strong>{{#proficiency}} — {{proficiency}}{{/proficiency}}</span>{{/languages}}</p>
  </section>
  {{/hasLanguages}}

  {{#hasReferences}}
  <section class="exec-section">
    <h2 class="exec-title">Executive References</h2>
    {{#references}}
    <div class="exec-compact">
      <div><strong>{{name}}</strong>{{#title}}, {{title}}{{/title}}{{#company}}, {{company}}{{/company}}</div>
      <div class="exec-meta">{{#relationship}}<span>{{relationship}}</span>{{/relationship}}{{#email}}<span>{{email}}</span>{{/email}}{{#phone}}<span>{{phone}}</span>{{/phone}}</div>
    </div>
    {{/references}}
  </section>
  {{/hasReferences}}
</article>`;

const EXECUTIVE_SERIF_CSS = `* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: var(--cv-font); font-size: calc(9.8pt * var(--cv-scale)); line-height: var(--cv-line-height); color: #1c1917; background: #ffffff; -webkit-font-smoothing: antialiased; }
.exec-page { max-width: 210mm; margin: 0 auto; padding: 30px 38px; }
.exec-header { border-bottom: 3px double var(--cv-accent); padding-bottom: 14px; }
.exec-header-row { display: flex; align-items: center; gap: 20px; }
.exec-header-row:not(:has(.exec-photo)) { justify-content: center; text-align: center; }
.exec-header-row:not(:has(.exec-photo)) .exec-contact { justify-content: center; }
.exec-identity { flex: 1; min-width: 0; }
.exec-photo { width: 120px; height: 120px; border-radius: 50%; object-fit: cover; object-position: top center; border: 3px solid #ffffff; box-shadow: 0 0 0 1.5px var(--cv-accent), 0 4px 12px rgba(28, 25, 23, 0.1); flex-shrink: 0; }
.exec-name { font-size: calc(21pt * var(--cv-scale)); font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: #0f172a; line-height: 1.15; }
.exec-headline { font-size: calc(10.4pt * var(--cv-scale)); color: var(--cv-accent); font-style: italic; margin-top: 4px; line-height: 1.38; }
.exec-contact { display: flex; flex-wrap: wrap; align-items: center; row-gap: 3px; margin-top: 9px; font-family: system-ui, -apple-system, sans-serif; font-size: calc(8.4pt * var(--cv-scale)); color: #57534e; }
.exec-contact:empty { display: none; }
.exec-contact span + span::before { content: "·"; margin: 0 8px; color: #a8a29e; }
.exec-section { margin-top: var(--cv-section-gap); }
.exec-title { font-family: system-ui, -apple-system, sans-serif; font-size: calc(8.6pt * var(--cv-scale)); font-weight: 700; text-transform: uppercase; letter-spacing: 0.15em; color: var(--cv-accent); border-bottom: 1px solid #d6d3d1; padding-bottom: 4px; margin-bottom: 10px; break-after: avoid; page-break-after: avoid; }
.exec-entry { margin-bottom: 12px; break-inside: avoid; page-break-inside: avoid; }
.exec-entry:last-child { margin-bottom: 0; }
.exec-row { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
.exec-role { font-size: calc(10.5pt * var(--cv-scale)); font-weight: 700; color: #0f172a; }
.exec-loc { font-weight: 400; color: #57534e; }
.exec-position { font-style: italic; color: var(--cv-accent); font-size: calc(9.8pt * var(--cv-scale)); margin-top: 2px; }
.exec-date { font-family: system-ui, -apple-system, sans-serif; font-size: calc(8.5pt * var(--cv-scale)); color: #57534e; white-space: nowrap; font-variant-numeric: tabular-nums; }
.exec-meta { font-family: system-ui, -apple-system, sans-serif; font-size: calc(8.6pt * var(--cv-scale)); color: #57534e; margin-top: 2px; }
.exec-meta:empty { display: none; }
.exec-meta span + span::before { content: "·"; margin: 0 6px; color: #a8a29e; }
.exec-rich, .exec-text { margin-top: 5px; color: #292524; }
.exec-rich p + p { margin-top: 4px; }
.exec-rich ul, .exec-rich ol { margin: 4px 0 0 16px; }
.exec-rich a { color: var(--cv-accent); }
.exec-list { margin: 5px 0 0 18px; color: #292524; }
.exec-list li { margin-bottom: 3px; }
.exec-list li::marker { color: var(--cv-accent); }
.exec-skill, .exec-compact { margin-bottom: 5px; break-inside: avoid; page-break-inside: avoid; }
.exec-skill:last-child, .exec-compact:last-child { margin-bottom: 0; }
.exec-inline { display: flex; flex-wrap: wrap; gap: 4px 20px; }
@media print { .exec-page { padding: 0; max-width: none; } }`;

export const executiveSerifTemplate: CreateTemplateInput = {
  slug: 'executive-serif',
  name: 'Executive Serif',
  description:
    'Authoritative serif-accented leadership resume tailored for director, VP, and C-suite mandates.',
  category: 'executive',
  tier: 'pro',
  version: '1.0.0',
  previewImageUrl: null,
  tags: ['executive', 'serif', 'leadership', 'pro'],
  defaultDesign: {
    accentColor: '#1E3A5F',
    fontFamily: 'Merriweather',
    fontScale: 1,
    lineHeight: 1.52,
    sectionGap: 17,
  },
  html: EXECUTIVE_SERIF_HTML,
  css: EXECUTIVE_SERIF_CSS,
  isActive: true,
};
