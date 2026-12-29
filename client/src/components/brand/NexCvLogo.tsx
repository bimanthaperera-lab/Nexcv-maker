import { cn } from '../../lib/cn';

export interface NexCvLogoProps {
  size?: 'sm' | 'md' | 'lg';
  markOnly?: boolean;
  className?: string;
}

const SIZE_STYLES: Record<
  NonNullable<NexCvLogoProps['size']>,
  { icon: string; text: string; gap: string }
> = {
  sm: { icon: 'h-7 w-7', text: 'text-base leading-none', gap: 'gap-2' },
  md: { icon: 'h-8 w-8', text: 'text-lg leading-none', gap: 'gap-2.5' },
  lg: { icon: 'h-10 w-10', text: 'text-xl leading-none', gap: 'gap-3' },
};

export function NexCvLogo({ size = 'sm', markOnly = false, className }: NexCvLogoProps) {
  const styles = SIZE_STYLES[size];

  return (
    <span className={cn('inline-flex items-center', !markOnly && styles.gap, className)}>
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn('shrink-0', styles.icon)}
      >
        <circle cx="50" cy="50" r="48" fill="#0F1429" />
        <path
          d="M27 72V35C27 28.5 34.5 25 39.5 29.5L65 55.5C68.5 59 66 72 60.5 72C57.5 72 55 70.5 52.5 68L39 54V72C39 74.5 37 76 34.5 76H31.5C29 76 27 74.5 27 72Z"
          fill="#FFFFFF"
        />
        <path d="M58 26H68.5C71.5 26 73 28 73 30.5V56.5L58 41.5V26Z" fill="#FFFFFF" />
        <path d="M58 27L73 42V58.5L58 43.5V27Z" fill="#7C2AE8" />
      </svg>
      {!markOnly && (
        <span className={cn('font-display font-bold tracking-tight text-ink', styles.text)}>
          Nex<span className="text-accent">CV</span>
        </span>
      )}
    </span>
  );
}
