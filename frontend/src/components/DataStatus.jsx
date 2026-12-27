import { ServerCrash } from "lucide-react";

import { EmptyState } from "./clinical/EmptyState";

/** Shown in place of a page that needs the clinic data while it loads, or when loading failed. */
export function DataStatus({ t, failed, onRetry }) {
  if (failed) {
    return <EmptyState icon={ServerCrash} title={t.dataLoadFailedTitle} description={t.dataLoadFailedBody} actionLabel={t.tryAgain} onAction={onRetry} />;
  }
  // Placeholder blocks in the shape of a page: a KPI row, then two panels.
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">{t.loadingData}</span>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4" aria-hidden>
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="h-[92px] animate-pulse rounded-xl bg-surface shadow-clinical p-4">
            <div className="h-3 w-24 rounded bg-surface-muted" />
            <div className="mt-3 h-7 w-16 rounded bg-surface-muted" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-2" aria-hidden>
        {[0, 1].map((index) => (
          <div key={index} className="h-64 animate-pulse rounded-xl bg-surface shadow-clinical p-4">
            <div className="h-4 w-40 rounded bg-surface-muted" />
            <div className="mt-2 h-3 w-64 max-w-full rounded bg-surface-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
