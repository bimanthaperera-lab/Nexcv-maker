import { ArrowUpRight, Copy, Pencil, Trash2 } from 'lucide-react';
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import type { StudioCvDraft } from '../builder/store/types';

export const DRAFT_CONTEXT_MENU_EVENT = 'nexcv:draft-context-menu-open';

const VIEWPORT_GUTTER = 8;
const FALLBACK_WIDTH = 184;
const FALLBACK_HEIGHT = 176;

export interface CvDraftContextMenuProps {
  draft: StudioCvDraft;
  x: number;
  y: number;
  align?: 'left' | 'right';
  triggerRef?: RefObject<HTMLElement | null>;
  onOpen: () => void;
  onRename: (draft: StudioCvDraft) => void;
  onDuplicate: (id: string) => void;
  onDelete: (draft: StudioCvDraft) => void;
  onClose: (restoreFocus: boolean) => void;
}

const ITEM_CLASS =
  'flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-surface-subtle focus-visible:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-accent focus-visible:-outline-offset-2';

const DANGER_CLASS =
  'flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-danger transition-colors hover:bg-danger-soft hover:text-red-700 focus-visible:bg-danger-soft focus-visible:text-red-700 focus-visible:outline-2 focus-visible:outline-accent focus-visible:-outline-offset-2';

function clampPosition(x: number, y: number, w: number, h: number, align: 'left' | 'right') {
  const vw = typeof window === 'undefined' ? 1024 : window.innerWidth;
  const vh = typeof window === 'undefined' ? 768 : window.innerHeight;
  const desiredLeft = align === 'right' ? x - w : x;
  const maxLeft = Math.max(VIEWPORT_GUTTER, vw - w - VIEWPORT_GUTTER);
  const maxTop = Math.max(VIEWPORT_GUTTER, vh - h - VIEWPORT_GUTTER);
  return {
    left: Math.min(Math.max(desiredLeft, VIEWPORT_GUTTER), maxLeft),
    top: Math.min(Math.max(y, VIEWPORT_GUTTER), maxTop),
  };
}

export function CvDraftContextMenu({
  draft,
  x,
  y,
  align = 'left',
  triggerRef,
  onOpen,
  onRename,
  onDuplicate,
  onDelete,
  onClose,
}: CvDraftContextMenuProps) {
  const instanceId = useId();
  const menuRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [pos, setPos] = useState(() => clampPosition(x, y, FALLBACK_WIDTH, FALLBACK_HEIGHT, align));

  useLayoutEffect(() => {
    const rect = menuRef.current?.getBoundingClientRect();
    const width = rect && rect.width > 0 ? rect.width : FALLBACK_WIDTH;
    const height = rect && rect.height > 0 ? rect.height : FALLBACK_HEIGHT;
    setPos(clampPosition(x, y, width, height, align));
  }, [x, y, align]);

  useEffect(() => {
    itemRefs.current[0]?.focus();
  }, [x, y]);

  useEffect(() => {
    const handleOtherOpen = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== instanceId) {
        onCloseRef.current(false);
      }
    };
    window.dispatchEvent(new CustomEvent<string>(DRAFT_CONTEXT_MENU_EVENT, { detail: instanceId }));
    window.addEventListener(DRAFT_CONTEXT_MENU_EVENT, handleOtherOpen);
    return () => window.removeEventListener(DRAFT_CONTEXT_MENU_EVENT, handleOtherOpen);
  }, [instanceId]);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (menuRef.current?.contains(target) || triggerRef?.current?.contains(target)) return;
      onCloseRef.current(false);
    };
    const dismiss = () => onCloseRef.current(false);

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('scroll', dismiss, true);
    window.addEventListener('resize', dismiss);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('resize', dismiss);
    };
  }, [triggerRef]);

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const items = itemRefs.current.filter((el): el is HTMLButtonElement => el !== null);
    if (items.length === 0) return;
    const idx = items.findIndex((el) => el === document.activeElement);

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose(true);
    } else if (event.key === 'Tab') {
      event.preventDefault();
      onClose(true);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      items[idx < 0 ? 0 : (idx + 1) % items.length]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      items[idx <= 0 ? items.length - 1 : idx - 1]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      items[items.length - 1]?.focus();
    }
  };

  if (typeof document === 'undefined') return null;

  const setItemRef = (index: number) => (el: HTMLButtonElement | null) => {
    itemRefs.current[index] = el;
  };
  const runAction = (action: () => void) => () => {
    onClose(false);
    action();
  };

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      aria-label={`Actions for ${draft.title}`}
      onKeyDown={handleKeyDown}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
      style={{ left: `${pos.left}px`, top: `${pos.top}px` }}
      className="fixed z-50 min-w-[176px] rounded-xl border border-border bg-surface p-1.5 shadow-[0_14px_34px_-8px_rgba(15,20,41,0.18)]"
    >
      <button ref={setItemRef(0)} type="button" role="menuitem" className={ITEM_CLASS} onClick={runAction(onOpen)}>
        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-ink-secondary" aria-hidden="true" />
        <span>Open</span>
      </button>
      <button ref={setItemRef(1)} type="button" role="menuitem" className={ITEM_CLASS} onClick={runAction(() => onRename(draft))}>
        <Pencil className="h-3.5 w-3.5 shrink-0 text-ink-secondary" aria-hidden="true" />
        <span>Rename</span>
      </button>
      <button
        ref={setItemRef(2)}
        type="button"
        role="menuitem"
        className={ITEM_CLASS}
        onClick={() => {
          onClose(true);
          onDuplicate(draft.id);
        }}
      >
        <Copy className="h-3.5 w-3.5 shrink-0 text-ink-secondary" aria-hidden="true" />
        <span>Duplicate</span>
      </button>
      <div role="separator" className="my-1 h-px bg-border" />
      <button ref={setItemRef(3)} type="button" role="menuitem" className={DANGER_CLASS} onClick={runAction(() => onDelete(draft))}>
        <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Delete</span>
      </button>
    </div>,
    document.body,
  );
}
