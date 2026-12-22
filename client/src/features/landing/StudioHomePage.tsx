import { Database, FileCheck2, Layers, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { StudioHeader } from '../../components/layout/StudioHeader';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Modal,
  Tabs,
  buttonClasses,
  type TabItem,
} from '../../components/ui';
import { useAuth } from '../auth/useAuth';
import { HealthStatusCard } from './HealthStatusCard';

type OverviewTab = 'architecture' | 'tokens';

const DESIGN_TOKENS = [
  { name: 'Canvas', hex: '#F8F9FA', swatch: 'bg-canvas' },
  { name: 'Surface', hex: '#FFFFFF', swatch: 'bg-surface' },
  { name: 'Border', hex: '#E5E7EB', swatch: 'bg-border' },
  { name: 'Ink', hex: '#111827', swatch: 'bg-ink' },
  { name: 'Primary', hex: '#18181B', swatch: 'bg-primary' },
  { name: 'Accent', hex: '#2563EB', swatch: 'bg-accent' },
] as const;

export function StudioHomePage() {
  const { isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState<OverviewTab>('architecture');
  const [isInspectorOpen, setIsInspectorOpen] = useState(false);
  const [workspaceName, setWorkspaceName] = useState('Default studio');

  const handleSavePreference = () => {
    const trimmed = workspaceName.trim();
    if (trimmed.length === 0) {
      toast.error('Enter a workspace label before saving.');
      return;
    }
    setIsInspectorOpen(false);
    toast.success(`Studio label set to "${trimmed}".`);
  };

  const tabItems: ReadonlyArray<TabItem<OverviewTab>> = [
    {
      value: 'architecture',
      label: 'Platform architecture',
      badge: 'MERN',
      content: (
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader>
              <div className="mb-2 flex items-center justify-between">
                <Layers className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
                <Badge variant="neutral" mono>
                  @nexcv/shared
                </Badge>
              </div>
              <CardTitle>Single shared engine</CardTitle>
              <CardDescription>
                One Zod schema package and one HTML/CSS renderer power both the live browser
                preview and backend PDF export.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <div className="mb-2 flex items-center justify-between">
                <Database className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
                <Badge variant="accent" mono>
                  MongoDB
                </Badge>
              </div>
              <CardTitle>Dynamic template registry</CardTitle>
              <CardDescription>
                Zero hardcoded CV layouts live in app code. Templates are stored and versioned
                dynamically in MongoDB.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <div className="mb-2 flex items-center justify-between">
                <FileCheck2 className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
                <Badge variant="neutral" mono>
                  Puppeteer
                </Badge>
              </div>
              <CardTitle>ATS-friendly PDF export</CardTitle>
              <CardDescription>
                Headless Chromium in Express compiles structured resume JSON into crisp,
                selectable A4 PDFs with exact preview parity.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      ),
    },
    {
      value: 'tokens',
      label: 'Studio tokens',
      badge: '6',
      content: (
        <Card>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {DESIGN_TOKENS.map((token) => (
              <div
                key={token.name}
                className="flex flex-col gap-2 rounded-lg border border-border bg-canvas/50 p-3"
              >
                <div
                  className={`h-8 w-full rounded-md border border-border ${token.swatch}`}
                  aria-hidden="true"
                />
                <div className="flex flex-col">
                  <span className="text-xs font-medium text-ink">{token.name}</span>
                  <span className="font-mono text-[11px] text-ink-secondary">{token.hex}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ),
    },
  ];

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <StudioHeader />

      <main className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <section className="grid items-start gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <Badge variant="neutral" mono>
              Clean Minimalist Studio
            </Badge>

            <h1 className="max-w-[18ch] text-3xl font-semibold tracking-[-0.03em] text-ink sm:text-5xl sm:leading-[1.08]">
              Resume authoring, stripped of visual noise.
            </h1>

            <p className="max-w-[58ch] text-base leading-relaxed text-ink-secondary">
              NexCV pairs structured career editing with dynamic MongoDB templates and Puppeteer
              A4 PDF rendering—built on a clean, readable MERN foundation.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to="/builder" className={buttonClasses({ variant: 'primary', size: 'lg' })}>
                Open builder
              </Link>
              {isAuthenticated ? (
                <Link
                  to="/dashboard"
                  className={buttonClasses({ variant: 'secondary', size: 'lg' })}
                >
                  My resumes
                </Link>
              ) : (
                <Link
                  to="/login"
                  className={buttonClasses({ variant: 'secondary', size: 'lg' })}
                >
                  Sign in
                </Link>
              )}
              <Button
                variant="ghost"
                size="lg"
                leftIcon={<SlidersHorizontal className="h-4 w-4" />}
                onClick={() => setIsInspectorOpen(true)}
              >
                Studio settings
              </Button>
            </div>
          </div>

          <HealthStatusCard workspaceName={workspaceName} className="lg:col-span-5" />
        </section>

        <section className="mt-14 border-t border-border pt-10">
          <Tabs
            items={tabItems}
            value={activeTab}
            onChange={setActiveTab}
            variant="underline"
            ariaLabel="Studio overview"
          />
        </section>
      </main>

      <Modal
        open={isInspectorOpen}
        onClose={() => setIsInspectorOpen(false)}
        title="Studio preferences"
        description="Configure your local workspace label."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setIsInspectorOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleSavePreference}>
              Save changes
            </Button>
          </>
        }
      >
        <Input
          label="Workspace label"
          value={workspaceName}
          onChange={(event) => setWorkspaceName(event.target.value)}
          placeholder="e.g. Principal Engineer 2026"
          helperText="Displayed in the studio diagnostics panel."
        />
      </Modal>
    </div>
  );
}
