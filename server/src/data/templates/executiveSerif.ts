import type { CreateTemplateInput } from '@nexcv/shared';

const EXECUTIVE_SERIF_HTML = `<article class="exec-page">
  {{#hasPersonal}}
  <header class="exec-header">
    {{#personal.photoUrl}}<img class="exec-photo" src="{{personal.photoUrl}}" alt="{{personal.fullName}}" />{{/personal.photoUrl}}
    {{#personal.fullName}}<h1 class="exec-name">{{personal.fullName}}</h1>{{/personal.fullName}}
    {{#personal.headline}}<p class="exec-headline">{{personal.headline}}</p>{{/personal.headline}}
    <div class="exec-contact">
      {{#personal.location}}<span>{{personal.location}}</span>{{/personal.location}}
      {{#personal.email}}<span>{{personal.email}}</span>{{/personal.email}}
      {{#personal.phone}}<span>{{personal.phone}}</span>{{/personal.phone}}
      {{#personal.linkedin}}<span>{{personal.linkedin}}</span>{{/personal.linkedin}}
      {{#personal.website}}<span>{{personal.website}}</span>{{/personal.website}}
      {{#personal.github}}<span>{{personal.github}}</span>{{/personal.github}}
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
        <h3 class="exec-role">{{company}}{{#location}}, <span class="exec-loc">{{location}}</span>{{/location}}</h3>
        {{#dateRange}}<span class="exec-date">{{dateRange}}</span>{{/dateRange}}
      </div>
      <p class="exec-position">{{role}}</p>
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
      <p class="exec-meta">{{degree}}{{#fieldOfStudy}}, {{fieldOfStudy}}{{/fieldOfStudy}}{{#location}} · {{location}}{{/location}}{{#gpa}} · GPA {{gpa}}{{/gpa}}</p>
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
      <strong>{{name}}</strong>{{#title}}, {{title}}{{/title}}{{#company}}, {{company}}{{/company}}
      <span class="exec-meta">{{#relationship}} ({{relationship}}){{/relationship}}{{#email}} · {{email}}{{/email}}{{#phone}} · {{phone}}{{/phone}}</span>
    </div>
    {{/references}}
  </section>
  {{/hasReferences}}
</article>`;

const EXECUTIVE_SERIF_CSS = `* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: var(--cv-font); font-size: calc(10.5pt * var(--cv-scale)); line-height: var(--cv-line-height); color: #1c1917; background: #ffffff; }
.exec-page { max-width: 210mm; margin: 0 auto; padding: 32px 38px; }
.exec-header { text-align: center; border-bottom: 3px double var(--cv-accent); padding-bottom: 14px; }
.exec-photo { width: 120px; height: 120px; border-radius: 50%; object-fit: cover; border: 1.5px solid var(--cv-accent); margin: 0 auto 8px; display: block; }
.exec-name { font-size: calc(22pt * var(--cv-scale)); font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: #0f172a; line-height: 1.15; }
.exec-headline { font-size: calc(11pt * var(--cv-scale)); color: var(--cv-accent); font-style: italic; margin-top: 4px; }
.exec-contact { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 14px; margin-top: 9px; font-size: calc(8.8pt * var(--cv-scale)); color: #57534e; }
.exec-section { margin-top: var(--cv-section-gap); }
.exec-title { font-size: calc(9.5pt * var(--cv-scale)); font-weight: 700; text-transform: uppercase; letter-spacing: 0.12em; color: var(--cv-accent); border-bottom: 1px solid #d6d3d1; padding-bottom: 4px; margin-bottom: 10px; }
.exec-entry { margin-bottom: 12px; break-inside: avoid; }
.exec-entry:last-child { margin-bottom: 0; }
.exec-row { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
.exec-role { font-size: calc(10.8pt * var(--cv-scale)); font-weight: 700; color: #0f172a; }
.exec-loc { font-weight: 400; color: #57534e; }
.exec-position { font-style: italic; color: var(--cv-accent); font-size: calc(10pt * var(--cv-scale)); margin-top: 1px; }
.exec-date { font-size: calc(9pt * var(--cv-scale)); color: #57534e; white-space: nowrap; }
.exec-meta { font-size: calc(9pt * var(--cv-scale)); color: #57534e; margin-top: 2px; }
.exec-rich, .exec-text { margin-top: 4px; color: #292524; }
.exec-list { margin: 5px 0 0 18px; color: #292524; }
.exec-list li { margin-bottom: 3px; }
.exec-skill, .exec-compact { margin-bottom: 4px; }
.exec-inline { display: flex; flex-wrap: wrap; gap: 4px 18px; }`;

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
    accentColor: '#1E293B',
    fontFamily: 'Merriweather',
    fontScale: 1,
    lineHeight: 1.5,
    sectionGap: 18,
  },
  html: EXECUTIVE_SERIF_HTML,
  css: EXECUTIVE_SERIF_CSS,
  isActive: true,
};
