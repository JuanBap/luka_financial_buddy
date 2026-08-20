function Skeleton({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-lg bg-[var(--muted)] ${className}`} />;
}

/** Lightweight route transition fallback while server data is loading. */
export default function Loading() {
  return (
    <div className="space-y-6" aria-label="Cargando contenido" role="status">
      <div className="space-y-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-28 w-full" />)}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
      <span className="sr-only">Cargando…</span>
    </div>
  );
}
