import { Link, useParams } from 'react-router-dom'
import { useBank } from '../hooks/useBank'
import { BANK_KEY_NOTES, type KeyLevel } from '../data/keypoints'
import { TYPE_LABELS, type QuestionType } from '../data/schema'
import { EmptyState } from '../components/EmptyState'
import { PageSkeleton } from '../components/PageSkeleton'
import { PageHeader, SectionTitle } from '../components/Layout'
import { ChevronRightIcon } from '../components/Icons'

const levelStyles: Record<KeyLevel, string> = {
  掌握: 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-300',
  理解: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
  了解: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
}

const TYPE_ORDER: QuestionType[] = ['single', 'multiple', 'blank', 'judge', 'short', 'case']

export default function KeyPoints() {
  const { bankId } = useParams<{ bankId: string }>()
  const { bank, loading } = useBank(bankId)

  if (loading) return <PageSkeleton />
  if (!bank) return <EmptyState title="题库不存在" />

  const notes = BANK_KEY_NOTES[bank.bankId]
  const totalQuestions = bank.questions.length
  const sections = bank.examBlueprint.sections
  const totalScore = sections.reduce((sum, section) => sum + section.count * section.scorePer, 0)
  const maxWeight = Math.max(1, ...bank.chapters.map((chapter) => chapter.weight))

  const questionsOf = (chapterNo: number) =>
    bank.questions.filter((question) => question.chapter === chapterNo)

  return (
    <div className="pb-6">
      <PageHeader
        title="复习重点"
        subtitle={`${bank.subject} · 按章节权重分配精力`}
        backTo={`/subject/${bank.bankId}`}
      />

      <section className="card p-4">
        <h2 className="text-sm font-semibold">试卷结构</h2>
        <div className="mt-2 space-y-1.5">
          {sections.map((section) => (
            <div
              key={section.type}
              className="flex items-center justify-between text-sm"
            >
              <span className="text-zinc-600 dark:text-zinc-300">
                {TYPE_LABELS[section.type]}
              </span>
              <span className="text-zinc-500 dark:text-zinc-400">
                {section.count} 题 × {section.scorePer} 分 · {section.count * section.scorePer} 分
              </span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-zinc-100 pt-2 text-sm dark:border-zinc-800">
          <span className="text-zinc-600 dark:text-zinc-300">合计</span>
          <span className="font-medium">
            {totalScore} 分 · {bank.examBlueprint.durationMinutes} 分钟
          </span>
        </div>
        {notes?.focus ? (
          <div className="mt-3 rounded-xl bg-blue-50 px-3 py-2 text-xs leading-5 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
            {notes.focus}
          </div>
        ) : null}
      </section>

      <SectionTitle title="章节权重" />
      <div className="card space-y-3 p-4">
        {bank.chapters.map((chapter) => (
          <div key={chapter.no}>
            <div className="flex items-center justify-between text-sm">
              <span>
                {chapter.no}. {chapter.name}
              </span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">{chapter.weight}%</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-600 to-blue-400"
                style={{ width: `${Math.max(3, (chapter.weight / maxWeight) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <SectionTitle title={notes ? '考点清单' : '章节考点'} />
      <div className="space-y-3">
        {bank.chapters.map((chapter) => {
          const rows = questionsOf(chapter.no)
          const points = notes?.chapters.find((item) => item.no === chapter.no)?.points ?? []
          const typeCounts = new Map<QuestionType, number>()
          const tagCounts = new Map<string, number>()
          for (const question of rows) {
            typeCounts.set(question.type, (typeCounts.get(question.type) ?? 0) + 1)
            for (const tag of question.tags) {
              tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1)
            }
          }
          const tags = [...tagCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)
          const typeSummary = TYPE_ORDER.filter((type) => (typeCounts.get(type) ?? 0) > 0)
            .map((type) => `${TYPE_LABELS[type]} ${typeCounts.get(type)}`)
            .join(' · ')

          return (
            <section key={chapter.no} className="card overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold">
                    {chapter.no}. {chapter.name}
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    权重 {chapter.weight}% · 题库 {rows.length} 题
                    {totalQuestions > 0
                      ? ` · 占比 ${Math.round((rows.length / totalQuestions) * 100)}%`
                      : ''}
                  </p>
                  {typeSummary ? (
                    <p className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500">{typeSummary}</p>
                  ) : null}
                </div>
                <Link
                  to={`/practice/${bank.bankId}?chapter=${chapter.no}`}
                  className="btn-ghost shrink-0 px-2 text-xs"
                >
                  练习
                  <ChevronRightIcon className="h-4 w-4" />
                </Link>
              </div>

              {points.length > 0 ? (
                <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {points.map((point) => (
                    <li key={point.id} className="flex gap-2 px-4 py-3">
                      <span className={`chip mt-0.5 h-fit shrink-0 ${levelStyles[point.level]}`}>
                        {point.level}
                      </span>
                      <div className="min-w-0 text-sm leading-6">
                        <span className="break-words">{point.text}</span>
                        {point.score ? (
                          <span className="ml-1 text-xs text-red-500 dark:text-red-400">
                            （{point.score}）
                          </span>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {tags.length > 0 ? (
                    tags.map(([tag, count]) => (
                      <li
                        key={tag}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                      >
                        <span className="min-w-0 break-words">{tag}</span>
                        <span className="shrink-0 text-xs text-zinc-400 dark:text-zinc-500">
                          {count} 题
                        </span>
                      </li>
                    ))
                  ) : (
                    <li className="px-4 py-3 text-sm text-zinc-400 dark:text-zinc-500">
                      该章节暂无题目
                    </li>
                  )}
                </ul>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
