import type { TemplateMetadata } from '@nexcv/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { StudioHeader } from '../../components/layout/StudioHeader';
import { useAuth } from '../auth/useAuth';
import { listTemplatesApi, TEMPLATES_LIST_QUERY_KEY } from '../builder/api/templateApi';
import { FaqSection } from './FaqSection';
import { HeroSection } from './HeroSection';
import { TemplateShowcaseSection } from './TemplateShowcaseSection';
import {
  BottomCtaSection,
  StudioFooter,
  WorkflowCapabilitiesSection,
} from './WorkflowCapabilitiesSection';

const LANDING_ANCHOR_IDS = new Set(['templates', 'how-it-works', 'faq']);

export function StudioHomePage() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  const templatesQuery = useQuery<TemplateMetadata[]>({
    queryKey: TEMPLATES_LIST_QUERY_KEY,
    queryFn: () => listTemplatesApi(),
    staleTime: 60_000,
    retry: 1,
  });

  const templates = useMemo(() => templatesQuery.data ?? [], [templatesQuery.data]);

  useEffect(() => {
    const targetId = location.hash.startsWith('#') ? location.hash.slice(1) : '';
    if (!LANDING_ANCHOR_IDS.has(targetId)) return;

    const target = document.getElementById(targetId);
    if (!target || typeof target.scrollIntoView !== 'function') return;

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  }, [location.hash]);

  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-ink">
      <StudioHeader />

      <main className="flex-1">
        <HeroSection isAuthenticated={isAuthenticated} />

        <TemplateShowcaseSection
          templates={templates}
          isLoading={templatesQuery.isPending}
          isError={templatesQuery.isError}
          isFetching={templatesQuery.isFetching}
          onRetry={() => {
            void templatesQuery.refetch();
          }}
        />

        <WorkflowCapabilitiesSection isAuthenticated={isAuthenticated} />

        <FaqSection />

        <BottomCtaSection isAuthenticated={isAuthenticated} />
      </main>

      <StudioFooter isAuthenticated={isAuthenticated} />
    </div>
  );
}
