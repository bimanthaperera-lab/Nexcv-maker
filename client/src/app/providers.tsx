import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { useState, type ReactNode } from 'react';
import { Toaster } from 'react-hot-toast';

export interface AppProvidersProps {
  children: ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
            refetchOnWindowFocus: true,
          },
          mutations: {
            retry: 0,
          },
        },
      }),
  );

  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        {children}
        <Toaster
          position="bottom-right"
          toastOptions={{
            duration: 3_500,
            style: {
              background: '#FFFFFF',
              color: '#0F1429',
              border: '1px solid #E3E7F0',
              borderRadius: '10px',
              fontSize: '13px',
              boxShadow:
                '0 12px 28px -6px rgba(15, 20, 41, 0.10), 0 3px 8px -2px rgba(15, 20, 41, 0.05)',
            },
          }}
        />
      </QueryClientProvider>
    </MotionConfig>
  );
}
