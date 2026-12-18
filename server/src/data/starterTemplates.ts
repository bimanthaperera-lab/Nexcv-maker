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
.cv-photo { width: 62px; height: 62px; border-radius: 50%; object-fit: cover; border: 1.5px solid #e5e7eb; flex-shrink: 0; }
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
.sb-photo { width: 72px; height: 72px; border-radius: 14px; object-fit: cover; border: 2px solid var(--cv-accent); margin-bottom: 10px; display: block; }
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
.tech-photo { width: 58px; height: 58px; border-radius: 8px; object-fit: cover; border: 1px solid #d4d4d8; flex-shrink: 0; }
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
.exec-photo { width: 66px; height: 66px; border-radius: 50%; object-fit: cover; border: 1.5px solid var(--cv-accent); margin: 0 auto 8px; display: block; }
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

export const STARTER_TEMPLATES: readonly CreateTemplateInput[] = [
  {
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
  },
  {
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
  },
  {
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
  },
  {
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
  },
  {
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
  },
];
