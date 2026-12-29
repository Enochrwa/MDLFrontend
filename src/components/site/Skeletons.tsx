/** Loading placeholders for learner pages (Sprint 18, U6). Shapes are decoration; the text is for screen readers. */
export function Bone({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`block animate-pulse rounded-md bg-muted ${className}`} />;
}

export function CardGridSkeleton({ label, count = 3 }: { label: string; count?: number }) {
  return (
    <div role="status" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      <span className="sr-only">{label}</span>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} aria-hidden className="rounded-xl border border-border bg-card p-6">
          <Bone className="h-3 w-24" />
          <Bone className="mt-3 h-6 w-3/4" />
          <Bone className="mt-4 h-4 w-full" />
          <Bone className="mt-2 h-4 w-5/6" />
          <Bone className="mt-6 h-4 w-1/2" />
          <Bone className="mt-6 h-10 w-full" />
        </div>
      ))}
    </div>
  );
}

export function RowsSkeleton({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <Bone key={i} className="h-10 w-full" />
      ))}
    </div>
  );
}

/** The same two columns as the lesson page, so nothing jumps when the lesson arrives. */
export function LessonSkeleton() {
  return (
    <div role="status" className="container-mdl py-8">
      <h1 className="sr-only">Loading lesson…</h1>
      <Bone className="h-4 w-48" />
      <div className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div aria-hidden className="min-w-0">
          <Bone className="h-9 w-3/4" />
          <Bone className="mt-3 h-4 w-full" />
          <Bone className="mt-6 aspect-video w-full rounded-2xl" />
          <Bone className="mt-8 h-4 w-full" />
          <Bone className="mt-3 h-4 w-11/12" />
          <Bone className="mt-3 h-4 w-4/5" />
        </div>
        <Bone className="h-96 w-full rounded-xl" />
      </div>
    </div>
  );
}
