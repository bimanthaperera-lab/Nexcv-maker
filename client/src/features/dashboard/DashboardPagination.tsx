import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/cn';

export const DASHBOARD_PAGE_SIZE = 6;

export interface PaginatedResult<T> {
  totalItems: number;
  totalPages: number;
  safePage: number;
  rangeStart: number;
  rangeEnd: number;
  pageItems: T[];
}

export function paginateItems<T>(
  items: readonly T[],
  currentPage: number,
  pageSize = DASHBOARD_PAGE_SIZE,
): PaginatedResult<T> {
  const safePageSize = Math.max(1, Math.floor(pageSize) || DASHBOARD_PAGE_SIZE);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const safePage = Math.min(Math.max(1, Math.floor(currentPage) || 1), totalPages);
  const startIndex = (safePage - 1) * safePageSize;
  const pageItems = items.slice(startIndex, startIndex + safePageSize);
  const rangeStart = totalItems === 0 ? 0 : startIndex + 1;
  const rangeEnd = totalItems === 0 ? 0 : startIndex + pageItems.length;

  return {
    totalItems,
    totalPages,
    safePage,
    rangeStart,
    rangeEnd,
    pageItems,
  };
}

export function formatShowingLabel(
  totalFiltered: number,
  totalAll: number,
  rangeStart: number,
  rangeEnd: number,
  totalPages: number,
): string {
  if (totalFiltered === 0) {
    return `Showing 0 of ${totalAll}`;
  }
  if (totalPages > 1) {
    return `Showing ${rangeStart}–${rangeEnd} of ${totalFiltered}`;
  }
  return `Showing ${totalFiltered} of ${totalAll}`;
}

type PageToken = number | 'ellipsis-left' | 'ellipsis-right';

function buildPageTokens(currentPage: number, totalPages: number): PageToken[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const tokens: PageToken[] = [1];
  const windowStart = Math.max(2, currentPage - 1);
  const windowEnd = Math.min(totalPages - 1, currentPage + 1);

  if (windowStart > 2) {
    tokens.push('ellipsis-left');
  }
  for (let pageNum = windowStart; pageNum <= windowEnd; pageNum += 1) {
    tokens.push(pageNum);
  }
  if (windowEnd < totalPages - 1) {
    tokens.push('ellipsis-right');
  }
  tokens.push(totalPages);

  return tokens;
}

export interface DashboardPaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  rangeStart: number;
  rangeEnd: number;
  onPageChange: (page: number) => void;
}

const NAV_BUTTON_BASE =
  'inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:border-border-strong hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-border disabled:hover:bg-surface';

export function DashboardPagination({
  currentPage,
  totalPages,
  totalItems,
  rangeStart,
  rangeEnd,
  onPageChange,
}: DashboardPaginationProps) {
  if (totalPages <= 1) {
    return null;
  }

  const pageTokens = buildPageTokens(currentPage, totalPages);

  return (
    <nav
      aria-label="Resume pagination"
      className="mt-8 flex flex-col gap-3 rounded-2xl border border-border bg-surface px-4 py-3 shadow-studio-xs sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-xs font-medium tabular-nums text-ink-secondary">
        Page {currentPage} of {totalPages} · Showing {rangeStart}–{rangeEnd} of {totalItems}
      </p>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          className={NAV_BUTTON_BASE}
        >
          <ChevronLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Previous</span>
        </button>

        {pageTokens.map((token) => {
          if (typeof token !== 'number') {
            return (
              <span
                key={token}
                aria-hidden="true"
                className="inline-flex h-9 min-w-[2rem] items-center justify-center px-1 font-mono text-xs text-ink-muted select-none"
              >
                …
              </span>
            );
          }

          const isActive = token === currentPage;

          return (
            <button
              key={token}
              type="button"
              aria-label={`Page ${token}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onPageChange(token)}
              className={cn(
                'inline-flex h-9 min-w-[2.25rem] items-center justify-center rounded-xl border px-2.5 font-mono text-xs font-semibold tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1',
                isActive
                  ? 'border-primary bg-primary text-white shadow-studio-xs'
                  : 'border-border bg-surface text-ink-secondary hover:border-border-strong hover:bg-canvas hover:text-ink',
              )}
            >
              {token}
            </button>
          );
        })}

        <button
          type="button"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          className={NAV_BUTTON_BASE}
        >
          <span>Next</span>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
