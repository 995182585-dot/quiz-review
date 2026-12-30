import type { ChapterMeta } from '../data/schema'

export function ChapterBar({
  chapter,
  attempts,
  accuracy
}: {
  chapter: ChapterMeta
  attempts?: number
  accuracy?: number
}) {
  const percent = accuracy === undefined ? 0 : Math.round(accuracy * 100)
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">
            {chapter.no}. {chapter.name}
          </div>
          <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            权重 {chapter.weight}%
            {attempts !== undefined ? ` · 已做 ${attempts} 题` : ''}
          </div>
        </div>
        <span className="shrink-0 text-sm font-semibold text-blue-600 dark:text-blue-400">
          {attempts && attempts > 0 ? `${percent}%` : '未练'}
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        <div
          className="h-full rounded-full bg-blue-600 dark:bg-blue-400"
          style={{ width: `${Math.max(2, percent)}%` }}
        />
      </div>
    </div>
  )
}
