import type { AdminUserSummary } from '@nexcv/shared';
import { LogOut, MoreHorizontal, RotateCcw, Shield, Trash2 } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../../lib/cn';
import type { UserModalAction } from './UserActionModals';

export interface UserRowGuardState {
  isSelf: boolean;
  canChangeRole: boolean;
  canSuspend: boolean;
  canDelete: boolean;
  selfGuardReason: string | null;
  deleteGuardReason: string | null;
}

const SELF_GUARD_REASON = 'You cannot demote, suspend, or delete your own admin account.';
const SELF_DELETE_REASON = 'Cannot delete your own account';
const ACTIVE_DELETE_REASON = 'Suspend account first to enable';

export function getRowGuardState(
  target: AdminUserSummary,
  currentActorId: string | null,
): UserRowGuardState {
  if (currentActorId !== null && target.id === currentActorId) {
    return {
      isSelf: true,
      canChangeRole: false,
      canSuspend: false,
      canDelete: false,
      selfGuardReason: SELF_GUARD_REASON,
      deleteGuardReason: SELF_DELETE_REASON,
    };
  }
  return {
    isSelf: false,
    canChangeRole: true,
    canSuspend: true,
    canDelete: target.isSuspended,
    selfGuardReason: null,
    deleteGuardReason: target.isSuspended ? null : ACTIVE_DELETE_REASON,
  };
}

export interface UserRowActionsMenuProps {
  user: AdminUserSummary;
  guard: UserRowGuardState;
  disabled?: boolean;
  onRequestAction: (action: UserModalAction) => void;
}

interface MenuCoords {
  top: number;
  left: number;
}

const MENU_WIDTH = 236;
const ESTIMATED_MENU_HEIGHT = 248;
const VIEWPORT_MARGIN = 12;
const TRIGGER_GAP = 6;

function computeMenuCoords(triggerRect: DOMRect, menuHeight: number): MenuCoords {
  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 800;

  const left = Math.max(
    VIEWPORT_MARGIN,
    Math.min(viewportWidth - MENU_WIDTH - VIEWPORT_MARGIN, triggerRect.right - MENU_WIDTH),
  );
  const openAbove = triggerRect.bottom + menuHeight + VIEWPORT_MARGIN > viewportHeight;
  const top = openAbove
    ? Math.max(VIEWPORT_MARGIN, triggerRect.top - menuHeight - TRIGGER_GAP)
    : triggerRect.bottom + TRIGGER_GAP;

  return { top, left };
}

