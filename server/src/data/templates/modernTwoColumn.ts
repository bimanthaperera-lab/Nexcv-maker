import type { CreateTemplateInput } from '@nexcv/shared';

const MODERN_TWO_COLUMN_HTML = `<article class="cv-layout">
  <aside class="cv-sidebar">
    {{#hasPersonal}}
    <div class="sb-profile">
      {{#personal.photoUrl}}<img class="sb-photo" src="{{personal.photoUrl}}" alt="{{personal.fullName}}" />{{/personal.photoUrl}}
      {{#personal.fullName}}<h1 class="sb-name">{{personal.fullName}}</h1>{{/personal.fullName}}
      {{#personal.headline}}<p class="sb-headline">{{personal.headline}}</p>{{/personal.headline}}
    </div>
    <section class="sb-section">
      <h2 class="sb-title">Contact</h2>
      <ul class="sb-contact">
        {{#personal.email}}<li>{{personal.email}}</li>{{/personal.email}}
        {{#personal.phone}}<li>{{personal.phone}}</li>{{/personal.phone}}
        {{#personal.location}}<li>{{personal.location}}</li>{{/personal.location}}
        {{#personal.website}}<li>{{personal.website}}</li>{{/personal.website}}
        {{#personal.linkedin}}<li>{{personal.linkedin}}</li>{{/personal.linkedin}}
        {{#personal.github}}<li>{{personal.github}}</li>{{/personal.github}}
      </ul>
    </section>
    {{/hasPersonal}}

    {{#hasSkills}}
    <section class="sb-section">
      <h2 class="sb-title">Skills</h2>
      {{#skills}}
      <div class="sb-skill-group">
        <h3 class="sb-skill-cat">{{category}}</h3>
        {{#hasItems}}<p class="sb-skill-items">{{itemsText}}</p>{{/hasItems}}
      </div>
      {{/skills}}
    </section>
    {{/hasSkills}}

    {{#hasLanguages}}
    <section class="sb-section">
      <h2 class="sb-title">Languages</h2>
      <ul class="sb-list">
        {{#languages}}<li><strong>{{name}}</strong>{{#proficiency}} · {{proficiency}}{{/proficiency}}</li>{{/languages}}
      </ul>
    </section>
    {{/hasLanguages}}

    {{#hasCertifications}}
    <section class="sb-section">
      <h2 class="sb-title">Certifications</h2>
      {{#certifications}}
      <div class="sb-cert">
        <div class="sb-cert-name">{{name}}</div>
        <div class="sb-cert-meta">{{#issuer}}{{issuer}}{{/issuer}}{{#issueDate}} · {{issueDate}}{{/issueDate}}</div>
      </div>
      {{/certifications}}
    </section>
    {{/hasCertifications}}
  </aside>

  <main class="cv-main">
    {{#hasSummary}}
    <section class="main-section">
      <h2 class="main-title">Profile</h2>
      <div class="main-rich">{{{summary}}}</div>
    </section>
    {{/hasSummary}}

    {{#hasExperience}}
    <section class="main-section">
      <h2 class="main-title">Experience</h2>
      {{#experience}}
      <div class="main-entry">
        <div class="main-row">
          <h3 class="main-entry-title">{{role}}</h3>
          {{#dateRange}}<span class="main-date">{{dateRange}}</span>{{/dateRange}}
        </div>
        <p class="main-sub">{{company}}{{#location}} · {{location}}{{/location}}</p>
        {{#summary}}<div class="main-rich">{{{summary}}}</div>{{/summary}}
        {{#hasHighlights}}<ul class="main-list">{{#highlights}}<li>{{.}}</li>{{/highlights}}</ul>{{/hasHighlights}}
      </div>
      {{/experience}}
    </section>
    {{/hasExperience}}

    {{#hasProjects}}
    <section class="main-section">
      <h2 class="main-title">Projects</h2>
      {{#projects}}
      <div class="main-entry">
        <div class="main-row">
          <h3 class="main-entry-title">{{name}}{{#role}} <span class="main-role">— {{role}}</span>{{/role}}</h3>
          {{#dateRange}}<span class="main-date">{{dateRange}}</span>{{/dateRange}}
        </div>
        {{#url}}<p class="main-sub">{{url}}</p>{{/url}}
        {{#description}}<p class="main-text">{{description}}</p>{{/description}}
        {{#hasTechnologies}}<p class="main-tech">{{technologiesText}}</p>{{/hasTechnologies}}
        {{#hasHighlights}}<ul class="main-list">{{#highlights}}<li>{{.}}</li>{{/highlights}}</ul>{{/hasHighlights}}
      </div>
      {{/projects}}
    </section>
    {{/hasProjects}}

    {{#hasEducation}}
    <section class="main-section">
      <h2 class="main-title">Education</h2>
      {{#education}}
      <div class="main-entry">
        <div class="main-row">
          <h3 class="main-entry-title">{{degree}}{{#fieldOfStudy}}, {{fieldOfStudy}}{{/fieldOfStudy}}</h3>
          {{#dateRange}}<span class="main-date">{{dateRange}}</span>{{/dateRange}}
        </div>
        <p class="main-sub">{{institution}}{{#location}} · {{location}}{{/location}}{{#gpa}} · GPA {{gpa}}{{/gpa}}</p>
        {{#hasHighlights}}<ul class="main-list">{{#highlights}}<li>{{.}}</li>{{/highlights}}</ul>{{/hasHighlights}}
      </div>
      {{/education}}
    </section>
    {{/hasEducation}}

    {{#hasReferences}}
    <section class="main-section">
      <h2 class="main-title">References</h2>
      {{#references}}
      <div class="main-entry">
        <strong>{{name}}</strong>{{#title}} — {{title}}{{/title}}{{#company}}, {{company}}{{/company}}
        <p class="main-sub">{{#relationship}}{{relationship}}{{/relationship}}{{#email}} · {{email}}{{/email}}{{#phone}} · {{phone}}{{/phone}}</p>
      </div>
      {{/references}}
    </section>
    {{/hasReferences}}
  </main>
</article>`;

