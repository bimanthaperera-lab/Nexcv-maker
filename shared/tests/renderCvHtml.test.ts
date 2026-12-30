import { describe, expect, it } from 'vitest';
import {
  AdminStatsResponseSchema,
  AdminUpdateUserInputSchema,
  AdminUserListQuerySchema,
  FONT_FAMILIES,
  ListAdminTemplatesQuerySchema,
  UserProfileSchema,
  buildFontFamilyStack,
  createDefaultCvDesign,
  createEmptyCvContent,
  escapeHtml,
  getGoogleFontImportUrl,
  renderCvHtml,
  sanitizeCss,
  sanitizeRichText,
  type CvRenderInput,
} from '../src/index.js';

function makeSampleCv(): CvRenderInput {
  const content = createEmptyCvContent();
  content.personal = {
    fullName: 'Ada Lovelace',
    headline: 'Staff Software Engineer',
    email: 'ada@example.com',
    phone: '+1-555-0100',
    location: 'London, UK',
    website: 'https://ada.dev',
    linkedin: 'https://linkedin.com/in/ada',
    github: 'https://github.com/ada',
    photoUrl: '',
  };
  content.summary = '<p>Built <strong>analytical</strong> engines with <a href="https://ada.dev">docs</a>.</p>';
  content.experience = [
    {
      id: 'exp-1',
      company: 'Babbage Labs',
      role: 'Lead Architect',
      location: 'London',
      startDate: '2022-01',
      endDate: 'Present',
      current: true,
      summary: 'Led <em>compiler</em> design',
      highlights: ['Cut latency by 40%', 'Mentored 8 engineers'],
    },
    {
      id: 'exp-2',
      company: 'Royal Society',
      role: 'Research Engineer',
      location: 'London',
      startDate: '2019-06',
      endDate: '2021-12',
      current: false,
      summary: 'Published formal algorithms',
      highlights: [],
    },
  ];

  return {
    title: 'Ada Lovelace — CV',
    design: createDefaultCvDesign(),
    content,
  };
}

describe('escapeHtml', () => {
  it('escapes HTML special characters', () => {
    expect(escapeHtml(`<script>"a" & 'b'</script>`)).toBe(
      '&lt;script&gt;&quot;a&quot; &amp; &#39;b&#39;&lt;/script&gt;',
    );
  });
});

describe('sanitizeRichText', () => {
  it('preserves allowlisted formatting tags and safe links', () => {
    const input =
      '<p>Hello <b>bold</b> <strong>strong</strong> <i>italic</i> <em>em</em> <u>u</u><br />' +
      '<ul><li>Item <a href="https://example.com/cv" onclick="alert(1)">Link</a></li></ul>' +
      '<a href="mailto:ada@example.com">Email</a></p>';

    const output = sanitizeRichText(input);
    expect(output).toContain('<b>bold</b>');
    expect(output).toContain('<strong>strong</strong>');
    expect(output).toContain('<i>italic</i>');
    expect(output).toContain('<em>em</em>');
    expect(output).toContain('<u>u</u>');
    expect(output).toContain('<br>');
    expect(output).toContain('<ul><li>Item <a href="https://example.com/cv" rel="noopener noreferrer" target="_blank">Link</a></li></ul>');
    expect(output).toContain('<a href="mailto:ada@example.com" rel="noopener noreferrer" target="_blank">Email</a>');
    expect(output).not.toContain('onclick');
  });

  it('strips scripts, iframes, styles, event handlers, and javascript/data URLs', () => {
    const payload =
      '<p onmouseover="steal()">Safe</p>' +
      '<script>alert("xss")</script>' +
      '<iframe src="https://evil.example">fallback</iframe>' +
      '<style>body{display:none}</style>' +
      '<img src=x onerror="alert(1)" />' +
      '<a href="javascript:alert(1)">Bad JS</a>' +
      '<a href="&#106;avascript:alert(2)">Encoded JS</a>' +
      '<a href="&#9999999999;javascript:alert(4)">Overflow Entity</a>' +
      '<a href="data:text/html,<script>alert(3)</script>">Bad Data</a>';

    const output = sanitizeRichText(payload);
    expect(output).toContain('<p>Safe</p>');
    expect(output).not.toMatch(/<script/i);
    expect(output).not.toContain('alert(');
    expect(output).not.toMatch(/<iframe/i);
    expect(output).not.toMatch(/<style/i);
    expect(output).not.toMatch(/<img/i);
    expect(output).not.toMatch(/onmouseover|onerror/i);
    expect(output).not.toMatch(/javascript:/i);
    expect(output).not.toMatch(/data:text\/html/i);
  });

  it('blocks nested tag reconstruction bypasses', () => {
    const nestedScript = sanitizeRichText('<<span>script>alert(1)</<span>script>');
    expect(nestedScript).not.toMatch(/<script/i);
    expect(nestedScript).not.toMatch(/<\/script/i);

    const nestedImg = sanitizeRichText('<<span>img src=x onerror=alert(1)>');
    expect(nestedImg).not.toMatch(/<img/i);
  });

  it('escapes unclosed tags so they cannot break out into surrounding markup', () => {
    const unclosed = '<img src=x onerror=alert(1) data-x="';
    const sanitized = sanitizeRichText(unclosed);
    expect(sanitized).not.toContain('<');

    const cv = makeSampleCv();
    cv.content.summary = unclosed;
    const html = renderCvHtml(cv, {
      html: '<section>{{{summary}}}</section><div class="next"></div>',
      css: '',
    });
    expect(html).not.toMatch(/<img\b/i);
    expect(html).toContain('<section>&lt;img');
    expect(html).toContain('</section><div class="next"></div>');
  });
});

