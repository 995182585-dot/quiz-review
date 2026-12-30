import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import type { Question } from '../data/schema'
import { StatusBadge, TypeBadge } from './TypeBadge'
import { ChevronRightIcon, StarIcon } from './Icons'

export function QuestionRow({
  question,
  to,
  favorite,
  right
}: {
  question: Question
  to?: string
  favorite?: boolean
  right?: ReactNode
}) {
  const body = (
    <div className="flex min-h-[72px] items-start gap-3 p-3">
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-1.5">
          <TypeBadge type={question.type} compact />
          <span className="text-[11px] text-zinc-400 dark:text-zinc-500">第 {question.chapter} 章</span>
          <StatusBadge status={question.status} conflict={question.conflict} />
          {favorite ? <StarIcon className="h-3.5 w-3.5 text-amber-500" fill="currentColor" /> : null}
          {question.images.length > 0 ? (
            <span className="text-[11px] text-zinc-400">含 {question.images.length} 图</span>
          ) : null}
        </div>
        <p className="line-clamp-2 break-words text-sm leading-6">{question.stem}</p>
        {question.answers.length > 0 && question.status !== 'answer-missing' ? (
          <p className="mt-1 truncate text-xs text-emerald-600 dark:text-emerald-400">
            答案：{question.answers.join('、')}
          </p>
        ) : null}
      </div>
      {right ?? (to ? <ChevronRightIcon className="mt-1 h-5 w-5 shrink-0 text-zinc-300" /> : null)}
    </div>
  )

  if (to) {
    return (
      <Link to={to} className="card block active:bg-zinc-50 dark:active:bg-zinc-800/60">
        {body}
      </Link>
    )
  }
  return <div className="card block">{body}</div>
}