const MODERN_TWO_COLUMN_CSS = `* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: var(--cv-font); font-size: calc(10pt * var(--cv-scale)); line-height: var(--cv-line-height); color: #1f2937; background: #ffffff; }
.cv-layout { display: grid; grid-template-columns: 31% 69%; min-height: 297mm; max-width: 210mm; margin: 0 auto; }
.cv-sidebar { background: #f8fafc; border-right: 1px solid #e2e8f0; padding: 26px 18px; }
.sb-profile { margin-bottom: 18px; }
.sb-photo { width: 136px; height: 136px; border-radius: 14px; object-fit: cover; border: 2px solid var(--cv-accent); margin-bottom: 10px; display: block; }
.sb-name { font-size: calc(17pt * var(--cv-scale)); font-weight: 700; color: #0f172a; line-height: 1.15; letter-spacing: -0.02em; }
.sb-headline { font-size: calc(9.5pt * var(--cv-scale)); color: var(--cv-accent); font-weight: 600; margin-top: 4px; }
.sb-section { margin-top: var(--cv-section-gap); }
.sb-title { font-size: calc(8.5pt * var(--cv-scale)); font-weight: 700; text-transform: uppercase; letter-spacing: 0.09em; color: var(--cv-accent); border-bottom: 1.5px solid var(--cv-accent); padding-bottom: 3px; margin-bottom: 7px; }
.sb-contact, .sb-list { list-style: none; font-size: calc(8.8pt * var(--cv-scale)); color: #334155; }
.sb-contact li, .sb-list li { margin-bottom: 4px; word-break: break-word; }
.sb-skill-group { margin-bottom: 8px; }
.sb-skill-cat { font-size: calc(8.8pt * var(--cv-scale)); font-weight: 700; color: #0f172a; }
.sb-skill-items { font-size: calc(8.6pt * var(--cv-scale)); color: #475569; margin-top: 1px; }
.sb-cert { margin-bottom: 7px; }
.sb-cert-name { font-size: calc(8.8pt * var(--cv-scale)); font-weight: 600; color: #0f172a; }
.sb-cert-meta { font-size: calc(8.2pt * var(--cv-scale)); color: #64748b; }
.cv-main { padding: 26px 26px; }
.main-section { margin-bottom: var(--cv-section-gap); }
.main-section:last-child { margin-bottom: 0; }
.main-title { font-size: calc(10pt * var(--cv-scale)); font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #0f172a; border-left: 3px solid var(--cv-accent); padding-left: 8px; margin-bottom: 9px; }
.main-entry { margin-bottom: 11px; break-inside: avoid; }
.main-entry:last-child { margin-bottom: 0; }
.main-row { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
.main-entry-title { font-size: calc(10.5pt * var(--cv-scale)); font-weight: 600; color: #0f172a; }
.main-role { font-weight: 400; color: #64748b; }
.main-date { font-size: calc(8.5pt * var(--cv-scale)); color: #64748b; white-space: nowrap; }
.main-sub { font-size: calc(9pt * var(--cv-scale)); color: var(--cv-accent); font-weight: 500; margin-top: 1px; }
.main-rich, .main-text { margin-top: 4px; color: #334155; }
.main-tech { margin-top: 4px; font-size: calc(8.5pt * var(--cv-scale)); color: #475569; font-weight: 600; }
.main-list { margin: 4px 0 0 16px; color: #334155; }
.main-list li { margin-bottom: 2px; }`;

export const modernTwoColumnTemplate: CreateTemplateInput = {
  slug: 'modern-two-column',
  name: 'Modern Two-Column',
  description:
    'Balanced asymmetric two-column layout pairing a structured sidebar with an airy main career narrative.',
  category: 'modern',
  tier: 'free',
  version: '1.0.0',
  previewImageUrl: null,
  tags: ['modern', 'two-column', 'sidebar', 'balanced'],
  defaultDesign: {
    accentColor: '#2563EB',
    fontFamily: 'Plus Jakarta Sans',
    fontScale: 0.98,
    lineHeight: 1.45,
    sectionGap: 16,
  },
  html: MODERN_TWO_COLUMN_HTML,
  css: MODERN_TWO_COLUMN_CSS,
  isActive: true,
};
