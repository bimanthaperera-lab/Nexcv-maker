import type { CreateTemplateInput } from '@nexcv/shared';

import { classicMinimalTemplate } from './classicMinimal.js';
import { compactAtsTemplate } from './compactAts.js';
import { executiveSerifTemplate } from './executiveSerif.js';
import { modernTwoColumnTemplate } from './modernTwoColumn.js';
import { technicalCleanTemplate } from './technicalClean.js';

export const STARTER_TEMPLATES: readonly CreateTemplateInput[] = [
  classicMinimalTemplate,
  modernTwoColumnTemplate,
  technicalCleanTemplate,
  executiveSerifTemplate,
  compactAtsTemplate,
];
