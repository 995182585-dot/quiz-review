export function PageSkeleton() {
  return (
    <div className="animate-pulse space-y-3 pt-2">
      <div className="h-8 w-2/3 rounded-lg bg-zinc-200 dark:bg-zinc-800" />
      <div className="h-4 w-1/3 rounded bg-zinc-200 dark:bg-zinc-800" />
      <div className="mt-6 h-36 rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
      <div className="h-24 rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
      <div className="h-24 rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
    </div>
  )
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="animate-pulse space-y-2">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="h-20 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
      ))}
    </div>
  )
}
