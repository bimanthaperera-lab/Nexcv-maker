import type { CreateTemplateInput } from '@nexcv/shared';

const TECHNICAL_CLEAN_HTML = `<article class="tech-page">
  {{#hasPersonal}}
  <header class="tech-header">
    <div class="tech-header-inner">
      <div>
        {{#personal.fullName}}<h1 class="tech-name">{{personal.fullName}}</h1>{{/personal.fullName}}
        {{#personal.headline}}<p class="tech-headline">{{personal.headline}}</p>{{/personal.headline}}
        <div class="tech-links">{{#personal.email}}<span>{{personal.email}}</span>{{/personal.email}}{{#personal.phone}}<span>{{personal.phone}}</span>{{/personal.phone}}{{#personal.location}}<span>{{personal.location}}</span>{{/personal.location}}{{#personal.github}}<span>{{personal.github}}</span>{{/personal.github}}{{#personal.linkedin}}<span>{{personal.linkedin}}</span>{{/personal.linkedin}}{{#personal.website}}<span>{{personal.website}}</span>{{/personal.website}}</div>
      </div>
      {{#personal.photoUrl}}<img class="tech-photo" src="{{personal.photoUrl}}" alt="{{personal.fullName}}" />{{/personal.photoUrl}}
    </div>
  </header>
  {{/hasPersonal}}

  {{#hasSummary}}
  <section class="tech-section">
    <h2 class="tech-heading">Summary</h2>
    <div class="tech-rich">{{{summary}}}</div>
  </section>
  {{/hasSummary}}

  {{#hasSkills}}
  <section class="tech-section">
    <h2 class="tech-heading">Technical Stack</h2>
    <div class="tech-skills-grid">
      {{#skills}}
      <div class="tech-skill-line">
        <span class="tech-skill-key">{{category}}</span>
        {{#hasItems}}<span class="tech-skill-val">{{itemsText}}</span>{{/hasItems}}
      </div>
      {{/skills}}
    </div>
  </section>
  {{/hasSkills}}

  {{#hasExperience}}
  <section class="tech-section">
    <h2 class="tech-heading">Engineering Experience</h2>
    {{#experience}}
    <div class="tech-entry">
      <div class="tech-row">
        <h3 class="tech-role">{{#role}}{{role}}{{/role}}{{#company}}{{#role}} <span class="tech-company">@ {{company}}</span>{{/role}}{{^role}}{{company}}{{/role}}{{/company}}</h3>
        {{#dateRange}}<span class="tech-mono">{{dateRange}}</span>{{/dateRange}}
      </div>
      {{#location}}<div class="tech-sub">{{location}}</div>{{/location}}
      {{#summary}}<div class="tech-rich">{{{summary}}}</div>{{/summary}}
      {{#hasHighlights}}<ul class="tech-list">{{#highlights}}<li>{{.}}</li>{{/highlights}}</ul>{{/hasHighlights}}
    </div>
    {{/experience}}
  </section>
  {{/hasExperience}}

  {{#hasProjects}}
  <section class="tech-section">
    <h2 class="tech-heading">Systems &amp; Projects</h2>
    {{#projects}}
    <div class="tech-entry">
      <div class="tech-row">
        <h3 class="tech-role">{{name}}{{#role}} <span class="tech-company">· {{role}}</span>{{/role}}</h3>
        {{#dateRange}}<span class="tech-mono">{{dateRange}}</span>{{/dateRange}}
      </div>
      {{#url}}<div class="tech-url">{{url}}</div>{{/url}}
      {{#hasTechnologies}}<div class="tech-tag-strip">{{technologiesText}}</div>{{/hasTechnologies}}
      {{#description}}<p class="tech-text">{{description}}</p>{{/description}}
      {{#hasHighlights}}<ul class="tech-list">{{#highlights}}<li>{{.}}</li>{{/highlights}}</ul>{{/hasHighlights}}
    </div>
    {{/projects}}
  </section>
  {{/hasProjects}}

  {{#hasEducation}}
  <section class="tech-section">
    <h2 class="tech-heading">Education</h2>
    {{#education}}
    <div class="tech-entry">
      <div class="tech-row">
        <h3 class="tech-role">{{institution}}{{#degree}} — <span class="tech-company">{{degree}}{{#fieldOfStudy}} in {{fieldOfStudy}}{{/fieldOfStudy}}</span>{{/degree}}{{^degree}}{{#fieldOfStudy}} — <span class="tech-company">{{fieldOfStudy}}</span>{{/fieldOfStudy}}{{/degree}}</h3>
        {{#dateRange}}<span class="tech-mono">{{dateRange}}</span>{{/dateRange}}
      </div>
      <div class="tech-sub">{{#location}}<span>{{location}}</span>{{/location}}{{#gpa}}<span>GPA {{gpa}}</span>{{/gpa}}</div>
      {{#hasHighlights}}<ul class="tech-list">{{#highlights}}<li>{{.}}</li>{{/highlights}}</ul>{{/hasHighlights}}
    </div>
    {{/education}}
  </section>
  {{/hasEducation}}

  {{#hasCertifications}}
  <section class="tech-section">
    <h2 class="tech-heading">Certifications</h2>
    {{#certifications}}
    <div class="tech-row tech-compact">
      <span><strong>{{name}}</strong>{{#issuer}} · {{issuer}}{{/issuer}}{{#credentialId}} <span class="tech-mono">[{{credentialId}}]</span>{{/credentialId}}</span>
      {{#issueDate}}<span class="tech-mono">{{issueDate}}</span>{{/issueDate}}
    </div>
    {{/certifications}}
  </section>
  {{/hasCertifications}}

  {{#hasLanguages}}
  <section class="tech-section">
    <h2 class="tech-heading">Languages</h2>
    <div class="tech-inline">{{#languages}}<span class="tech-pill">{{name}}{{#proficiency}} · {{proficiency}}{{/proficiency}}</span>{{/languages}}</div>
  </section>
  {{/hasLanguages}}

  {{#hasReferences}}
  <section class="tech-section">
    <h2 class="tech-heading">References</h2>
    {{#references}}
    <div class="tech-compact">
      <div><strong>{{name}}</strong>{{#title}}, {{title}}{{/title}}{{#company}} ({{company}}){{/company}}</div>
      <div class="tech-sub">{{#relationship}}<span>{{relationship}}</span>{{/relationship}}{{#email}}<span class="tech-mono">{{email}}</span>{{/email}}{{#phone}}<span class="tech-mono">{{phone}}</span>{{/phone}}</div>
    </div>
    {{/references}}
  </section>
  {{/hasReferences}}
</article>`;

