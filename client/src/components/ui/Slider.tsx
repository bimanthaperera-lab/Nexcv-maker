import { forwardRef, useId, type InputHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

export interface SliderProps
  extends Omit<
    InputHTMLAttributes<HTMLInputElement>,
    'type' | 'value' | 'onChange' | 'min' | 'max' | 'step'
  > {
  label?: string;
  valueLabel?: string;
  helperText?: string;
  error?: string;
  min?: number;
  max?: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
  containerClassName?: string;
}

export const Slider = forwardRef<HTMLInputElement, SliderProps>(function Slider(
  {
    label,
    valueLabel,
    helperText,
    error,
    min = 0,
    max = 100,
    step = 1,
    value,
    onChange,
    id,
    disabled,
    className,
    containerClassName,
    ...props
  },
  ref,
) {
  const generatedId = useId();
  const sliderId = id ?? generatedId;
  const helperId = `${sliderId}-helper`;
  const errorId = `${sliderId}-error`;

  const describedBy = error ? errorId : helperText ? helperId : undefined;
  const range = max - min;
  const percentage =
    range > 0 ? Math.min(100, Math.max(0, ((value - min) / range) * 100)) : 0;
  const displayValue = valueLabel ?? String(value);

  return (
    <div className={cn('flex flex-col gap-1.5', containerClassName)}>
      {(label || valueLabel !== undefined) && (
        <div className="flex items-center justify-between gap-2">
          {label ? (
            <label
              htmlFor={sliderId}
              className="text-xs font-medium text-ink tracking-[-0.01em]"
            >
              {label}
            </label>
          ) : (
            <span />
          )}
          <span className="font-mono text-xs tabular-nums text-ink-secondary">
            {displayValue}
          </span>
        </div>
      )}

      <div className="relative flex h-5 items-center">
        <div
          aria-hidden="true"
          className={cn(
            'pointer-events-none h-1.5 w-full overflow-hidden rounded-full border bg-surface-subtle',
            error ? 'border-danger/40' : 'border-border',
            disabled && 'opacity-60',
          )}
        >
          <div
            className={cn(
              'h-full rounded-full transition-[width] duration-75',
              error ? 'bg-danger' : 'bg-primary',
            )}
            style={{ width: `${percentage}%` }}
          />
        </div>
        <input
          ref={ref}
          id={sliderId}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          aria-valuetext={valueLabel}
          onChange={(event) => onChange(Number(event.target.value))}
          className={cn(
            'absolute inset-0 h-full w-full cursor-pointer appearance-none bg-transparent',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent focus-visible:rounded-full',
            'disabled:cursor-not-allowed disabled:opacity-50',
            '[&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:bg-transparent',
            '[&::-webkit-slider-thumb]:-mt-[5px] [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-primary [&::-webkit-slider-thumb]:bg-surface [&::-webkit-slider-thumb]:shadow-studio-sm [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:duration-150 [&::-webkit-slider-thumb]:hover:scale-105',
            '[&::-moz-range-track]:h-1.5 [&::-moz-range-track]:bg-transparent',
            '[&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border [&::-moz-range-thumb]:border-primary [&::-moz-range-thumb]:bg-surface [&::-moz-range-thumb]:shadow-studio-sm [&::-moz-range-thumb]:transition-transform [&::-moz-range-thumb]:duration-150 [&::-moz-range-thumb]:hover:scale-105',
            error &&
              '[&::-webkit-slider-thumb]:border-danger [&::-moz-range-thumb]:border-danger',
            className,
          )}
          {...props}
        />
      </div>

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
  );
});
