import {
  createDefaultCvDesign,
  createEmptyCvContent,
  type CvContent,
  type CvDesign,
} from '@nexcv/shared';

export interface StudioCvDraft {
  id: string;
  title: string;
  templateSlug: string | null;
  design: CvDesign;
  content: CvContent;
  createdAt: string;
  updatedAt: string;
}

export type BuilderEditorTab = 'content' | 'design';

export interface ActiveTemplateBundle {
  slug: string;
  name: string;
  html: string;
  css: string;
  version: string;
}

let fallbackCounter = 0;

export function createItemId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  fallbackCounter += 1;
  return `item-${Date.now().toString(36)}-${fallbackCounter.toString(36)}`;
}

export function createNewDraft(title = 'Untitled Resume'): StudioCvDraft {
  const now = new Date().toISOString();
  const normalizedTitle = title.trim() || 'Untitled Resume';
  return {
    id: createItemId(),
    title: normalizedTitle,
    templateSlug: null,
    design: createDefaultCvDesign(),
    content: createEmptyCvContent(),
    createdAt: now,
    updatedAt: now,
  };
}
