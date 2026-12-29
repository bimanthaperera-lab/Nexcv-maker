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
    <div class="cv-contact">
      {{#personal.email}}<span>{{personal.email}}</span>{{/personal.email}}
      {{#personal.phone}}<span>{{personal.phone}}</span>{{/personal.phone}}
      {{#personal.location}}<span>{{personal.location}}</span>{{/personal.location}}
      {{#personal.website}}<span>{{personal.website}}</span>{{/personal.website}}
      {{#personal.linkedin}}<span>{{personal.linkedin}}</span>{{/personal.linkedin}}
      {{#personal.github}}<span>{{personal.github}}</span>{{/personal.github}}
    </div>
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
        <h3 class="cv-entry-title">{{role}}{{#company}} <span class="cv-muted">— {{company}}</span>{{/company}}</h3>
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
      <p class="cv-meta">{{degree}}{{#fieldOfStudy}} in {{fieldOfStudy}}{{/fieldOfStudy}}{{#location}} · {{location}}{{/location}}{{#gpa}} · GPA {{gpa}}{{/gpa}}</p>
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
        <strong>{{name}}</strong>{{#title}}, {{title}}{{/title}}{{#company}} at {{company}}{{/company}}
        <div class="cv-meta">{{#relationship}}{{relationship}}{{/relationship}}{{#email}} · {{email}}{{/email}}{{#phone}} · {{phone}}{{/phone}}</div>
      </div>
      {{/references}}
    </div>
  </section>
  {{/hasReferences}}
</article>`;

const CLASSIC_MINIMAL_CSS = `* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: var(--cv-font); font-size: calc(10.5pt * var(--cv-scale)); line-height: var(--cv-line-height); color: #111827; background: #ffffff; }
.cv-page { max-width: 210mm; margin: 0 auto; padding: 28px 34px; }
.cv-header { border-bottom: 1.5px solid var(--cv-accent); padding-bottom: 12px; }
.cv-header-main { display: flex; justify-content: space-between; align-items: center; gap: 16px; }
.cv-name { font-size: calc(21pt * var(--cv-scale)); font-weight: 700; letter-spacing: -0.02em; color: #0f172a; line-height: 1.15; }
.cv-headline { font-size: calc(11pt * var(--cv-scale)); color: var(--cv-accent); font-weight: 500; margin-top: 3px; }
.cv-photo { width: 120px; height: 120px; border-radius: 50%; object-fit: cover; border: 1.5px solid #e5e7eb; flex-shrink: 0; }
.cv-contact { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-top: 8px; font-size: calc(9pt * var(--cv-scale)); color: #4b5563; }
.cv-section { margin-top: var(--cv-section-gap); }
.cv-section-title { font-size: calc(9.5pt * var(--cv-scale)); font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--cv-accent); border-bottom: 1px solid #e5e7eb; padding-bottom: 3px; margin-bottom: 8px; }
.cv-entry { margin-bottom: 10px; break-inside: avoid; }
.cv-entry:last-child { margin-bottom: 0; }
.cv-row { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
.cv-entry-title { font-size: calc(10.5pt * var(--cv-scale)); font-weight: 600; color: #111827; }
.cv-muted { font-weight: 400; color: #4b5563; }
.cv-date { font-size: calc(9pt * var(--cv-scale)); color: #6b7280; white-space: nowrap; }
.cv-meta { font-size: calc(9pt * var(--cv-scale)); color: #4b5563; margin-top: 1px; }
.cv-rich, .cv-text { margin-top: 4px; color: #1f2937; }
.cv-rich p + p { margin-top: 4px; }
.cv-tech { margin-top: 3px; font-size: calc(8.8pt * var(--cv-scale)); color: var(--cv-accent); font-weight: 500; }
.cv-list { margin: 4px 0 0 16px; color: #1f2937; }
.cv-list li { margin-bottom: 2px; }
.cv-skill-row { margin-bottom: 3px; }
.cv-compact-row { margin-bottom: 4px; }
.cv-inline-list { display: flex; flex-wrap: wrap; gap: 4px 16px; }
.cv-ref-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 16px; }`;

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
    lineHeight: 1.45,
    sectionGap: 16,
  },
  html: CLASSIC_MINIMAL_HTML,
  css: CLASSIC_MINIMAL_CSS,
  isActive: true,
};
