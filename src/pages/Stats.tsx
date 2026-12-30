import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useBank, useBankList } from '../hooks/useBank'
import { useBankStats } from '../hooks/useProgress'
import { getAllQuestionStats } from '../data/bankRepository'
import { computeStats, percent } from '../data/stats'
import { QUESTION_TYPES, TYPE_LABELS } from '../data/schema'
import { listExams, type ExamRecord, type QuestionStat } from '../data/storage'
import { EmptyState } from '../components/EmptyState'
import { PageSkeleton } from '../components/PageSkeleton'
import { PageHeader, SectionTitle } from '../components/Layout'
import { scoreLabel } from '../data/examBuilder'

function TypeBars({ stats }: { stats: ReturnType<typeof computeStats> }) {
  return (
    <div className="card divide-y divide-zinc-100 dark:divide-zinc-800">
      {QUESTION_TYPES.map((type) => {
        const row = stats.byType[type]
        return (
          <div key={type} className="px-4 py-2.5">
            <div className="flex items-center justify-between text-sm">
              <span>{TYPE_LABELS[type]}</span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                {row.attempts > 0 ? `${percent(row.accuracy)} · 作答 ${row.attempts} 次` : '未练'}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
              <div
                className="h-full rounded-full bg-blue-600 dark:bg-blue-400"
                style={{ width: `${Math.max(2, Math.round(row.accuracy * 100))}%` }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function Stats() {
  const { bankId } = useParams<{ bankId: string }>()
  const { bank, loading } = useBank(bankId)
  const { stats, loading: statsLoading } = useBankStats(bankId)
  const { banks } = useBankList()
  const [globalStats, setGlobalStats] = useState<QuestionStat[]>([])
  const [exams, setExams] = useState<ExamRecord[]>([])

  useEffect(() => {
    if (bankId) return
    void getAllQuestionStats().then(setGlobalStats)
  }, [bankId])

  useEffect(() => {
    if (!bankId) return
    void listExams(bankId).then((rows) => setExams(rows.filter((row) => row.submittedAt)))
  }, [bankId])

  if (bankId) {
    if (loading || statsLoading) return <PageSkeleton />
    if (!bank) return <EmptyState title="题库不存在" />
    const summary = computeStats(stats, bank.chapters)
    const maxDay = Math.max(1, ...summary.last7.map((day) => day.count))

    return (
      <div className="pb-6">
        <PageHeader
          title="学习统计"
          subtitle={`${bank.subject} · 共 ${bank.questions.length} 题`}
          backTo={`/subject/${bank.bankId}`}
        />

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ['累计作答', String(summary.attempts)],
            ['正确率', summary.attempts > 0 ? percent(summary.accuracy) : '—'],
            ['错题', String(summary.wrongActive)],
            ['收藏', String(summary.favorites)]
          ].map(([label, value]) => (
            <div key={label} className="card px-3 py-2.5 text-center">
              <div className="text-xl font-semibold">{value}</div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">{label}</div>
            </div>
          ))}
        </div>

        <SectionTitle title="近 7 天作答" />
        <div className="card p-4">
          <div className="flex h-32 items-end gap-2">
            {summary.last7.map((day) => (
              <div key={day.date} className="flex flex-1 flex-col items-center gap-1">
                <div className="text-[10px] text-zinc-400">{day.count > 0 ? day.count : ''}</div>
                <div
                  className="w-full rounded-t-md bg-blue-500/80 dark:bg-blue-400/80"
                  style={{ height: `${Math.max(4, (day.count / maxDay) * 88)}px` }}
                />
                <div className="text-[10px] text-zinc-500 dark:text-zinc-400">{day.label}</div>
              </div>
            ))}
          </div>
        </div>

        <SectionTitle title="按题型" />
        <TypeBars stats={summary} />

        <SectionTitle title="按章节" />
        <div className="space-y-2">
          {summary.byChapter.map((chapter) => (
            <Link
              key={chapter.no}
              to={`/practice/${bank.bankId}?chapter=${chapter.no}`}
              className="card block p-3"
            >
              <div className="flex items-center justify-between text-sm">
                <span className="truncate">
                  {chapter.no}. {chapter.name}
                </span>
                <span className="ml-2 shrink-0 text-xs text-zinc-500 dark:text-zinc-400">
                  {chapter.attempts > 0
                    ? `${percent(chapter.accuracy)} · ${chapter.attempts} 次`
                    : '未练'}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{ width: `${Math.max(2, Math.round(chapter.accuracy * 100))}%` }}
                />
              </div>
            </Link>
          ))}
        </div>

        <SectionTitle title="模拟考成绩趋势" />
        {exams.length === 0 ? (
          <p className="card p-4 text-sm text-zinc-500 dark:text-zinc-400">
            还没有模拟考记录，去{' '}
            <Link to={`/exam/${bank.bankId}`} className="text-blue-600 dark:text-blue-400">
              模拟考试
            </Link>{' '}
            试试。
          </p>
        ) : (
          <div className="space-y-2">
            {exams.slice(0, 8).map((exam) => (
              <Link
                key={exam.id}
                to={`/exam/${bank.bankId}/result/${exam.id}`}
                className="card flex items-center justify-between p-3 text-sm"
              >
                <span className="text-zinc-500 dark:text-zinc-400">
                  {new Date(exam.submittedAt ?? exam.startedAt).toLocaleDateString('zh-CN')}
                </span>
                <span className="font-semibold text-blue-600 dark:text-blue-400">
                  {scoreLabel(exam.totalScore ?? 0)} / {exam.paper.totalScore}
                </span>
              </Link>
            ))}
          </div>
        )}
        <p className="mt-2 text-xs text-zinc-400 dark:text-zinc-500">
          正确率只统计单选、多选、判断、填空题；简答与业务题按自评计分。
        </p>
      </div>
    )
  }

  const summary = computeStats(globalStats, [])
  return (
    <div className="pb-6">
      <PageHeader title="学习统计" subtitle="全部学科 · 本地数据" backTo="/" />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ['累计作答', String(summary.attempts)],
          ['正确率', summary.attempts > 0 ? percent(summary.accuracy) : '—'],
          ['错题', String(summary.wrongActive)],
          ['收藏', String(summary.favorites)]
        ].map(([label, value]) => (
          <div key={label} className="card px-3 py-2.5 text-center">
            <div className="text-xl font-semibold">{value}</div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">{label}</div>
          </div>
        ))}
      </div>

      <SectionTitle title="按题型" />
      <TypeBars stats={summary} />

      <SectionTitle title="学科" />
      <div className="space-y-2">
        {banks.map((entry) => (
          <Link
            key={entry.bankId}
            to={`/stats/${entry.bankId}`}
            className="card flex items-center justify-between p-3 text-sm"
          >
            <span className="min-w-0 truncate">{entry.subject}</span>
            <span className="ml-2 shrink-0 text-xs text-zinc-500 dark:text-zinc-400">
              {entry.questionCount} 题
            </span>
          </Link>
        ))}
      </div>
    </div>
  )
}
