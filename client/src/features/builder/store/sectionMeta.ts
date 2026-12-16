import type { CvContent, CvSectionKey } from '@nexcv/shared';

export interface SectionMetaItem {
  key: CvSectionKey;
  label: string;
  shortLabel: string;
  description: string;
  reorderable: boolean;
}

export const SECTION_META_LIST: readonly SectionMetaItem[] = [
  {
    key: 'personal',
    label: 'Personal details',
    shortLabel: 'Personal',
    description: 'Name, headline, contact details, and public profile links.',
    reorderable: false,
  },
  {
    key: 'summary',
    label: 'Professional summary',
    shortLabel: 'Summary',
    description: 'Concise 2–4 sentence overview of your core strengths and impact.',
    reorderable: true,
  },
  {
    key: 'experience',
    label: 'Work experience',
    shortLabel: 'Experience',
    description: 'Roles, companies, timelines, and measurable achievements.',
    reorderable: true,
  },
  {
    key: 'education',
    label: 'Education',
    shortLabel: 'Education',
    description: 'Degrees, institutions, graduation dates, and honors.',
    reorderable: true,
  },
  {
    key: 'skills',
    label: 'Skills',
    shortLabel: 'Skills',
    description: 'Grouped technical and domain skills optimized for ATS scanners.',
    reorderable: true,
  },
  {
    key: 'projects',
    label: 'Projects',
    shortLabel: 'Projects',
    description: 'Notable products, open-source work, and portfolio highlights.',
    reorderable: true,
  },
  {
    key: 'certifications',
    label: 'Certifications',
    shortLabel: 'Certifications',
    description: 'Verified licenses, credentials, and industry certifications.',
    reorderable: true,
  },
  {
    key: 'languages',
    label: 'Languages',
    shortLabel: 'Languages',
    description: 'Spoken and written languages with proficiency levels.',
    reorderable: true,
  },
  {
    key: 'references',
    label: 'References',
    shortLabel: 'References',
    description: 'Professional contacts who can vouch for your work.',
    reorderable: true,
  },
] as const;

export const SECTION_META_MAP: Record<CvSectionKey, SectionMetaItem> = {
  personal: SECTION_META_LIST[0]!,
  summary: SECTION_META_LIST[1]!,
  experience: SECTION_META_LIST[2]!,
  education: SECTION_META_LIST[3]!,
  skills: SECTION_META_LIST[4]!,
  projects: SECTION_META_LIST[5]!,
  certifications: SECTION_META_LIST[6]!,
  languages: SECTION_META_LIST[7]!,
  references: SECTION_META_LIST[8]!,
};

export function getSectionCompletionCount(content: CvContent, key: CvSectionKey): number {
  switch (key) {
    case 'personal': {
      const fields = [
        content.personal.fullName,
        content.personal.headline,
        content.personal.email,
        content.personal.phone,
        content.personal.location,
        content.personal.website,
        content.personal.linkedin,
        content.personal.github,
      ];
      return fields.filter((value) => value.trim().length > 0).length;
    }
    case 'summary':
      return content.summary.trim().length > 0 ? 1 : 0;
    case 'experience':
      return content.experience.length;
    case 'education':
      return content.education.length;
    case 'skills':
      return content.skills.length;
    case 'projects':
      return content.projects.length;
    case 'certifications':
      return content.certifications.length;
    case 'languages':
      return content.languages.length;
    case 'references':
      return content.references.length;
  }
}

export function getDraftCompletionPercent(content: CvContent): number {
  const checkpoints = [
    content.personal.fullName.trim().length > 0 && content.personal.email.trim().length > 0,
    content.summary.trim().length > 0,
    content.experience.length > 0,
    content.education.length > 0,
    content.skills.length > 0,
  ];
  const done = checkpoints.filter(Boolean).length;
  return Math.round((done / checkpoints.length) * 100);
}
