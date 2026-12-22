// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createNewDraft, type StudioCvDraft } from '../builder/store/types';
import {
  SignOutDraftModal,
  type SignOutDraftModalProps,
} from './SignOutDraftModal';

function makeDraft(title: string, idSuffix: string): StudioCvDraft {
  const draft = createNewDraft(title);
  draft.id = `local-draft-${idSuffix}`;
  draft.content.personal.fullName = 'Alex Morgan';
  return draft;
}

function renderModal(overrides: Partial<SignOutDraftModalProps> = {}) {
  const props: SignOutDraftModalProps = {
    open: true,
    drafts: [makeDraft('Staff Frontend Resume', '1')],
    phase: 'idle',
    activeAction: null,
    progress: null,
    error: null,
    onSaveAndSignOut: vi.fn(),
    onDiscardAndSignOut: vi.fn(),
    onCancel: vi.fn(),
    ...overrides,
  };

  const view = render(<SignOutDraftModal {...props} />);
  return { ...view, props };
}

function getBackdropElement(): HTMLElement {
  const presentation = screen.getByRole('presentation');
  const backdrop = presentation.querySelector<HTMLElement>('[aria-hidden="true"]');
  if (!backdrop) {
    throw new Error('Expected modal backdrop element');
  }
  return backdrop;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('SignOutDraftModal', () => {
  it('renders nothing when closed', () => {
    renderModal({ open: false });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('renders singular copy and falls back to Untitled Resume for blank draft titles', () => {
    renderModal({
      drafts: [makeDraft('   ', 'blank')],
    });

    const dialog = screen.getByRole('dialog');
    const scope = within(dialog);

    expect(
      scope.getByRole('heading', {
        name: 'Save browser draft before signing out?',
      }),
    ).toBeTruthy();
    expect(
      scope.getByText(
        '1 draft is stored only in this browser. Choose what should happen to it before you sign out.',
      ),
    ).toBeTruthy();
    expect(scope.getByText('Unsaved draft in this browser')).toBeTruthy();
    expect(scope.getByText('Untitled Resume')).toBeTruthy();
  });

  it('TC-SOG-009: renders plural copy, up to 3 title chips, and +1 more badge for 4 drafts', () => {
    renderModal({
      drafts: [
        makeDraft('Staff Frontend Resume', '1'),
        makeDraft('Backend Lead Resume', '2'),
        makeDraft('Platform Architect CV', '3'),
        makeDraft('Engineering Manager CV', '4'),
      ],
    });

    const scope = within(screen.getByRole('dialog'));

    expect(
      scope.getByRole('heading', {
        name: 'Save browser drafts before signing out?',
      }),
    ).toBeTruthy();
    expect(
      scope.getByText(
        '4 drafts are stored only in this browser. Choose what should happen to them before you sign out.',
      ),
    ).toBeTruthy();
    expect(scope.getByText('Unsaved drafts in this browser')).toBeTruthy();
    expect(scope.getByText('4')).toBeTruthy();

    expect(scope.getByText('Staff Frontend Resume')).toBeTruthy();
    expect(scope.getByText('Backend Lead Resume')).toBeTruthy();
    expect(scope.getByText('Platform Architect CV')).toBeTruthy();
    expect(scope.queryByText('Engineering Manager CV')).toBeNull();
    expect(scope.getByText('+1 more')).toBeTruthy();
  });

  it('invokes the corresponding callback when each action or Cancel is clicked and omits Keep on this device & sign out', async () => {
    const user = userEvent.setup();
    const { props } = renderModal();
    const scope = within(screen.getByRole('dialog'));

    expect(
      scope.queryByRole('button', { name: 'Keep on this device & sign out' }),
    ).toBeNull();

    await user.click(
      scope.getByRole('button', { name: 'Save to account & sign out' }),
    );
    await user.click(
      scope.getByRole('button', { name: 'Discard & sign out' }),
    );
    await user.click(scope.getByRole('button', { name: 'Cancel' }));

    expect(props.onSaveAndSignOut).toHaveBeenCalledTimes(1);
    expect(props.onDiscardAndSignOut).toHaveBeenCalledTimes(1);
    expect(props.onCancel).toHaveBeenCalledTimes(1);
  });

  it('TC-SOG-005: calls onCancel on Escape, backdrop click, and Close dialog button when idle', async () => {
    const user = userEvent.setup();
    const { props } = renderModal();

    await user.keyboard('{Escape}');
    fireEvent.click(getBackdropElement());
    await user.click(screen.getByRole('button', { name: 'Close dialog' }));

    expect(props.onCancel).toHaveBeenCalledTimes(3);
  });

  it('TC-SOG-008: locks all actions, Cancel, Close button, Escape, and backdrop while saving', async () => {
    const user = userEvent.setup();
    const { props } = renderModal({
      drafts: [makeDraft('Draft One', '1'), makeDraft('Draft Two', '2')],
      phase: 'saving',
      activeAction: 'save',
      progress: { current: 1, total: 2 },
    });

    const dialog = screen.getByRole('dialog');
    const scope = within(dialog);

    const saveBtn = scope.getByRole('button', {
      name: 'Saving 1 of 2...',
    }) as HTMLButtonElement;
    const discardBtn = scope.getByRole('button', {
      name: 'Discard & sign out',
    }) as HTMLButtonElement;
    const cancelBtn = scope.getByRole('button', {
      name: 'Cancel',
    }) as HTMLButtonElement;
    const closeBtn = scope.getByRole('button', {
      name: 'Close dialog',
    }) as HTMLButtonElement;

    expect(saveBtn.disabled).toBe(true);
    expect(saveBtn.getAttribute('aria-busy')).toBe('true');
    expect(discardBtn.disabled).toBe(true);
    expect(cancelBtn.disabled).toBe(true);
    expect(closeBtn.disabled).toBe(true);
    expect(
      scope.queryByRole('button', { name: 'Keep on this device & sign out' }),
    ).toBeNull();

    const liveRegion = dialog.querySelector('[aria-live="polite"]');
    expect(liveRegion?.textContent).toBe('Saving draft 1 of 2');

    await user.keyboard('{Escape}');
    fireEvent.click(getBackdropElement());
    fireEvent.click(closeBtn);

    expect(props.onCancel).not.toHaveBeenCalled();
  });

  it('TC-SOG-008: locks dialog and displays active signing-out copy across save and discard flows', async () => {
    const user = userEvent.setup();
    const { props, rerender } = renderModal({
      phase: 'signing-out',
      activeAction: 'save',
    });

    const dialog = screen.getByRole('dialog');
    const scope = within(dialog);

    const saveBtn = scope.getByRole('button', {
      name: 'Signing out...',
    }) as HTMLButtonElement;
    const discardBtn = scope.getByRole('button', {
      name: 'Discard & sign out',
    }) as HTMLButtonElement;
    const cancelBtn = scope.getByRole('button', {
      name: 'Cancel',
    }) as HTMLButtonElement;
    const closeBtn = scope.getByRole('button', {
      name: 'Close dialog',
    }) as HTMLButtonElement;

    expect(saveBtn.disabled).toBe(true);
    expect(saveBtn.getAttribute('aria-busy')).toBe('true');
    expect(discardBtn.disabled).toBe(true);
    expect(cancelBtn.disabled).toBe(true);
    expect(closeBtn.disabled).toBe(true);
    expect(dialog.querySelector('[aria-live="polite"]')?.textContent).toBe(
      'Signing out',
    );

    await user.keyboard('{Escape}');
    fireEvent.click(getBackdropElement());
    expect(props.onCancel).not.toHaveBeenCalled();

    rerender(
      <SignOutDraftModal
        {...props}
        phase="signing-out"
        activeAction="discard"
      />,
    );

    const discardingBtn = scope.getByRole('button', {
      name: 'Discarding & signing out...',
    }) as HTMLButtonElement;
    expect(discardingBtn.disabled).toBe(true);
    expect(discardingBtn.getAttribute('aria-busy')).toBe('true');
  });

  it('TC-SOG-006/007: renders error alert with reassurance and switches primary CTA to Retry save & sign out', () => {
    const { props, rerender } = renderModal({
      error: {
        failedCount: 1,
        importedCount: 0,
        message: 'Database temporarily unavailable',
      },
    });

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Database temporarily unavailable');
    expect(alert.textContent).toContain('You are still signed in.');
    expect(
      screen.getByRole('button', { name: 'Retry save & sign out' }),
    ).toBeTruthy();

    rerender(
      <SignOutDraftModal
        {...props}
        error={{
          failedCount: 1,
          importedCount: 0,
          message: 'Network error. You are still signed in.',
        }}
      />,
    );

    const dedupedAlert = screen.getByRole('alert');
    expect(dedupedAlert.textContent?.match(/still signed in/gi)).toHaveLength(1);
  });
});
