import { ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { NexCvLogo } from '../../components/brand/NexCvLogo';
import { Card } from '../../components/ui';

export interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="min-h-dvh bg-canvas text-ink flex flex-col">
      <header className="border-b border-border bg-surface/90 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link
            to="/"
            className="inline-flex items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <NexCvLogo size="md" />
          </Link>

          <Link
            to="/dashboard"
            className="text-xs font-medium text-ink-secondary hover:text-ink transition-colors"
          >
            Continue to Studio
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-5 py-12">
        <div className="w-full max-w-md space-y-5">
          <div className="space-y-1.5 text-center">
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{title}</h1>
            <p className="text-sm text-ink-secondary">{subtitle}</p>
          </div>

          <Card padding="lg" className="border-border bg-surface shadow-studio-md">
            {children}
          </Card>

          <div className="text-center text-xs text-ink-secondary">{footer}</div>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-ink-muted">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Protected with httpOnly cookies & rotating refresh sessions</span>
          </div>
        </div>
      </main>
    </div>
  );
}
