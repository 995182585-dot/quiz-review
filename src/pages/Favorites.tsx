import { Link, useParams } from 'react-router-dom'
import { useBank } from '../hooks/useBank'
import { useBankStats } from '../hooks/useProgress'
import { toggleFavorite } from '../data/storage'
import type { Question } from '../data/schema'
import { EmptyState } from '../components/EmptyState'
import { PageSkeleton } from '../components/PageSkeleton'
import { PageHeader } from '../components/Layout'
import { QuestionRow } from '../components/QuestionRow'
import { StarIcon } from '../components/Icons'

export default function Favorites() {
  const { bankId } = useParams<{ bankId: string }>()
  const { bank, loading } = useBank(bankId)
  const { stats, loading: statsLoading, reload } = useBankStats(bankId)

  if (loading || statsLoading) return <PageSkeleton />
  if (!bank) return <EmptyState title="题库不存在" />

  const byId = new Map(bank.questions.map((question) => [question.id, question]))
  const rows = stats
    .filter((stat) => stat.favorite)
    .sort((a, b) => b.lastAt - a.lastAt)
    .map((stat) => byId.get(stat.questionId))
    .filter((question): question is Question => Boolean(question))

  return (
    <div>
      <PageHeader
        title="收藏夹"
        subtitle={`${bank.subject} · ${rows.length} 道题`}
        backTo={`/subject/${bank.bankId}`}
        actions={
          rows.length > 0 ? (
            <Link to={`/practice/${bank.bankId}?mode=favorite`} className="btn-primary text-sm">
              开始练习
            </Link>
          ) : undefined
        }
      />

      {rows.length === 0 ? (
        <EmptyState
          title="还没有收藏题目"
          description="答题时点击右上角星标，即可把题目加入收藏夹。"
          action={
            <Link to={`/practice/${bank.bankId}`} className="btn-primary">
              去练习
            </Link>
          }
        />
      ) : (
        <div className="space-y-2">
          {rows.map((question) => (
            <QuestionRow
              key={question.id}
              question={question}
              to={`/practice/${bank.bankId}?mode=favorite`}
              favorite
              right={
                <button
                  type="button"
                  aria-label="取消收藏"
                  onClick={(event) => {
                    event.preventDefault()
                    event.stopPropagation()
                    if (bankId) void toggleFavorite(bankId, question).then(reload)
                  }}
                  className="btn-ghost h-11 w-11 shrink-0 rounded-full px-0 text-amber-500"
                >
                  <StarIcon className="h-5 w-5" fill="currentColor" />
                </button>
              }
            />
          ))}
        </div>
      )}
    </div>
  )
}
