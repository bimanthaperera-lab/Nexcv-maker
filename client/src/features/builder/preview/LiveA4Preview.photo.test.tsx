// @vitest-environment jsdom
import {
  createDefaultCvDesign,
  createEmptyCvContent,
  type CvDocument,
} from '@nexcv/shared';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import { resetGuestPhotoStoreForTests, saveGuestPhoto } from '../store/guestPhotoStore';
import { LiveA4Preview } from './LiveA4Preview';

const RELATIVE_PHOTO_URL = '/uploads/user-1_550e8400-e29b-41d4-a716-446655440000.png';
const SAMPLE_TEMPLATE_BUNDLE = {
  slug: 'modern-minimal',
  name: 'Modern Minimal',
  version: '1.0.0',
  html: '<article>{{#personal.photoUrl}}<img class="avatar" src="{{personal.photoUrl}}" alt="{{personal.fullName}}" />{{/personal.photoUrl}}<h1>{{personal.fullName}}</h1></article>',
  css: '.avatar { width: 64px; height: 64px; }',
};

function seedDraft(photoUrl: string, withBundle: boolean): void {
  const content = createEmptyCvContent();
  content.personal.fullName = 'Ada Lovelace';
  content.personal.headline = 'Staff Engineer';
  content.personal.photoUrl = photoUrl;

  const doc: CvDocument = {
    id: 'cv-preview-1',
    userId: 'user-1',
    title: 'Ada Lovelace CV',
    templateSlug: withBundle ? 'modern-minimal' : null,
    design: createDefaultCvDesign(),
    content,
    isPublic: false,
    shareSlug: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  const store = useCvBuilderStore.getState();
  store.clearForAuthenticatedSession();
  store.upsertServerDraft(doc, true);
  store.setActiveTemplateBundle(withBundle ? SAMPLE_TEMPLATE_BUNDLE : null);
}

async function seedGuestLocalDraftWithPhoto(withBundle: boolean): Promise<{ draftId: string; dataUrl: string }> {
  localStorage.clear();
  const store = useCvBuilderStore.getState();
  store.resetToLocalDrafts();
  const draftId = store.getActiveDraft().id;
  store.updatePersonal({
    fullName: 'Ada Lovelace',
    headline: 'Staff Engineer',
    photoUrl: '',
  });
  store.setTemplateSlug(withBundle ? SAMPLE_TEMPLATE_BUNDLE.slug : null);
  store.setActiveTemplateBundle(withBundle ? SAMPLE_TEMPLATE_BUNDLE : null);

  const pngFile = new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], 'guest.png', {
    type: 'image/png',
  });
  const saved = await saveGuestPhoto(draftId, pngFile);
  store.setDraftHasLocalPhoto(draftId, true);
  return { draftId, dataUrl: saved.dataUrl };
}

beforeEach(() => {
  resetGuestPhotoStoreForTests();
});

afterEach(() => {
  cleanup();
  resetGuestPhotoStoreForTests();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('LiveA4Preview photo rendering (TC-UPL-011)', () => {
  it('resolves relative /uploads URL in iframe srcDoc while keeping sandbox="" and relative photoUrl in store', () => {
    seedDraft(RELATIVE_PHOTO_URL, true);

    render(<LiveA4Preview />);

    const iframe = screen.getByTitle('Live CV template preview') as HTMLIFrameElement;
    expect(iframe.getAttribute('sandbox')).toBe('');

    const srcDoc = iframe.getAttribute('srcdoc') ?? iframe.srcdoc;
    const expectedOriginUrl = `${window.location.origin}${RELATIVE_PHOTO_URL}`;
    expect(srcDoc).toContain(`src="${expectedOriginUrl}"`);

    expect(useCvBuilderStore.getState().getActiveDraft().content.personal.photoUrl).toBe(
      RELATIVE_PHOTO_URL,
    );
  });

  it('renders headshot img in WireframeSheet fallback when photoUrl is present and omits it when empty or dangerous', () => {
    seedDraft(RELATIVE_PHOTO_URL, false);
    const { rerender } = render(<LiveA4Preview />);

    const img = screen.getByAltText('Ada Lovelace headshot') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe(`${window.location.origin}${RELATIVE_PHOTO_URL}`);

    useCvBuilderStore.getState().updatePersonal({ photoUrl: '' });
    rerender(<LiveA4Preview />);
    expect(screen.queryByRole('img')).toBeNull();

    useCvBuilderStore.getState().updatePersonal({ photoUrl: 'javascript:alert(1)' });
    rerender(<LiveA4Preview />);
    expect(screen.queryByRole('img')).toBeNull();

    useCvBuilderStore
      .getState()
      .updatePersonal({ photoUrl: 'data:image/svg+xml,<svg onload=alert(1)>' });
    rerender(<LiveA4Preview />);
    expect(screen.queryByRole('img')).toBeNull();

    useCvBuilderStore
      .getState()
      .updatePersonal({ photoUrl: 'data:image/png,raw' });
    rerender(<LiveA4Preview />);
    expect(screen.queryByRole('img')).toBeNull();

    useCvBuilderStore
      .getState()
      .updatePersonal({ photoUrl: 'data:image/svg+xml;base64,PHN2Zy8+' });
    rerender(<LiveA4Preview />);
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('renders guest local photo data URL in sandboxed iframe srcDoc while keeping personal.photoUrl empty in store', async () => {
    const { dataUrl } = await seedGuestLocalDraftWithPhoto(true);
    expect(dataUrl).toMatch(/^data:image\/png;base64,/);

    render(<LiveA4Preview />);

    const iframe = screen.getByTitle('Live CV template preview') as HTMLIFrameElement;
    expect(iframe.getAttribute('sandbox')).toBe('');

    const srcDoc = iframe.getAttribute('srcdoc') ?? iframe.srcdoc;
    expect(srcDoc).toContain(`src="${dataUrl}"`);
    expect(useCvBuilderStore.getState().getActiveDraft().content.personal.photoUrl).toBe('');
  });

  it('renders guest local photo data URL in WireframeSheet while keeping personal.photoUrl empty in store', async () => {
    const { dataUrl } = await seedGuestLocalDraftWithPhoto(false);
    expect(dataUrl).toMatch(/^data:image\/png;base64,/);

    render(<LiveA4Preview />);

    const img = screen.getByAltText('Ada Lovelace headshot') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe(dataUrl);
    expect(useCvBuilderStore.getState().getActiveDraft().content.personal.photoUrl).toBe('');
  });
});