describe('sanitizeCss', () => {
  it('blocks style breakout, expression(), javascript:, and untrusted @import', () => {
    const hostileCss = [
      "@import url('https://evil.example/steal.css');",
      "@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700&display=swap');",
      '.x { width: expression(alert(1)); background: url(javascript:alert(2)); }',
      'h1 { color: var(--cv-accent); }',
      '</style><script>alert(3)</script><style>',
      '</st</style>yle>body { color: red; }',
    ].join('\n');

    const safe = sanitizeCss(hostileCss);
    expect(safe).toContain('https://fonts.googleapis.com/css2?family=Inter:wght@400;700&display=swap');
    expect(safe).toContain('h1 { color: var(--cv-accent); }');
    expect(safe).not.toContain('evil.example');
    expect(safe).not.toMatch(/expression\s*\(/i);
    expect(safe).not.toMatch(/javascript\s*:/i);
    expect(safe).not.toMatch(/<\/\s*style/i);
    expect(safe).not.toMatch(/<script/i);
  });

  it('blocks comment, tag, protocol-spliced, and deeply nested </style> breakouts', () => {
    const payloads = [
      '</st<!--yle><img src=x onerror=alert(1)>',
      '</st<script>yle><img src=x onerror=alert(1)>',
      '</stjavascript:yle><img src=x onerror=alert(1)>',
      `${'</st'.repeat(6)}</style>${'yle>'.repeat(6)}body { color: red; }`,
    ];

    for (const payload of payloads) {
      const safe = sanitizeCss(payload);
      expect(safe).not.toMatch(/<\/\s*style/i);
      expect(safe).not.toMatch(/<img/i);
      expect(safe).not.toContain('<');
    }

    const deeplyNestedSafe = sanitizeCss(payloads[3] ?? '');
    expect(deeplyNestedSafe).toContain('body { color: red; }');
  });

  it('blocks whitespace-free @import bypasses while keeping Google Fonts @import and child selectors', () => {
    const doubleQuoted = sanitizeCss('@import"https://evil.com/exfil.css";');
    expect(doubleQuoted).not.toContain('evil.com');
    expect(doubleQuoted).not.toMatch(/@import/i);

    const singleQuoted = sanitizeCss("@import'https://evil.com/exfil.css';");
    expect(singleQuoted).not.toContain('evil.com');
    expect(singleQuoted).not.toMatch(/@import/i);

    const allowed = sanitizeCss(
      "@import url('https://fonts.googleapis.com/css2?family=Inter&display=swap');\n.job > h2 { color: red; }",
    );
    expect(allowed).toContain(
      "@import url('https://fonts.googleapis.com/css2?family=Inter&display=swap');",
    );
    expect(allowed).toContain('.job > h2 { color: red; }');
  });

  it('decodes CSS backslash escapes before blocking @import, javascript:, and behavior:', () => {
    const payloads = [
      '@\\69 mport "https://evil.com/exfil.css";',
      '@\\import "https://evil.com/exfil.css";',
      '@im\\70 ort url("https://evil.com/x.css");',
      'a { background: url(javascript\\3a alert(1)); }',
      'a { b\\65 havior: url(evil.htc); }',
      'a { -\\6d oz-binding: url("https://evil.com/x.xml"); }',
      'a { width: e\\78 pression(alert(1)); }',
    ];

    for (const payload of payloads) {
      const safe = sanitizeCss(payload);
      expect(safe).not.toContain('evil.com');
      expect(safe).not.toContain('evil.htc');
      expect(safe).not.toMatch(/@import/i);
      expect(safe).not.toMatch(/javascript\s*:/i);
      expect(safe).not.toMatch(/behavior\s*:/i);
      expect(safe).not.toMatch(/-moz-binding\s*:/i);
      expect(safe).not.toMatch(/expression\s*\(/i);
    }

    expect(sanitizeCss('a { content: "\\0 \\110000 "; }')).toContain('\uFFFD');

    const validFonts = sanitizeCss(
      "@import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;700&display=swap');",
    );
    expect(validFonts).toContain(
      "@import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;700&display=swap');",
    );
  });
});

describe('renderCvHtml', () => {
  it('renders escaped values, sanitized rich text, loops, nested loops, and inverted sections', () => {
    const cv = makeSampleCv();
    cv.content.personal.fullName = 'Ada <script>alert(1)</script> Lovelace';
    cv.content.summary = '<p>Expert in <strong>systems</strong><script>evil()</script></p>';

    const template = {
      html: [
        '<article>',
        '<h1>{{personal.fullName}}</h1>',
        '<section class="summary">{{{summary}}}</section>',
        '{{#experience}}',
        '<div class="job"><h2>{{role}} @ {{company}}</h2>',
        '{{#highlights}}<ul><li>{{.}}</li></ul>{{/highlights}}',
        '{{^highlights}}<p class="no-bullets">No highlights</p>{{/highlights}}',
        '</div>',
        '{{/experience}}',
        '{{^education}}<p class="empty-edu">No education listed</p>{{/education}}',
        '</article>',
      ].join(''),
      css: '.job > h2 { color: var(--cv-accent); }',
    };

    const html = renderCvHtml(cv, template);

    expect(html).toContain('Ada &lt;script&gt;alert(1)&lt;/script&gt; Lovelace');
    expect(html).toContain('<section class="summary"><p>Expert in <strong>systems</strong></p></section>');
    expect(html).not.toContain('evil()');
    expect(html).toContain('<h2>Lead Architect @ Babbage Labs</h2>');
    expect(html).toContain('<li>Cut latency by 40%</li>');
    expect(html).toContain('<li>Mentored 8 engineers</li>');
    expect(html).toContain('<h2>Research Engineer @ Royal Society</h2>');
    expect(html).toContain('<p class="no-bullets">No highlights</p>');
    expect(html).toContain('<p class="empty-edu">No education listed</p>');
  });

  it('injects design CSS custom properties and omits @page when forPdf is false', () => {
    const cv = makeSampleCv();
    cv.design.accentColor = '#0F766E';
    cv.design.fontFamily = 'Merriweather';
    cv.design.fontScale = 1.1;
    cv.design.lineHeight = 1.6;
    cv.design.sectionGap = 20;

    const html = renderCvHtml(cv, { html: '<div>{{personal.fullName}}</div>', css: '' });

    expect(html).toContain('--cv-accent: #0F766E;');
    expect(html).toContain("--cv-font: 'Merriweather'");
    expect(html).toContain('--cv-scale: 1.1;');
    expect(html).toContain('--cv-line-height: 1.6;');
    expect(html).toContain('--cv-section-gap: 20px;');
    expect(html).not.toContain('@page');
  });

  it('injects A4 @page print rules when options.forPdf is true', () => {
    const cv = makeSampleCv();
    const html = renderCvHtml(
      cv,
      { html: '<div>{{personal.fullName}}</div>', css: 'div { color: var(--cv-accent); }' },
      { forPdf: true },
    );

    expect(html).toContain('@page');
    expect(html).toContain('size: A4 portrait;');
    expect(html).toContain('print-color-adjust: exact;');
    const printBlock = html.slice(html.indexOf('@media print'));
    expect(printBlock).toContain('width: 100%;');
    expect(html).not.toContain('width: 210mm;');
  });

  it('hides sections listed in design.hiddenSections', () => {
    const cv = makeSampleCv();
    cv.design.hiddenSections = ['experience'];

    const html = renderCvHtml(cv, {
      html: '{{#experience}}<p>{{company}}</p>{{/experience}}{{^experience}}<p>Hidden</p>{{/experience}}',
      css: '',
    });

    expect(html).not.toContain('Babbage Labs');
    expect(html).toContain('<p>Hidden</p>');
  });

  it('strips malicious script tags from untrusted template HTML and CSS', () => {
    const cv = makeSampleCv();
    const html = renderCvHtml(cv, {
      html: '<div>{{personal.fullName}}</div><script>alert("tpl")</script>',
      css: '</style><script>alert("css")</script><style>div{color:black;}',
    });

    expect(html).not.toContain('alert("tpl")');
    expect(html).not.toContain('alert("css")');
    expect(html).toContain('div{color:black;}');
  });

  it('blocks Mustache-split scripts, deeply nested template scripts, iframes, and inline handlers', () => {
    const cv = makeSampleCv();
    const sixDeepScript =
      `${'<scr'.repeat(6)}<script></script>${'ipt>'.repeat(6)}alert("deep")` +
      `${'</scr'.repeat(6)}<script></script>${'ipt>'.repeat(6)}`;

    const html = renderCvHtml(cv, {
      html: [
        '<div onclick="alert(2)">{{personal.fullName}}</div>',
        '<scr{{nonexistent}}ipt>alert("mustache")</scr{{nonexistent}}ipt>',
        sixDeepScript,
        '<iframe src="https://evil.example"></iframe>',
      ].join(''),
      css: '',
    });

    expect(html).toContain('Ada Lovelace');
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toContain('alert("mustache")');
    expect(html).not.toContain('alert("deep")');
    expect(html).not.toMatch(/<iframe/i);
    expect(html).not.toMatch(/onclick/i);
  });

  it('strips quote-adjacent and quote-embedded-gt event handlers in template HTML', () => {
    const cv = makeSampleCv();
    const html = renderCvHtml(cv, {
      html: [
        '<img src="x"onerror="alert(1)">',
        '<svg x="1"onload="alert(1)"></svg>',
        '<img title=">" onerror="alert(1)" src="x">',
        '<div title=\'>\' onclick=\'alert(1)\'>Safe</div>',
      ].join(''),
      css: '',
    });

    expect(html).toContain('Safe');
    expect(html).not.toMatch(/\bon(?:error|load|click)\s*=/i);
    expect(html).not.toContain('alert(1)');
  });

  it('strips dangerous URL schemes and style/link/meta/base tags from template HTML', () => {
    const cv = makeSampleCv();
    const html = renderCvHtml(cv, {
      html: [
        '<a href="javascript:alert(1)">click</a>',
        '<a href="&#106;avascript:alert(2)">encoded</a>',
        '<a href="vbscript:msgbox(1)">vb</a>',
        '<a href="data:text/html,<script>alert(3)</script>">data</a>',
        '<form><button formaction="javascript:alert(4)">go</button></form>',
        '<svg><a xlink:href="javascript:alert(5)">svg</a></svg>',
        '<style>@import "https://evil.com/x.css";</style>',
        '<link rel="stylesheet" href="https://evil.com/x.css">',
        '<link title=">" rel="stylesheet" href="https://evil.com/gt.css">',
        '<img src="javascript:alert(6)">',
        '<meta http-equiv="refresh" content="0;url=https://evil.com">',
        '<base href="https://evil.com/">',
        '<a href="https://example.com">ok</a>',
      ].join(''),
      css: '',
    });

    const bodyMatch = html.match(/<body>([\s\S]*)<\/body>/i);
    const body = bodyMatch?.[1] ?? '';

    expect(body).toContain('click');
    expect(body).toContain('href="https://example.com"');
    expect(body).not.toMatch(/javascript:/i);
    expect(body).not.toMatch(/vbscript:/i);
    expect(body).not.toMatch(/data:text\/html/i);
    expect(body).not.toContain('evil.com');
    expect(body).not.toMatch(/<style\b/i);
    expect(body).not.toMatch(/<link\b/i);
    expect(body).not.toMatch(/<meta\b/i);
    expect(body).not.toMatch(/<base\b/i);
  });

  it('blocks unclosed mustache attribute bypasses, non-alnum HTML5 tags, and form action javascript URLs', () => {
    const cv = makeSampleCv();
    const html = renderCvHtml(cv, {
      html: [
        '<img a{{ src="x" onerror="alert(1)">',
        '<div a{{><img src="x" onerror="alert(2)"><a href="javascript:alert(3)">x</a></div>',
        '<x_y autofocus tabindex="0" onfocus="alert(4)">hi</x_y>',
        '<x.y onclick="alert(5)">ok</x.y>',
        '<form action="javascript:alert(6)"><button>Go</button></form>',
      ].join(''),
      css: '',
    });

    const bodyMatch = html.match(/<body>([\s\S]*)<\/body>/i);
    const body = bodyMatch?.[1] ?? '';

    expect(body).toContain('hi');
    expect(body).toContain('ok');
    expect(body).toContain('Go');
    expect(body).not.toMatch(/\bon(?:error|focus|click)\s*=/i);
    expect(body).not.toMatch(/javascript:/i);
    expect(body).not.toContain('alert(');
  });

  it('sanitizes HTML5 tag names containing embedded < characters', () => {
    const cv = makeSampleCv();
    const html = renderCvHtml(cv, {
      html: [
        '<x<1 autofocus tabindex="0" onfocus="alert(1)">alpha</x<1>',
        '<x< onfocus="alert(3)">beta</x<>',
        '<a<1 href="javascript:alert(2)">gamma</a<1>',
      ].join(''),
      css: '',
    });

    const bodyMatch = html.match(/<body>([\s\S]*)<\/body>/i);
    const body = bodyMatch?.[1] ?? '';

    expect(body).toContain('alpha');
    expect(body).toContain('beta');
    expect(body).toContain('gamma');
    expect(body).not.toMatch(/\bonfocus\s*=/i);
    expect(body).not.toMatch(/javascript:/i);
    expect(body).not.toContain('alert(');
  });

  it('exposes section presence flags respecting content emptiness and hiddenSections', () => {
    const cv = makeSampleCv();
    cv.content.education = [
      {
        id: 'edu-1',
        institution: 'University of London',
        degree: 'BSc',
        fieldOfStudy: 'Mathematics',
        location: 'London',
        startDate: '2015',
        endDate: '2019',
        gpa: '4.0',
        highlights: ['First-class honors'],
      },
    ];
    cv.content.skills = [{ id: 'sk-1', category: 'Core', items: ['TypeScript', 'Node.js'] }];
    cv.content.projects = [
      {
        id: 'pr-1',
        name: 'Engine',
        role: 'Author',
        url: 'https://ada.dev/engine',
        startDate: '2021',
        endDate: '',
        description: 'Analytical engine simulator',
        technologies: ['TypeScript', 'Rust'],
        highlights: ['Open sourced'],
      },
    ];
    cv.content.certifications = [
      { id: 'c-1', name: 'AWS SA', issuer: 'AWS', issueDate: '2023', expiryDate: '', credentialId: '', url: '' },
    ];
    cv.content.languages = [{ id: 'l-1', name: 'English', proficiency: 'Native' }];
    cv.content.references = [
      { id: 'r-1', name: 'Charles Babbage', title: 'Professor', company: 'Cambridge', email: '', phone: '', relationship: 'Mentor' },
    ];

    const flagTemplate = {
      html: [
        '{{#hasPersonal}}[P]{{/hasPersonal}}',
        '{{#hasSummary}}[SU]{{/hasSummary}}',
        '{{#hasExperience}}[EX]{{/hasExperience}}',
        '{{#hasEducation}}[ED]{{/hasEducation}}',
        '{{#hasSkills}}[SK]{{/hasSkills}}',
        '{{#hasProjects}}[PR]{{/hasProjects}}',
        '{{#hasCertifications}}[CE]{{/hasCertifications}}',
        '{{#hasLanguages}}[LA]{{/hasLanguages}}',
        '{{#hasReferences}}[RE]{{/hasReferences}}',
      ].join(''),
      css: '',
    };

    const fullHtml = renderCvHtml(cv, flagTemplate);
    expect(fullHtml).toContain('[P][SU][EX][ED][SK][PR][CE][LA][RE]');

    cv.design.hiddenSections = ['personal', 'summary', 'experience', 'projects'];
    const hiddenHtml = renderCvHtml(cv, flagTemplate);
    expect(hiddenHtml).not.toContain('[P]');
    expect(hiddenHtml).not.toContain('[SU]');
    expect(hiddenHtml).not.toContain('[EX]');
    expect(hiddenHtml).not.toContain('[PR]');
    expect(hiddenHtml).toContain('[ED][SK][CE][LA][RE]');

    const emptyCv: CvRenderInput = {
      title: 'Empty CV',
      design: createDefaultCvDesign(),
      content: createEmptyCvContent(),
    };
    emptyCv.content.summary = '<p>   </p>';
    const emptyHtml = renderCvHtml(emptyCv, flagTemplate);
    expect(emptyHtml).not.toMatch(/\[(P|SU|EX|ED|SK|PR|CE|LA|RE)\]/);
  });

  it('computes derived dateRange, hasHighlights, itemsText, and technologiesText helpers', () => {
    const cv = makeSampleCv();
    cv.content.experience[0]!.endDate = '';
    cv.content.experience.push({
      id: 'exp-3',
      company: 'Solo Lab',
      role: 'Consultant',
      location: '',
      startDate: '2018-01',
      endDate: '',
      current: false,
      summary: '',
      highlights: [],
    });
    cv.content.education = [
      {
        id: 'edu-1',
        institution: 'Oxford',
        degree: 'MSc',
        fieldOfStudy: 'CS',
        location: 'UK',
        startDate: '2016',
        endDate: '2018',
        gpa: '',
        highlights: ['Dean list'],
      },
    ];
    cv.content.skills = [
      { id: 'sk-1', category: 'Languages', items: ['TypeScript', 'Python', 'Go'] },
      { id: 'sk-2', category: 'Empty', items: [] },
    ];
    cv.content.projects = [
      {
        id: 'pr-1',
        name: 'NexCV',
        role: 'Lead',
        url: '',
        startDate: '2024',
        endDate: '2025',
        description: 'CV builder',
        technologies: ['React', 'Express', 'MongoDB'],
        highlights: ['100% typed'],
      },
    ];

    const html = renderCvHtml(cv, {
      html: [
        '{{#experience}}<div class="exp">{{company}}|{{dateRange}}|{{#hasHighlights}}H{{/hasHighlights}}{{^hasHighlights}}NH{{/hasHighlights}}</div>{{/experience}}',
        '{{#education}}<div class="edu">{{institution}}|{{dateRange}}|{{#hasHighlights}}H{{/hasHighlights}}</div>{{/education}}',
        '{{#skills}}<div class="sk">{{category}}|{{#hasItems}}{{itemsText}}{{/hasItems}}{{^hasItems}}NONE{{/hasItems}}</div>{{/skills}}',
        '{{#projects}}<div class="pr">{{name}}|{{dateRange}}|{{#hasTechnologies}}{{technologiesText}}{{/hasTechnologies}}|{{#hasHighlights}}H{{/hasHighlights}}</div>{{/projects}}',
      ].join(''),
      css: '',
    });

    expect(html).toContain('<div class="exp">Babbage Labs|2022-01 – Present|H</div>');
    expect(html).toContain('<div class="exp">Royal Society|2019-06 – 2021-12|NH</div>');
    expect(html).toContain('<div class="exp">Solo Lab|2018-01|NH</div>');
    expect(html).toContain('<div class="edu">Oxford|2016 – 2018|H</div>');
    expect(html).toContain('<div class="sk">Languages|TypeScript, Python, Go</div>');
    expect(html).toContain('<div class="sk">Empty|NONE</div>');
    expect(html).toContain('<div class="pr">NexCV|2024 – 2025|React · Express · MongoDB|H</div>');
  });

  it('renders relative and origin-resolved /uploads/ personal.photoUrl values cleanly (TC-UPL-011)', () => {
    const relativeUrl = '/uploads/user-1_550e8400-e29b-41d4-a716-446655440000.png';
    const absoluteUrl = `http://localhost:5173${relativeUrl}`;
    const template = {
      html: '{{#personal.photoUrl}}<img class="cv-photo" src="{{personal.photoUrl}}" alt="{{personal.fullName}}" />{{/personal.photoUrl}}',
      css: '',
    };

    const relativeCv = makeSampleCv();
    relativeCv.content.personal.photoUrl = relativeUrl;
    const relativeHtml = renderCvHtml(relativeCv, template);
    expect(relativeHtml).toContain(`src="${relativeUrl}"`);

    const absoluteCv = makeSampleCv();
    absoluteCv.content.personal.photoUrl = absoluteUrl;
    const absoluteHtml = renderCvHtml(absoluteCv, template);
    expect(absoluteHtml).toContain(`src="${absoluteUrl}"`);
  });

  it('strips javascript: and data:image/svg+xml protocols from personal.photoUrl while preserving safe raster data URIs', () => {
    const template = {
      html: '{{#personal.photoUrl}}<img class="cv-photo" src="{{personal.photoUrl}}" alt="Photo" />{{/personal.photoUrl}}',
      css: '',
    };

    const jsCv = makeSampleCv();
    jsCv.content.personal.photoUrl = 'javascript:alert(1)';
    const jsHtml = renderCvHtml(jsCv, template);
    expect(jsHtml).not.toMatch(/javascript:/i);
    expect(jsHtml).not.toMatch(/src="javascript:/i);

    const svgCv = makeSampleCv();
    svgCv.content.personal.photoUrl = 'data:image/svg+xml,<svg onload=alert(1)>';
    const svgHtml = renderCvHtml(svgCv, template);
    expect(svgHtml).not.toMatch(/data:image\/svg\+xml/i);
    expect(svgHtml).not.toContain('onload');

    const rasterCv = makeSampleCv();
    rasterCv.content.personal.photoUrl = 'data:image/png;base64,iVBORw0KGgo=';
    const rasterHtml = renderCvHtml(rasterCv, template);
    expect(rasterHtml).toContain('src="data:image/png;base64,iVBORw0KGgo="');
  });

  it('blocks HTML5 entity-encoded SVG/HTML data URIs and non-raster data: URIs while keeping safe raster data URIs and /uploads/ URLs', () => {
    const cv = makeSampleCv();
    const html = renderCvHtml(cv, {
      html: [
        '<a href="data:image&sol;svg&plus;xml,<svg onload=alert(1)>">entity-svg-link</a>',
        '<img src="data:image&sol;svg&plus;xml;base64,PHN2Zz4=" alt="entity-svg-img" />',
        '<a href="data:text&sol;html,<script>alert(1)</script>">entity-html-link</a>',
        '<a href="data:application/xhtml+xml,<html/>">xhtml-link</a>',
        '<a href="data:text/xml,<x/>">text-xml-link</a>',
        '<a href="data:application/xml,<x/>">app-xml-link</a>',
        '<img src="data:image/png;base64,iVBORw0KGgo=" alt="safe-raster" />',
        '<img src="/uploads/user-1_550e8400-e29b-41d4-a716-446655440000.png" alt="safe-upload" />',
      ].join(''),
      css: '',
    });

    const bodyMatch = html.match(/<body>([\s\S]*)<\/body>/i);
    const body = bodyMatch?.[1] ?? '';

    expect(body).not.toMatch(/href\s*=\s*"data:/i);
    expect(body).not.toMatch(/src\s*=\s*"data:image&sol;/i);
    expect(body).not.toMatch(/data:image&sol;svg&plus;xml/i);
    expect(body).not.toMatch(/data:text&sol;html/i);
    expect(body).not.toMatch(/data:application\/xhtml\+xml/i);
    expect(body).not.toMatch(/data:text\/xml/i);
    expect(body).not.toMatch(/data:application\/xml/i);
    expect(body).toContain('src="data:image/png;base64,iVBORw0KGgo="');
    expect(body).toContain('src="/uploads/user-1_550e8400-e29b-41d4-a716-446655440000.png"');
  });

  it('emits allowlisted Google Font @import before :root and category-matched fallbacks (TC-TPL-012)', () => {
    const cases = [
      {
        font: 'Merriweather',
        expectedUrl:
          'https://fonts.googleapis.com/css2?family=Merriweather:ital,wght@0,400;0,700;1,400;1,700&display=swap',
        expectedStack: "'Merriweather', Georgia, 'Times New Roman', serif",
      },
      {
        font: 'Playfair Display',
        expectedUrl:
          'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&display=swap',
        expectedStack: "'Playfair Display', Georgia, 'Times New Roman', serif",
      },
      {
        font: 'JetBrains Mono',
        expectedUrl:
          'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap',
        expectedStack: "'JetBrains Mono', ui-monospace, 'Cascadia Code', Consolas, monospace",
      },
      {
        font: 'Source Sans 3',
        expectedUrl:
          'https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;600;700&display=swap',
        expectedStack: "'Source Sans 3', system-ui, -apple-system, sans-serif",
      },
      {
        font: 'Lato',
        expectedUrl:
          'https://fonts.googleapis.com/css2?family=Lato:ital,wght@0,400;0,700;1,400;1,700&display=swap',
        expectedStack: "'Lato', system-ui, -apple-system, sans-serif",
      },
    ] as const;

    for (const font of FONT_FAMILIES) {
      expect(getGoogleFontImportUrl(font)).toMatch(
        /^https:\/\/fonts\.googleapis\.com\/css2\?family=.+&display=swap$/,
      );
    }

    for (const { font, expectedUrl, expectedStack } of cases) {
      expect(getGoogleFontImportUrl(font)).toBe(expectedUrl);
      expect(buildFontFamilyStack(font)).toBe(expectedStack);

      const cv = makeSampleCv();
      cv.design.fontFamily = font;
      const html = renderCvHtml(cv, { html: '<div>{{personal.fullName}}</div>', css: '' });

      const importRule = `@import url('${expectedUrl}');`;
      const importIdx = html.indexOf(importRule);
      const rootIdx = html.indexOf(':root {');

      expect(importIdx).toBeGreaterThan(-1);
      expect(rootIdx).toBeGreaterThan(importIdx);
      expect(html).toContain(`--cv-font: ${expectedStack};`);
    }
  });

  it('renders designCss and safeTemplateCss in separate <style> blocks so template @import stays valid (TC-TPL-012)', () => {
    const cv = makeSampleCv();
    cv.design.fontFamily = 'Merriweather';
    const templateImport =
      "@import url('https://fonts.googleapis.com/css2?family=Lato:wght@400;700&display=swap');";

    const html = renderCvHtml(cv, {
      html: '<h1>{{personal.fullName}}</h1>',
      css: `${templateImport}\nh1 { font-family: var(--cv-font); }`,
    });

    const styleBlocks = [...html.matchAll(/<style>\n?([\s\S]*?)\n?<\/style>/g)].map(
      (match) => match[1] ?? '',
    );

    expect(styleBlocks).toHaveLength(2);
    expect(styleBlocks[0]).toMatch(
      /^@import url\('https:\/\/fonts\.googleapis\.com\/css2\?family=Merriweather:/,
    );
    expect(styleBlocks[0]).toContain(':root {');
    expect(styleBlocks[1]?.trimStart().startsWith(templateImport)).toBe(true);
    expect(styleBlocks[1]).not.toContain(':root {');
    expect(styleBlocks[1]).toContain('h1 { font-family: var(--cv-font); }');
  });

  it('blocks unknown, prototype-key, and injection fontFamily values from emitting @import URLs (TC-TPL-012)', () => {
    const hostileFonts = [
      'Arial; @import url(https://evil.com/steal.css)',
      '__proto__',
      'constructor',
      'toString',
      "'; } </style><script>alert(1)</script><style>",
    ];

    for (const font of hostileFonts) {
      expect(getGoogleFontImportUrl(font)).toBeNull();

      const cv = makeSampleCv();
      cv.design.fontFamily = font;
      const html = renderCvHtml(cv, { html: '<div>{{personal.fullName}}</div>', css: '' });

      expect(html).not.toContain("@import url('");
      expect(html).not.toMatch(/<script/i);
      expect(html).toContain('system-ui, -apple-system, sans-serif;');
    }

    expect(buildFontFamilyStack(`'";{}<>\\`)).toBe("'Inter', system-ui, -apple-system, sans-serif");
  });

  it('strips ASCII control characters including form-feed from fontFamily in buildFontFamilyStack', () => {
    expect(buildFontFamilyStack('Merri\fweather\u0000\u000b\u001b\u007f')).toBe(
      "'Merriweather', Georgia, 'Times New Roman', serif",
    );
    expect(buildFontFamilyStack('\u0000\f\t\r\n\u001f\u007f')).toBe(
      "'Inter', system-ui, -apple-system, sans-serif",
    );
  });

  it('emits Google Fonts preconnect links in <head> before <style> only when Google Fonts are imported', () => {
    const preconnectApi = '<link rel="preconnect" href="https://fonts.googleapis.com" />';
    const preconnectStatic = '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />';

    const designFontCv = makeSampleCv();
    designFontCv.design.fontFamily = 'Merriweather';
    const designFontHtml = renderCvHtml(designFontCv, { html: '<p>Hi</p>', css: '' });
    const designHead = designFontHtml.slice(
      designFontHtml.indexOf('<head>'),
      designFontHtml.indexOf('</head>'),
    );
    expect(designHead).toContain(preconnectApi);
    expect(designHead).toContain(preconnectStatic);
    expect(designHead.indexOf(preconnectApi)).toBeLessThan(designHead.indexOf('<style>'));
    expect(designHead.indexOf(preconnectStatic)).toBeLessThan(designHead.indexOf('<style>'));

    const templateFontCv = makeSampleCv();
    templateFontCv.design.fontFamily = 'System Fallback';
    const templateFontHtml = renderCvHtml(templateFontCv, {
      html: '<p>Hi</p>',
      css: "@import url('https://fonts.googleapis.com/css2?family=Lato:wght@400;700&display=swap');\np { color: black; }",
    });
    const templateHead = templateFontHtml.slice(
      templateFontHtml.indexOf('<head>'),
      templateFontHtml.indexOf('</head>'),
    );
    expect(templateHead).toContain(preconnectApi);
    expect(templateHead).toContain(preconnectStatic);
    expect(templateHead.indexOf(preconnectApi)).toBeLessThan(templateHead.indexOf('<style>'));
    expect(templateHead.indexOf(preconnectStatic)).toBeLessThan(templateHead.indexOf('<style>'));

    const noFontCv = makeSampleCv();
    noFontCv.design.fontFamily = 'System Fallback';
    const noFontHtml = renderCvHtml(noFontCv, {
      html: '<p>Hi</p>',
      css: "@import url('https://evil.example/font.css');\np { color: black; }",
    });
    expect(noFontHtml).not.toContain('rel="preconnect"');
    expect(noFontHtml).not.toContain('fonts.gstatic.com');
  });
});

describe('Admin & auth shared schemas', () => {
  it('defaults UserProfileSchema.isSuspended to false and parses AdminStatsResponseSchema', () => {
    const profile = UserProfileSchema.parse({
      id: 'u-1',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      plan: 'pro',
      role: 'admin',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    });
    expect(profile.isSuspended).toBe(false);

    const stats = AdminStatsResponseSchema.parse({
      users: { total: 10, active: 9, suspended: 1, admins: 2, freePlan: 7, proPlan: 3 },
      cvs: { total: 24 },
      templates: { total: 5, active: 4, inactive: 1 },
      monthlyUsage: { monthKey: '2026-12', pdfExportCount: 40, aiSummaryCount: 12, aiBulletsCount: 18 },
      recentSignups: [
        {
          id: 'u-2',
          name: 'Grace Hopper',
          email: 'grace@example.com',
          plan: 'free',
          role: 'user',
          isSuspended: false,
          createdAt: '2026-12-10T10:00:00.000Z',
        },
      ],
    });
    expect(stats.templates.active).toBe(4);
    expect(stats.recentSignups).toHaveLength(1);
  });

  it('validates AdminUpdateUserInputSchema, AdminUserListQuerySchema, and ListAdminTemplatesQuerySchema', () => {
    expect(AdminUpdateUserInputSchema.safeParse({}).success).toBe(false);
    expect(AdminUpdateUserInputSchema.parse({ role: 'admin' })).toEqual({ role: 'admin' });
    expect(AdminUpdateUserInputSchema.parse({ plan: 'pro' })).toEqual({ plan: 'pro' });

    const listQuery = AdminUserListQuerySchema.parse({ search: '   ', page: '2', limit: '50' });
    expect(listQuery).toEqual({ search: undefined, status: 'all', page: 2, limit: 50 });
    expect(AdminUserListQuerySchema.safeParse({ limit: 101 }).success).toBe(false);

    const tplQuery = ListAdminTemplatesQuerySchema.parse({ category: 'ats' });
    expect(tplQuery).toEqual({ category: 'ats', status: 'all' });
  });
});
