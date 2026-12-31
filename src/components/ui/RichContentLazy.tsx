import { Suspense, lazy } from 'react';

const LazyRichContent = lazy(() =>
  import('./RichContent').then((mod) => ({ default: mod.RichContent })),
);

export function RichContent({
  content,
  className,
}: {
  content: string;
  className?: string;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-2 py-2" aria-busy="true">
          <div className="skeleton-glass h-4 w-3/4 rounded" />
          <div className="skeleton-glass h-4 w-full rounded" />
          <div className="skeleton-glass h-4 w-5/6 rounded" />
        </div>
      }
    >
      <LazyRichContent content={content} className={className} />
    </Suspense>
  );
}