const TECHNICAL_CLEAN_CSS = `@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600;700&display=swap');
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: var(--cv-font); font-size: calc(9.8pt * var(--cv-scale)); line-height: var(--cv-line-height); color: #18181b; background: #ffffff; -webkit-font-smoothing: antialiased; }
.tech-page { max-width: 210mm; margin: 0 auto; padding: 26px 32px; counter-reset: tech-sec; }
.tech-header { border-left: 4px solid var(--cv-accent); background: #fafafa; padding: 12px 16px; border-radius: 0 8px 8px 0; }
.tech-header-inner { display: flex; justify-content: space-between; align-items: center; gap: 18px; }
.tech-header-inner > div { flex: 1; min-width: 0; }
.tech-name { font-size: calc(20.5pt * var(--cv-scale)); font-weight: 700; letter-spacing: -0.025em; color: #09090b; line-height: 1.12; }
.tech-headline { font-size: calc(10.2pt * var(--cv-scale)); color: var(--cv-accent); font-weight: 600; margin-top: 3px; }
.tech-photo { width: 120px; height: 120px; border-radius: 10px; object-fit: cover; object-position: top center; border: 2px solid #ffffff; box-shadow: 0 0 0 1px #d4d4d8, 0 4px 10px rgba(9, 9, 11, 0.08); flex-shrink: 0; }
.tech-links { display: flex; flex-wrap: wrap; align-items: center; row-gap: 3px; margin-top: 8px; font-family: 'JetBrains Mono', ui-monospace, 'Cascadia Code', Consolas, monospace; font-size: calc(8pt * var(--cv-scale)); color: #52525b; overflow-wrap: anywhere; }
.tech-links:empty { display: none; }
.tech-links span + span::before { content: "/"; margin: 0 7px; color: #d4d4d8; }
.tech-section { margin-top: var(--cv-section-gap); counter-increment: tech-sec; }
.tech-heading { font-family: 'JetBrains Mono', ui-monospace, 'Cascadia Code', Consolas, monospace; font-size: calc(8.5pt * var(--cv-scale)); font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--cv-accent); border-bottom: 1px solid #e4e4e7; padding-bottom: 4px; margin-bottom: 9px; break-after: avoid; page-break-after: avoid; }
.tech-heading::before { content: counter(tech-sec, decimal-leading-zero) " // "; }
.tech-skills-grid { display: grid; gap: 0; }
.tech-skill-line { display: grid; grid-template-columns: 152px 1fr; gap: 12px; align-items: baseline; padding: 4px 0; border-bottom: 1px dashed #e4e4e7; break-inside: avoid; page-break-inside: avoid; }
.tech-skill-line:last-child { border-bottom: 0; }
.tech-skill-key { font-family: 'JetBrains Mono', ui-monospace, 'Cascadia Code', Consolas, monospace; font-size: calc(8.3pt * var(--cv-scale)); font-weight: 600; color: #09090b; }
.tech-skill-val { font-size: calc(9.2pt * var(--cv-scale)); color: #3f3f46; }
.tech-entry { margin-bottom: 11px; break-inside: avoid; page-break-inside: avoid; }
.tech-entry:last-child { margin-bottom: 0; }
.tech-row { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
.tech-role { font-size: calc(10.2pt * var(--cv-scale)); font-weight: 700; color: #09090b; line-height: 1.3; }
.tech-company { font-weight: 500; color: #52525b; }
.tech-mono { font-family: 'JetBrains Mono', ui-monospace, 'Cascadia Code', Consolas, monospace; font-size: calc(8pt * var(--cv-scale)); color: #71717a; white-space: nowrap; font-variant-numeric: tabular-nums; }
.tech-sub, .tech-url { font-size: calc(8.4pt * var(--cv-scale)); color: #52525b; margin-top: 2px; }
.tech-sub:empty { display: none; }
.tech-sub span + span::before { content: "·"; margin: 0 6px; color: #a1a1aa; }
.tech-url { font-family: 'JetBrains Mono', ui-monospace, 'Cascadia Code', Consolas, monospace; color: var(--cv-accent); overflow-wrap: anywhere; }
.tech-tag-strip { display: inline-block; margin-top: 5px; padding: 2px 8px; border-radius: 5px; background: #f4f4f5; border: 1px solid #e4e4e7; font-family: 'JetBrains Mono', ui-monospace, 'Cascadia Code', Consolas, monospace; font-size: calc(7.8pt * var(--cv-scale)); color: #27272a; }
.tech-rich, .tech-text { margin-top: 4px; color: #27272a; }
.tech-rich p + p { margin-top: 4px; }
.tech-rich ul, .tech-rich ol { margin: 4px 0 0 16px; }
.tech-rich a { color: var(--cv-accent); }
.tech-list { margin: 4px 0 0 16px; color: #27272a; }
.tech-list li { margin-bottom: 2px; }
.tech-list li::marker { color: var(--cv-accent); }
.tech-compact { margin-bottom: 5px; break-inside: avoid; page-break-inside: avoid; }
.tech-compact:last-child { margin-bottom: 0; }
.tech-inline { display: flex; flex-wrap: wrap; gap: 6px; }
.tech-pill { padding: 2px 9px; border: 1px solid #e4e4e7; border-radius: 5px; font-size: calc(8.5pt * var(--cv-scale)); background: #fafafa; color: #27272a; }
@media print { .tech-page { padding: 0; max-width: none; } }`;

export const technicalCleanTemplate: CreateTemplateInput = {
  slug: 'technical-clean',
  name: 'Technical Clean',
  description:
    'Crisp software engineering layout with structured technical stack rows, monospace metadata, and project tags.',
  category: 'tech',
  tier: 'free',
  version: '1.0.0',
  previewImageUrl: null,
  tags: ['tech', 'engineering', 'software', 'monospace'],
  defaultDesign: {
    accentColor: '#0F766E',
    fontFamily: 'IBM Plex Sans',
    fontScale: 0.96,
    lineHeight: 1.44,
    sectionGap: 15,
  },
  html: TECHNICAL_CLEAN_HTML,
  css: TECHNICAL_CLEAN_CSS,
  isActive: true,
};
