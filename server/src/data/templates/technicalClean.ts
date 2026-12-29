import type { CreateTemplateInput } from '@nexcv/shared';

const TECHNICAL_CLEAN_HTML = `<article class="tech-page">
  {{#hasPersonal}}
  <header class="tech-header">
    <div class="tech-header-inner">
      <div>
        {{#personal.fullName}}<h1 class="tech-name">{{personal.fullName}}</h1>{{/personal.fullName}}
        {{#personal.headline}}<p class="tech-headline">{{personal.headline}}</p>{{/personal.headline}}
        <div class="tech-links">
          {{#personal.email}}<span>{{personal.email}}</span>{{/personal.email}}
          {{#personal.phone}}<span>{{personal.phone}}</span>{{/personal.phone}}
          {{#personal.location}}<span>{{personal.location}}</span>{{/personal.location}}
          {{#personal.github}}<span>{{personal.github}}</span>{{/personal.github}}
          {{#personal.linkedin}}<span>{{personal.linkedin}}</span>{{/personal.linkedin}}
          {{#personal.website}}<span>{{personal.website}}</span>{{/personal.website}}
        </div>
      </div>
      {{#personal.photoUrl}}<img class="tech-photo" src="{{personal.photoUrl}}" alt="{{personal.fullName}}" />{{/personal.photoUrl}}
    </div>
  </header>
  {{/hasPersonal}}

  {{#hasSummary}}
  <section class="tech-section">
    <h2 class="tech-heading">01 // Summary</h2>
    <div class="tech-rich">{{{summary}}}</div>
  </section>
  {{/hasSummary}}

  {{#hasSkills}}
  <section class="tech-section">
    <h2 class="tech-heading">02 // Technical Stack</h2>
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
    <h2 class="tech-heading">03 // Engineering Experience</h2>
    {{#experience}}
    <div class="tech-entry">
      <div class="tech-row">
        <h3 class="tech-role">{{role}} <span class="tech-company">@ {{company}}</span></h3>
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
    <h2 class="tech-heading">04 // Systems &amp; Projects</h2>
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
    <h2 class="tech-heading">05 // Education</h2>
    {{#education}}
    <div class="tech-entry">
      <div class="tech-row">
        <h3 class="tech-role">{{institution}} — <span class="tech-company">{{degree}}{{#fieldOfStudy}} in {{fieldOfStudy}}{{/fieldOfStudy}}</span></h3>
        {{#dateRange}}<span class="tech-mono">{{dateRange}}</span>{{/dateRange}}
      </div>
      <div class="tech-sub">{{#location}}{{location}}{{/location}}{{#gpa}} · GPA {{gpa}}{{/gpa}}</div>
      {{#hasHighlights}}<ul class="tech-list">{{#highlights}}<li>{{.}}</li>{{/highlights}}</ul>{{/hasHighlights}}
    </div>
    {{/education}}
  </section>
  {{/hasEducation}}

  {{#hasCertifications}}
  <section class="tech-section">
    <h2 class="tech-heading">06 // Certifications</h2>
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
    <h2 class="tech-heading">07 // Languages</h2>
    <div class="tech-inline">{{#languages}}<span class="tech-pill">{{name}}{{#proficiency}} · {{proficiency}}{{/proficiency}}</span>{{/languages}}</div>
  </section>
  {{/hasLanguages}}

  {{#hasReferences}}
  <section class="tech-section">
    <h2 class="tech-heading">08 // References</h2>
    {{#references}}
    <div class="tech-compact">
      <strong>{{name}}</strong>{{#title}}, {{title}}{{/title}}{{#company}} ({{company}}){{/company}}{{#email}} · <span class="tech-mono">{{email}}</span>{{/email}}{{#phone}} · <span class="tech-mono">{{phone}}</span>{{/phone}}
    </div>
    {{/references}}
  </section>
  {{/hasReferences}}
</article>`;

const TECHNICAL_CLEAN_CSS = `* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: var(--cv-font); font-size: calc(10pt * var(--cv-scale)); line-height: var(--cv-line-height); color: #18181b; background: #ffffff; }
.tech-page { max-width: 210mm; margin: 0 auto; padding: 24px 30px; }
.tech-header { border-left: 4px solid var(--cv-accent); padding-left: 14px; }
.tech-header-inner { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
.tech-name { font-size: calc(20pt * var(--cv-scale)); font-weight: 700; letter-spacing: -0.025em; color: #09090b; line-height: 1.15; }
.tech-headline { font-size: calc(10.5pt * var(--cv-scale)); color: var(--cv-accent); font-weight: 600; margin-top: 2px; }
.tech-photo { width: 120px; height: 120px; border-radius: 8px; object-fit: cover; border: 1px solid #d4d4d8; flex-shrink: 0; }
.tech-links { display: flex; flex-wrap: wrap; gap: 3px 12px; margin-top: 7px; font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: calc(8.2pt * var(--cv-scale)); color: #52525b; }
.tech-section { margin-top: var(--cv-section-gap); }
.tech-heading { font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: calc(8.8pt * var(--cv-scale)); font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--cv-accent); border-bottom: 1px solid #e4e4e7; padding-bottom: 3px; margin-bottom: 8px; }
.tech-skills-grid { display: grid; gap: 4px; }
.tech-skill-line { display: grid; grid-template-columns: 150px 1fr; gap: 10px; align-items: baseline; }
.tech-skill-key { font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: calc(8.6pt * var(--cv-scale)); font-weight: 600; color: #09090b; }
.tech-skill-val { font-size: calc(9.4pt * var(--cv-scale)); color: #3f3f46; }
.tech-entry { margin-bottom: 10px; break-inside: avoid; }
.tech-entry:last-child { margin-bottom: 0; }
.tech-row { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
.tech-role { font-size: calc(10.4pt * var(--cv-scale)); font-weight: 700; color: #09090b; }
.tech-company { font-weight: 500; color: #52525b; }
.tech-mono { font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: calc(8.2pt * var(--cv-scale)); color: #71717a; white-space: nowrap; }
.tech-sub, .tech-url { font-size: calc(8.6pt * var(--cv-scale)); color: #52525b; margin-top: 1px; }
.tech-url { font-family: 'JetBrains Mono', ui-monospace, monospace; color: var(--cv-accent); }
.tech-tag-strip { display: inline-block; margin-top: 4px; padding: 2px 7px; border-radius: 4px; background: #f4f4f5; border: 1px solid #e4e4e7; font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: calc(8pt * var(--cv-scale)); color: #27272a; }
.tech-rich, .tech-text { margin-top: 4px; color: #27272a; }
.tech-list { margin: 4px 0 0 16px; color: #27272a; }
.tech-list li { margin-bottom: 2px; }
.tech-compact { margin-bottom: 4px; }
.tech-inline { display: flex; flex-wrap: wrap; gap: 6px; }
.tech-pill { padding: 2px 8px; border: 1px solid #e4e4e7; border-radius: 4px; font-size: calc(8.8pt * var(--cv-scale)); background: #fafafa; }`;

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
    lineHeight: 1.42,
    sectionGap: 14,
  },
  html: TECHNICAL_CLEAN_HTML,
  css: TECHNICAL_CLEAN_CSS,
  isActive: true,
};
