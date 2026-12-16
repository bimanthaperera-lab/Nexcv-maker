export {
  CV_SECTION_KEYS,
  ERROR_CODES,
  FONT_FAMILIES,
  type ErrorCode,
  type FontFamily,
} from './constants/cv.js';

export type {
  ApiErrorResponse,
  ApiListSuccess,
  ApiSuccess,
  PaginationMeta,
} from './schemas/api.js';

export {
  ForgotPasswordInputSchema,
  LoginInputSchema,
  RegisterInputSchema,
  ResetPasswordInputSchema,
  UserProfileSchema,
  type ForgotPasswordInput,
  type LoginInput,
  type RegisterInput,
  type ResetPasswordInput,
  type UserProfile,
} from './schemas/auth.js';

export {
  CreateTemplateInputSchema,
  TemplateBundleSchema,
  TemplateCategorySchema,
  TemplateDefaultDesignSchema,
  TemplateMetadataSchema,
  TemplateSlugParamSchema,
  TemplateTierSchema,
  UpdateTemplateInputSchema,
  type CreateTemplateInput,
  type TemplateBundle,
  type TemplateCategory,
  type TemplateDefaultDesign,
  type TemplateMetadata,
  type TemplateTier,
  type UpdateTemplateInput,
} from './schemas/template.js';

export {
  CertificationItemSchema,
  CreateCvInputSchema,
  CvContentSchema,
  CvDesignSchema,
  CvDocumentSchema,
  CvRenderInputSchema,
  CvSectionKeySchema,
  EducationItemSchema,
  ExperienceItemSchema,
  LanguageItemSchema,
  PersonalInfoSchema,
  ProjectItemSchema,
  ReferenceItemSchema,
  SkillGroupSchema,
  UpdateCvInputSchema,
  createDefaultCvDesign,
  createEmptyCvContent,
  type CertificationItem,
  type CreateCvInput,
  type CvContent,
  type CvDesign,
  type CvDocument,
  type CvRenderInput,
  type CvSectionKey,
  type EducationItem,
  type ExperienceItem,
  type LanguageItem,
  type PersonalInfo,
  type ProjectItem,
  type ReferenceItem,
  type SkillGroup,
  type UpdateCvInput,
} from './schemas/cv.js';

export {
  escapeHtml,
  sanitizeCss,
  sanitizeRichText,
} from './renderer/sanitizeHtml.js';

export {
  renderCvHtml,
  type RenderCvOptions,
} from './renderer/renderCvHtml.js';