export function UserRowActionsMenu({
  user,
  guard,
  disabled = false,
  onRequestAction,
}: UserRowActionsMenuProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<MenuCoords>({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const initialFocusRef = useRef<'first' | 'last'>('first');

  const getEnabledMenuItems = useCallback(
    () =>
      Array.from(
        menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])') ??
          [],
      ),
    [],
  );

  const focusMenuItem = useCallback(
    (target: 'first' | 'last') => {
      const items = getEnabledMenuItems();
      (target === 'last' ? items[items.length - 1] : items[0])?.focus();
    },
    [getEnabledMenuItems],
  );

  const closeMenu = useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (disabled && open) setOpen(false);
  }, [disabled, open]);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const measuredHeight = menuRef.current?.offsetHeight || ESTIMATED_MENU_HEIGHT;
    setCoords(computeMenuCoords(triggerRef.current.getBoundingClientRect(), measuredHeight));
  }, [open]);

  useEffect(() => {
    if (open) focusMenuItem(initialFocusRef.current);
  }, [open, focusMenuItem]);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerOutside = (event: MouseEvent | PointerEvent) => {
      const target = event.target as Node | null;
      if (!target || menuRef.current?.contains(target) || triggerRef.current?.contains(target)) {
        return;
      }
      closeMenu(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu(true);
      }
    };
    const handleViewportChange = () => closeMenu(false);

    document.addEventListener('pointerdown', handlePointerOutside);
    document.addEventListener('mousedown', handlePointerOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerOutside);
      document.removeEventListener('mousedown', handlePointerOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [open, closeMenu]);

  const openMenu = (focusTarget: 'first' | 'last' = 'first') => {
    if (disabled) return;
    initialFocusRef.current = focusTarget;
    if (open) {
      focusMenuItem(focusTarget);
      return;
    }
    if (triggerRef.current) {
      setCoords(computeMenuCoords(triggerRef.current.getBoundingClientRect(), ESTIMATED_MENU_HEIGHT));
    }
    setOpen(true);
  };

  const handleToggle = () => {
    if (disabled) return;
    if (open) {
      closeMenu(false);
      return;
    }
    openMenu('first');
  };

  const handleTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      openMenu('first');
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      openMenu('last');
    }
  };

  const handleSelectAction = (action: UserModalAction) => {
    setOpen(false);
    triggerRef.current?.focus();
    onRequestAction(action);
  };

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Tab') {
      closeMenu(false);
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;

    const items = getEnabledMenuItems();
    if (items.length === 0) return;

    event.preventDefault();
    const currentIndex = items.findIndex((item) => item === document.activeElement);
    if (event.key === 'Home') items[0]?.focus();
    else if (event.key === 'End') items[items.length - 1]?.focus();
    else if (event.key === 'ArrowDown') items[(currentIndex + 1) % items.length]?.focus();
    else if (event.key === 'ArrowUp') items[(currentIndex - 1 + items.length) % items.length]?.focus();
  };

  const isPromoting = user.role !== 'admin';
  const nextRole = isPromoting ? 'admin' : 'user';
  const roleSubtitle = !guard.canChangeRole
    ? 'Cannot change your own role'
    : isPromoting
      ? 'Requires email confirmation'
      : 'Removes admin console access';
  const deleteSubtitle = guard.deleteGuardReason ?? 'Permanently removes account & CVs';

  const menuItemBaseClass =
    'flex w-full items-start gap-2 rounded-md border-0 bg-transparent px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent';
  const menuItemClass = cn(menuItemBaseClass, 'text-ink hover:bg-surface-subtle focus:bg-surface-subtle');
  const dangerMenuItemClass = cn(menuItemBaseClass, 'text-danger hover:bg-danger-soft focus:bg-danger-soft');

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`More actions for ${user.name}`}
        disabled={disabled}
        onClick={handleToggle}
        onKeyDown={handleTriggerKeyDown}
        className={cn(
          'inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-surface text-ink-secondary shadow-studio-xs transition-colors cursor-pointer',
          'hover:border-border-strong hover:bg-canvas hover:text-ink',
          'disabled:cursor-not-allowed disabled:opacity-50',
          open && 'border-border-strong bg-canvas text-ink',
        )}
      >
        <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={`Actions for ${user.name}`}
            onKeyDown={handleMenuKeyDown}
            style={{ top: `${coords.top}px`, left: `${coords.left}px`, width: `${MENU_WIDTH}px` }}
            className="fixed z-[45] rounded-[10px] border border-border bg-surface p-1.5 shadow-studio-md"
          >
            <div className="px-2.5 pb-1 pt-1.5 text-[11px] font-medium text-ink-muted">
              Account actions
            </div>

            <button
              type="button"
              role="menuitem"
              className={menuItemClass}
              onClick={() => handleSelectAction({ type: 'revoke', user })}
            >
              <LogOut className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-secondary" aria-hidden="true" />
              <span>Revoke active sessions</span>
            </button>

            <button
              type="button"
              role="menuitem"
              className={menuItemClass}
              onClick={() => handleSelectAction({ type: 'reset-quota', user })}
            >
              <RotateCcw className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-secondary" aria-hidden="true" />
              <span>Reset monthly quota</span>
            </button>

            <button
              type="button"
              role="menuitem"
              disabled={!guard.canChangeRole}
              className={menuItemClass}
              onClick={() => handleSelectAction({ type: 'role', user, nextRole })}
            >
              <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-secondary" aria-hidden="true" />
              <span>
                {isPromoting ? 'Promote to Admin' : 'Demote to User'}
                <span className="mt-0.5 block text-[10.5px] font-normal leading-snug text-ink-muted">
                  {roleSubtitle}
                </span>
              </span>
            </button>

            <div role="separator" className="mx-1 my-1.5 h-px bg-border" />

            <div className="px-2.5 pb-1 pt-1 text-[11px] font-medium text-danger">
              Danger zone
            </div>

            <button
              type="button"
              role="menuitem"
              disabled={!guard.canDelete}
              className={dangerMenuItemClass}
              onClick={() => handleSelectAction({ type: 'delete', user })}
            >
              <Trash2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger" aria-hidden="true" />
              <span>
                Delete user permanently
                <span className="mt-0.5 block text-[10.5px] font-normal leading-snug text-ink-muted">
                  {deleteSubtitle}
                </span>
              </span>
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}
