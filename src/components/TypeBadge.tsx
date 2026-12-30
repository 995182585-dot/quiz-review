import type { QuestionType } from '../data/schema'
import { TYPE_LABELS } from '../data/schema'

const styles: Record<QuestionType, string> = {
  single: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  multiple: 'bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
  blank: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  judge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  short: 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
  case: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300'
}

export function TypeBadge({
  type,
  compact = false
}: {
  type: QuestionType
  compact?: boolean
}) {
  return (
    <span className={`chip ${styles[type]}`}>{compact ? TYPE_LABELS[type].slice(0, 2) : TYPE_LABELS[type]}</span>
  )
}

export function StatusBadge({
  status,
  conflict
}: {
  status: 'ok' | 'need-review' | 'answer-missing' | 'duplicate'
  conflict?: boolean
}) {
  if (conflict) {
    return <span className="chip bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300">答案冲突</span>
  }
  if (status === 'ok') return null
  const map = {
    'need-review': ['待复核', 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300'],
    'answer-missing': ['待补答案', 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'],
    duplicate: ['重复题', 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400']
  } as const
  const [label, cls] = map[status]
  return <span className={`chip ${cls}`}>{label}</span>
}
