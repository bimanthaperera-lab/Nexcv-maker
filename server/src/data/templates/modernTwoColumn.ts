import type { CreateTemplateInput } from '@nexcv/shared';

const MODERN_TWO_COLUMN_HTML = `<div class="cv-layout">
  <aside class="cv-sidebar">
    {{#hasPersonal}}
    <div class="sb-profile">
      {{#personal.photoUrl}}<img class="sb-photo" src="{{personal.photoUrl}}" alt="{{personal.fullName}}" />{{/personal.photoUrl}}
      {{#personal.fullName}}<h1 class="sb-name">{{personal.fullName}}</h1>{{/personal.fullName}}
      {{#personal.headline}}<p class="sb-headline">{{personal.headline}}</p>{{/personal.headline}}
    </div>
    <section class="sb-section sb-section-contact">
      <h2 class="sb-title">Contact</h2>
      <ul class="sb-contact">{{#personal.email}}<li>{{personal.email}}</li>{{/personal.email}}{{#personal.phone}}<li>{{personal.phone}}</li>{{/personal.phone}}{{#personal.location}}<li>{{personal.location}}</li>{{/personal.location}}{{#personal.website}}<li>{{personal.website}}</li>{{/personal.website}}{{#personal.linkedin}}<li>{{personal.linkedin}}</li>{{/personal.linkedin}}{{#personal.github}}<li>{{personal.github}}</li>{{/personal.github}}</ul>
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
        <div class="sb-cert-meta">{{#issuer}}<span>{{issuer}}</span>{{/issuer}}{{#issueDate}}<span>{{issueDate}}</span>{{/issueDate}}</div>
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
        <p class="main-sub">{{#company}}<span>{{company}}</span>{{/company}}{{#location}}<span>{{location}}</span>{{/location}}</p>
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
          <h3 class="main-entry-title">{{#degree}}{{degree}}{{/degree}}{{#fieldOfStudy}}{{#degree}}, {{/degree}}{{fieldOfStudy}}{{/fieldOfStudy}}</h3>
          {{#dateRange}}<span class="main-date">{{dateRange}}</span>{{/dateRange}}
        </div>
        <p class="main-sub">{{#institution}}<span>{{institution}}</span>{{/institution}}{{#location}}<span>{{location}}</span>{{/location}}{{#gpa}}<span>GPA {{gpa}}</span>{{/gpa}}</p>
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
        <strong>{{name}}</strong>{{#title}} — {{title}}{{/title}}{{#company}}{{#title}}, {{company}}{{/title}}{{^title}} — {{company}}{{/title}}{{/company}}
        <p class="main-sub">{{#relationship}}<span>{{relationship}}</span>{{/relationship}}{{#email}}<span>{{email}}</span>{{/email}}{{#phone}}<span>{{phone}}</span>{{/phone}}</p>
      </div>
      {{/references}}
    </section>
    {{/hasReferences}}
  </main>
</div>`;

