import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface TabItem<T extends string = string> {
  value: T;
  label: string;
  badge?: string;
  content: ReactNode;
}

export interface TabsProps<T extends string = string> {
  items: ReadonlyArray<TabItem<T>>;
  value: T;
  onChange: (value: T) => void;
  variant?: 'segmented' | 'underline';
  ariaLabel?: string;
  className?: string;
  panelClassName?: string;
}

export function Tabs<T extends string = string>({
  items,
  value,
  onChange,
  variant = 'segmented',
  ariaLabel = 'Studio sections',
  className,
  panelClassName,
}: TabsProps<T>) {
  const baseId = useId();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const activeItem = items.find((item) => item.value === value) ?? items[0];

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (items.length <= 1) {
      return;
    }

    let nextIndex = index;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % items.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + items.length) % items.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = items.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    const target = items[nextIndex];
    if (target) {
      onChange(target.value);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div className={cn('flex flex-col', className)}>
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={cn(
          variant === 'segmented'
            ? 'inline-flex w-fit items-center gap-1 rounded-lg border border-border bg-canvas p-1'
            : 'flex items-center gap-5 border-b border-border',
        )}
      >
        {items.map((item, index) => {
          const isSelected = activeItem?.value === item.value;
          const tabId = `${baseId}-tab-${item.value}`;
          const panelId = `${baseId}-panel-${item.value}`;

          return (
            <button
              key={item.value}
              ref={(element) => {
                tabRefs.current[index] = element;
              }}
              id={tabId}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={panelId}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => onChange(item.value)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={cn(
                'inline-flex items-center gap-2 text-xs font-medium transition-colors duration-150 cursor-pointer',
                variant === 'segmented' && 'rounded-md px-3 py-1.5',
                variant === 'segmented' &&
                  (isSelected
                    ? 'bg-surface text-ink shadow-studio-xs'
                    : 'text-ink-secondary hover:text-ink'),
                variant === 'underline' && '-mb-px border-b-2 pb-2.5 pt-1',
                variant === 'underline' &&
                  (isSelected
                    ? 'border-ink text-ink'
                    : 'border-transparent text-ink-secondary hover:text-ink'),
              )}
            >
              <span>{item.label}</span>
              {item.badge && (
                <span className="font-mono text-[10px] text-ink-muted">{item.badge}</span>
              )}
            </button>
          );
        })}
      </div>

      {activeItem && (
        <div
          id={`${baseId}-panel-${activeItem.value}`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${activeItem.value}`}
          className={cn('mt-4', panelClassName)}
        >
          {activeItem.content}
        </div>
      )}
    </div>
  );
}
