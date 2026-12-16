import type { CvSectionKey } from '@nexcv/shared';
import { CertificationsSectionForm } from './CertificationsSectionForm';
import { EducationSectionForm } from './EducationSectionForm';
import { ExperienceSectionForm } from './ExperienceSectionForm';
import { LanguagesSectionForm } from './LanguagesSectionForm';
import { PersonalSectionForm } from './PersonalSectionForm';
import { ProjectsSectionForm } from './ProjectsSectionForm';
import { ReferencesSectionForm } from './ReferencesSectionForm';
import { SkillsSectionForm } from './SkillsSectionForm';
import { SummarySectionForm } from './SummarySectionForm';

export interface SectionEditorRouterProps {
  section: CvSectionKey;
}

export function SectionEditorRouter({ section }: SectionEditorRouterProps) {
  switch (section) {
    case 'personal':
      return <PersonalSectionForm />;
    case 'summary':
      return <SummarySectionForm />;
    case 'experience':
      return <ExperienceSectionForm />;
    case 'education':
      return <EducationSectionForm />;
    case 'skills':
      return <SkillsSectionForm />;
    case 'projects':
      return <ProjectsSectionForm />;
    case 'certifications':
      return <CertificationsSectionForm />;
    case 'languages':
      return <LanguagesSectionForm />;
    case 'references':
      return <ReferencesSectionForm />;
  }
}