const MODERN_TWO_COLUMN_CSS = `* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: var(--cv-font); font-size: calc(9.7pt * var(--cv-scale)); line-height: var(--cv-line-height); color: #1e293b; background: #ffffff; -webkit-font-smoothing: antialiased; }
.cv-layout { display: grid; grid-template-columns: 32% 68%; min-height: 297mm; max-width: 210mm; margin: 0 auto; }
.cv-sidebar { background: #f6f8fc; border-right: 1px solid #e2e8f0; border-top: 4px solid var(--cv-accent); padding: 24px 20px; }
.sb-profile { margin-bottom: 18px; }
.sb-photo { width: 136px; height: 136px; border-radius: 16px; object-fit: cover; object-position: top center; border: 3px solid #ffffff; box-shadow: 0 0 0 1.5px var(--cv-accent), 0 6px 16px rgba(15, 23, 42, 0.09); margin-bottom: 12px; display: block; }
.sb-name { font-size: calc(17.5pt * var(--cv-scale)); font-weight: 700; color: #0f172a; line-height: 1.12; letter-spacing: -0.025em; }
.sb-headline { font-size: calc(9.2pt * var(--cv-scale)); color: var(--cv-accent); font-weight: 600; margin-top: 5px; line-height: 1.35; }
.sb-section { margin-top: var(--cv-section-gap); }
.sb-section-contact:not(:has(li)) { display: none; }
.sb-title { font-size: calc(8pt * var(--cv-scale)); font-weight: 700; text-transform: uppercase; letter-spacing: 0.11em; color: var(--cv-accent); border-bottom: 1.5px solid #dbe4f0; padding-bottom: 4px; margin-bottom: 8px; break-after: avoid; page-break-after: avoid; }
.sb-contact, .sb-list { list-style: none; font-size: calc(8.6pt * var(--cv-scale)); color: #334155; }
.sb-contact li { margin-bottom: 5px; word-break: break-word; line-height: 1.35; }
.sb-list li { margin-bottom: 5px; line-height: 1.35; }
.sb-skill-group { margin-bottom: 9px; padding-bottom: 7px; border-bottom: 1px solid #e7edf6; break-inside: avoid; page-break-inside: avoid; }
.sb-skill-group:last-child { margin-bottom: 0; padding-bottom: 0; border-bottom: 0; }
.sb-skill-cat { font-size: calc(8.5pt * var(--cv-scale)); font-weight: 700; color: #0f172a; }
.sb-skill-cat:empty { display: none; }
.sb-skill-items { font-size: calc(8.4pt * var(--cv-scale)); color: #475569; margin-top: 2px; line-height: 1.42; }
.sb-cert { margin-bottom: 8px; break-inside: avoid; page-break-inside: avoid; }
.sb-cert:last-child { margin-bottom: 0; }
.sb-cert-name { font-size: calc(8.5pt * var(--cv-scale)); font-weight: 600; color: #0f172a; line-height: 1.3; }
.sb-cert-meta { font-size: calc(8pt * var(--cv-scale)); color: #475569; margin-top: 1px; }
.sb-cert-meta:empty { display: none; }
.sb-cert-meta span + span::before { content: "·"; margin: 0 5px; color: #cbd5e1; }
.cv-main { padding: 28px 28px 26px; }
.main-section { margin-bottom: var(--cv-section-gap); }
.main-section:last-child { margin-bottom: 0; }
.main-title { font-size: calc(9.2pt * var(--cv-scale)); font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: #0f172a; border-left: 3px solid var(--cv-accent); padding-left: 9px; margin-bottom: 10px; break-after: avoid; page-break-after: avoid; }
.main-entry { margin-bottom: 12px; break-inside: avoid; page-break-inside: avoid; }
.main-entry:last-child { margin-bottom: 0; }
.main-row { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
.main-entry-title { font-size: calc(10.4pt * var(--cv-scale)); font-weight: 700; color: #0f172a; line-height: 1.28; }
.main-entry-title:empty { display: none; }
.main-role { font-weight: 500; color: #64748b; }
.main-date { font-size: calc(8.3pt * var(--cv-scale)); color: #64748b; white-space: nowrap; font-variant-numeric: tabular-nums; }
.main-sub { font-size: calc(8.8pt * var(--cv-scale)); color: var(--cv-accent); font-weight: 600; margin-top: 2px; }
.main-sub:empty { display: none; }
.main-sub span + span::before { content: "·"; margin: 0 6px; color: #cbd5e1; font-weight: 400; }
.main-rich, .main-text { margin-top: 4px; color: #334155; }
.main-rich p + p { margin-top: 4px; }
.main-rich ul, .main-rich ol { margin: 4px 0 0 16px; }
.main-rich a { color: var(--cv-accent); }
.main-tech { display: inline-block; margin-top: 5px; padding: 2px 8px; border-radius: 999px; background: #f1f5f9; border: 1px solid #e2e8f0; font-size: calc(8pt * var(--cv-scale)); color: #334155; font-weight: 600; }
.main-list { margin: 5px 0 0 16px; color: #334155; }
.main-list li { margin-bottom: 2.5px; }
.main-list li::marker { color: var(--cv-accent); }
@media print { .cv-layout { min-height: auto; max-width: none; } .cv-sidebar { padding: 14px 16px; } .cv-main { padding: 14px 0 14px 20px; } }`;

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
    lineHeight: 1.46,
    sectionGap: 16,
  },
  html: MODERN_TWO_COLUMN_HTML,
  css: MODERN_TWO_COLUMN_CSS,
  isActive: true,
};
