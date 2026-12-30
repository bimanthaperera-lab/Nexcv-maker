import type { CreateTemplateInput } from '@nexcv/shared';

const CLASSIC_MINIMAL_HTML = `<article class="cv-page">
  {{#hasPersonal}}
  <header class="cv-header">
    <div class="cv-header-main">
      <div class="cv-identity">
        {{#personal.fullName}}<h1 class="cv-name">{{personal.fullName}}</h1>{{/personal.fullName}}
        {{#personal.headline}}<p class="cv-headline">{{personal.headline}}</p>{{/personal.headline}}
      </div>
      {{#personal.photoUrl}}<img class="cv-photo" src="{{personal.photoUrl}}" alt="{{personal.fullName}}" />{{/personal.photoUrl}}
    </div>
    <div class="cv-contact">{{#personal.email}}<span>{{personal.email}}</span>{{/personal.email}}{{#personal.phone}}<span>{{personal.phone}}</span>{{/personal.phone}}{{#personal.location}}<span>{{personal.location}}</span>{{/personal.location}}{{#personal.website}}<span>{{personal.website}}</span>{{/personal.website}}{{#personal.linkedin}}<span>{{personal.linkedin}}</span>{{/personal.linkedin}}{{#personal.github}}<span>{{personal.github}}</span>{{/personal.github}}</div>
  </header>
  {{/hasPersonal}}

  {{#hasSummary}}
  <section class="cv-section">
    <h2 class="cv-section-title">Summary</h2>
    <div class="cv-rich">{{{summary}}}</div>
  </section>
  {{/hasSummary}}

  {{#hasExperience}}
  <section class="cv-section">
    <h2 class="cv-section-title">Experience</h2>
    {{#experience}}
    <div class="cv-entry">
      <div class="cv-row">
        <h3 class="cv-entry-title">{{#role}}{{role}}{{/role}}{{#company}}{{#role}} <span class="cv-muted">— {{company}}</span>{{/role}}{{^role}}{{company}}{{/role}}{{/company}}</h3>
        {{#dateRange}}<span class="cv-date">{{dateRange}}</span>{{/dateRange}}
      </div>
      {{#location}}<p class="cv-meta">{{location}}</p>{{/location}}
      {{#summary}}<div class="cv-rich">{{{summary}}}</div>{{/summary}}
      {{#hasHighlights}}<ul class="cv-list">{{#highlights}}<li>{{.}}</li>{{/highlights}}</ul>{{/hasHighlights}}
    </div>
    {{/experience}}
  </section>
  {{/hasExperience}}

  {{#hasProjects}}
  <section class="cv-section">
    <h2 class="cv-section-title">Projects</h2>
    {{#projects}}
    <div class="cv-entry">
      <div class="cv-row">
        <h3 class="cv-entry-title">{{name}}{{#role}} <span class="cv-muted">({{role}})</span>{{/role}}</h3>
        {{#dateRange}}<span class="cv-date">{{dateRange}}</span>{{/dateRange}}
      </div>
      {{#url}}<p class="cv-meta">{{url}}</p>{{/url}}
      {{#description}}<p class="cv-text">{{description}}</p>{{/description}}
      {{#hasTechnologies}}<p class="cv-tech">{{technologiesText}}</p>{{/hasTechnologies}}
      {{#hasHighlights}}<ul class="cv-list">{{#highlights}}<li>{{.}}</li>{{/highlights}}</ul>{{/hasHighlights}}
    </div>
    {{/projects}}
  </section>
  {{/hasProjects}}

  {{#hasEducation}}
  <section class="cv-section">
    <h2 class="cv-section-title">Education</h2>
    {{#education}}
    <div class="cv-entry">
      <div class="cv-row">
        <h3 class="cv-entry-title">{{institution}}</h3>
        {{#dateRange}}<span class="cv-date">{{dateRange}}</span>{{/dateRange}}
      </div>
      <p class="cv-meta">{{#degree}}<span>{{degree}}{{#fieldOfStudy}} in {{fieldOfStudy}}{{/fieldOfStudy}}</span>{{/degree}}{{^degree}}{{#fieldOfStudy}}<span>{{fieldOfStudy}}</span>{{/fieldOfStudy}}{{/degree}}{{#location}}<span>{{location}}</span>{{/location}}{{#gpa}}<span>GPA {{gpa}}</span>{{/gpa}}</p>
      {{#hasHighlights}}<ul class="cv-list">{{#highlights}}<li>{{.}}</li>{{/highlights}}</ul>{{/hasHighlights}}
    </div>
    {{/education}}
  </section>
  {{/hasEducation}}

  {{#hasSkills}}
  <section class="cv-section">
    <h2 class="cv-section-title">Skills</h2>
    <div class="cv-skills">
      {{#skills}}<p class="cv-skill-row"><strong>{{category}}:</strong> {{#hasItems}}{{itemsText}}{{/hasItems}}</p>{{/skills}}
    </div>
  </section>
  {{/hasSkills}}

  {{#hasCertifications}}
  <section class="cv-section">
    <h2 class="cv-section-title">Certifications</h2>
    {{#certifications}}
    <div class="cv-row cv-compact-row">
      <span><strong>{{name}}</strong>{{#issuer}} — {{issuer}}{{/issuer}}{{#credentialId}} ({{credentialId}}){{/credentialId}}</span>
      {{#issueDate}}<span class="cv-date">{{issueDate}}{{#expiryDate}} – {{expiryDate}}{{/expiryDate}}</span>{{/issueDate}}
    </div>
    {{/certifications}}
  </section>
  {{/hasCertifications}}

  {{#hasLanguages}}
  <section class="cv-section">
    <h2 class="cv-section-title">Languages</h2>
    <p class="cv-inline-list">{{#languages}}<span class="cv-inline-item"><strong>{{name}}</strong>{{#proficiency}} ({{proficiency}}){{/proficiency}}</span>{{/languages}}</p>
  </section>
  {{/hasLanguages}}

  {{#hasReferences}}
  <section class="cv-section">
    <h2 class="cv-section-title">References</h2>
    <div class="cv-ref-grid">
      {{#references}}
      <div class="cv-ref">
        <strong>{{name}}</strong>{{#title}}, {{title}}{{/title}}{{#company}}{{#title}} at {{company}}{{/title}}{{^title}}, {{company}}{{/title}}{{/company}}
        <div class="cv-meta">{{#relationship}}<span>{{relationship}}</span>{{/relationship}}{{#email}}<span>{{email}}</span>{{/email}}{{#phone}}<span>{{phone}}</span>{{/phone}}</div>
      </div>
      {{/references}}
    </div>
  </section>
  {{/hasReferences}}
</article>`;

