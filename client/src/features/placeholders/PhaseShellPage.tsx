import { ArrowLeft, Layers } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StudioHeader } from '../../components/layout/StudioHeader';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  buttonClasses,
} from '../../components/ui';

export interface PhaseShellPageProps {
  phase: 'Phase 1' | 'Phase 2';
  routePath: string;
  title: string;
  summary: string;
  deliverables: ReadonlyArray<string>;
}

export function PhaseShellPage({
  phase,
  routePath,
  title,
  summary,
  deliverables,
}: PhaseShellPageProps) {
  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <StudioHeader />
      <main className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-20">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Link to="/" className={buttonClasses({ variant: 'ghost', size: 'sm' })}>
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to studio</span>
          </Link>
          <div className="flex items-center gap-2">
            <Badge variant="accent" mono>
              {phase}
            </Badge>
            <Badge variant="neutral" mono>
              {routePath}
            </Badge>
          </div>
        </div>

        <Card padding="lg">
          <CardHeader>
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-canvas text-ink">
              <Layers className="h-4 w-4" aria-hidden="true" />
            </div>
            <CardTitle className="text-lg font-semibold tracking-[-0.02em]">{title}</CardTitle>
            <CardDescription className="max-w-[60ch]">{summary}</CardDescription>
          </CardHeader>

          <CardContent className="mt-6 border-t border-border pt-5">
            <h2 className="mb-3 text-xs font-medium text-ink-secondary">Scheduled milestones</h2>
            <ul className="space-y-2.5">
              {deliverables.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-sm leading-relaxed text-ink"
                >
                  <span
                    aria-hidden="true"
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-border-strong"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
