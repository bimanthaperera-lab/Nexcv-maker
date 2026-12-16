import {
  forwardRef,
  useId,
  useState,
  type ChangeEvent,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from '../../lib/cn';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helperText?: string;
  error?: string;
  showCount?: boolean;
  containerClassName?: string;
}

function getValueLength(value: TextareaProps['value'] | TextareaProps['defaultValue']): number {
  if (typeof value === 'string') {
    return value.length;
  }
  if (typeof value === 'number') {
    return String(value).length;
  }
  if (Array.isArray(value)) {
    return value.join('').length;
  }
  return 0;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  {
    label,
    helperText,
    error,
    showCount = false,
    id,
    maxLength,
    value,
    defaultValue,
    onChange,
    className,
    containerClassName,
    rows = 4,
    ...props
  },
  ref,
) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;
  const helperId = `${textareaId}-helper`;
  const errorId = `${textareaId}-error`;
  const countId = `${textareaId}-count`;

  const isControlled = value !== undefined;
  const [uncontrolledLength, setUncontrolledLength] = useState<number>(() =>
    getValueLength(defaultValue),
  );

  const currentLength = isControlled ? getValueLength(value) : uncontrolledLength;
  const isOverLimit = maxLength !== undefined && currentLength > maxLength;
  const isNearLimit =
    maxLength !== undefined && maxLength > 0 && currentLength >= Math.ceil(maxLength * 0.9);

  const describedBy =
    [error ? errorId : helperText ? helperId : null, showCount ? countId : null]
      .filter(Boolean)
      .join(' ') || undefined;

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    if (!isControlled) {
      setUncontrolledLength(event.target.value.length);
    }
    onChange?.(event);
  };

  return (
    <div className={cn('flex flex-col gap-1.5', containerClassName)}>
      {label && (
        <label
          htmlFor={textareaId}
          className="text-xs font-medium text-ink tracking-[-0.01em]"
        >
          {label}
        </label>
      )}
      <textarea
        ref={ref}
        id={textareaId}
        rows={rows}
        maxLength={maxLength}
        value={value}
        defaultValue={defaultValue}
        onChange={handleChange}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          'min-h-[88px] w-full rounded-lg border bg-surface px-3 py-2 text-sm leading-relaxed text-ink placeholder:text-ink-muted',
          'transition-colors duration-150 shadow-studio-xs resize-y',
          'focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15',
          'disabled:bg-surface-subtle disabled:text-ink-secondary disabled:cursor-not-allowed',
          error
            ? 'border-danger focus:border-danger focus:ring-danger/15'
            : 'border-border hover:border-border-strong',
          className,
        )}
        {...props}
      />
      {(error || helperText || showCount) && (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            {error ? (
              <p id={errorId} role="alert" className="text-xs text-danger">
                {error}
              </p>
            ) : helperText ? (
              <p id={helperId} className="text-xs text-ink-secondary">
                {helperText}
              </p>
            ) : null}
          </div>
          {showCount && (
            <span
              id={countId}
              className={cn(
                'shrink-0 font-mono text-[11px] tabular-nums tracking-[-0.01em]',
                isOverLimit
                  ? 'text-danger'
                  : isNearLimit
                    ? 'text-warning'
                    : 'text-ink-muted',
              )}
            >
              {maxLength !== undefined ? `${currentLength}/${maxLength}` : currentLength}
            </span>
          )}
        </div>
      )}
    </div>
  );
});
