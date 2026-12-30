import { Link, useParams } from 'react-router-dom'
import { useBank } from '../hooks/useBank'
import { useBankStats } from '../hooks/useProgress'
import { useSettings } from '../hooks/useSettings'
import { removeFromWrongBook, type QuestionStat } from '../data/storage'
import type { Question } from '../data/schema'
import { EmptyState } from '../components/EmptyState'
import { PageSkeleton } from '../components/PageSkeleton'
import { PageHeader } from '../components/Layout'
import { QuestionRow } from '../components/QuestionRow'
import { XIcon } from '../components/Icons'

export default function WrongBook() {
  const { bankId } = useParams<{ bankId: string }>()
  const { bank, loading } = useBank(bankId)
  const { stats, loading: statsLoading, reload } = useBankStats(bankId)
  const threshold = useSettings((state) => state.settings.wrongThreshold)

  if (loading || statsLoading) return <PageSkeleton />
  if (!bank) return <EmptyState title="题库不存在" />

  const byId = new Map(bank.questions.map((question) => [question.id, question]))
  const wrongStats: QuestionStat[] = stats
    .filter((stat) => stat.wrongActive)
    .sort((a, b) => b.lastAt - a.lastAt)
  const rows = wrongStats
    .map((stat) => ({ stat, question: byId.get(stat.questionId) }))
    .filter((row): row is { stat: QuestionStat; question: Question } => Boolean(row.question))

  return (
    <div>
      <PageHeader
        title="错题本"
        subtitle={`${bank.subject} · ${rows.length} 道待巩固`}
        backTo={`/subject/${bank.bankId}`}
        actions={
          rows.length > 0 ? (
            <Link to={`/practice/${bank.bankId}?mode=wrong`} className="btn-primary text-sm">
              开始重练
            </Link>
          ) : undefined
        }
      />

      <div className="mb-3 rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-xs leading-5 text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
        答错的题目会自动进入错题本；连续答对 {threshold} 次后自动移出。也可以手动移出。
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="错题本是空的"
          description="练习中答错的题目会自动收集到这里。"
          action={
            <Link to={`/practice/${bank.bankId}`} className="btn-primary">
              去练习
            </Link>
          }
        />
      ) : (
        <div className="space-y-2">
          {rows.map(({ stat, question }) => (
            <QuestionRow
              key={question.id}
              question={question}
              to={`/practice/${bank.bankId}?mode=wrong`}
              right={
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.preventDefault()
                      event.stopPropagation()
                      if (bankId) void removeFromWrongBook(bankId, question.id).then(reload)
                    }}
                    className="btn-ghost h-11 w-11 rounded-full px-0 text-zinc-400"
                    aria-label="移出错题本"
                  >
                    <XIcon className="h-4 w-4" />
                  </button>
                  <span className="pr-2 text-[11px] text-zinc-400">
                    错 {stat.wrong} 次
                  </span>
                </div>
              }
            />
          ))}
        </div>
      )}

      {rows.length > 0 ? (
        <div className="mt-4 flex items-center justify-between rounded-xl bg-zinc-100 px-3 py-2 text-xs text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400">
          <span>错题按最近作答时间排序</span>
          <Link to={`/stats/${bank.bankId}`} className="text-blue-600 dark:text-blue-400">
            查看统计
          </Link>
        </div>
      ) : null}
    </div>
  )
}