const CLASSIC_MINIMAL_CSS = `* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: var(--cv-font); font-size: calc(10pt * var(--cv-scale)); line-height: var(--cv-line-height); color: #1e293b; background: #ffffff; -webkit-font-smoothing: antialiased; }
.cv-page { max-width: 210mm; margin: 0 auto; padding: 30px 36px; }
.cv-header { border-bottom: 2px solid var(--cv-accent); padding-bottom: 14px; }
.cv-header-main { display: flex; justify-content: space-between; align-items: center; gap: 20px; }
.cv-identity { flex: 1; min-width: 0; }
.cv-name { font-size: calc(22pt * var(--cv-scale)); font-weight: 700; letter-spacing: -0.025em; color: #0f172a; line-height: 1.12; }
.cv-headline { font-size: calc(10.6pt * var(--cv-scale)); color: var(--cv-accent); font-weight: 500; margin-top: 5px; line-height: 1.35; }
.cv-photo { width: 120px; height: 120px; border-radius: 50%; object-fit: cover; object-position: top center; border: 3px solid #ffffff; box-shadow: 0 0 0 1.5px #cbd5e1, 0 4px 12px rgba(15, 23, 42, 0.08); flex-shrink: 0; }
.cv-contact { display: flex; flex-wrap: wrap; align-items: center; row-gap: 3px; margin-top: 10px; font-size: calc(8.7pt * var(--cv-scale)); color: #475569; }
.cv-contact:empty { display: none; }
.cv-contact span + span::before { content: "·"; margin: 0 8px; color: #cbd5e1; font-weight: 700; }
.cv-section { margin-top: var(--cv-section-gap); }
.cv-section-title { font-size: calc(8.8pt * var(--cv-scale)); font-weight: 700; text-transform: uppercase; letter-spacing: 0.11em; color: var(--cv-accent); border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin-bottom: 9px; break-after: avoid; page-break-after: avoid; }
.cv-entry { margin-bottom: 11px; break-inside: avoid; page-break-inside: avoid; }
.cv-entry:last-child { margin-bottom: 0; }
.cv-row { display: flex; justify-content: space-between; align-items: baseline; gap: 14px; }
.cv-entry-title { font-size: calc(10.4pt * var(--cv-scale)); font-weight: 600; color: #0f172a; line-height: 1.3; }
.cv-muted { font-weight: 400; color: #475569; }
.cv-date { font-size: calc(8.6pt * var(--cv-scale)); color: #64748b; white-space: nowrap; font-variant-numeric: tabular-nums; }
.cv-meta { font-size: calc(8.7pt * var(--cv-scale)); color: #64748b; margin-top: 2px; }
.cv-meta:empty { display: none; }
.cv-meta span + span::before { content: "·"; margin: 0 6px; color: #cbd5e1; font-weight: 700; }
.cv-rich, .cv-text { margin-top: 4px; color: #334155; }
.cv-rich p + p { margin-top: 4px; }
.cv-rich ul, .cv-rich ol { margin: 4px 0 0 16px; }
.cv-rich a { color: var(--cv-accent); }
.cv-tech { margin-top: 4px; font-size: calc(8.5pt * var(--cv-scale)); color: var(--cv-accent); font-weight: 600; letter-spacing: 0.01em; }
.cv-list { margin: 5px 0 0 16px; color: #334155; }
.cv-list li { margin-bottom: 2.5px; padding-left: 2px; }
.cv-list li::marker { color: var(--cv-accent); }
.cv-skills { display: grid; gap: 4px; }
.cv-skill-row { color: #334155; }
.cv-skill-row strong { color: #0f172a; font-weight: 600; }
.cv-compact-row { margin-bottom: 5px; break-inside: avoid; page-break-inside: avoid; }
.cv-compact-row:last-child { margin-bottom: 0; }
.cv-inline-list { display: flex; flex-wrap: wrap; gap: 4px 18px; color: #334155; }
.cv-ref-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 18px; }
.cv-ref { break-inside: avoid; page-break-inside: avoid; padding-left: 10px; border-left: 2px solid #e2e8f0; }
.cv-ref strong { color: #0f172a; }
@media print { .cv-page { padding: 0; max-width: none; } }`;

export const classicMinimalTemplate: CreateTemplateInput = {
  slug: 'classic-minimal',
  name: 'Classic Minimal',
  description:
    'Clean single-column editorial resume engineered for effortless ATS parsing and timeless readability.',
  category: 'ats',
  tier: 'free',
  version: '1.0.0',
  previewImageUrl: null,
  tags: ['ats', 'minimal', 'single-column', 'editorial'],
  defaultDesign: {
    accentColor: '#1E3A8A',
    fontFamily: 'Inter',
    fontScale: 1,
    lineHeight: 1.46,
    sectionGap: 16,
  },
  html: CLASSIC_MINIMAL_HTML,
  css: CLASSIC_MINIMAL_CSS,
  isActive: true,
};
