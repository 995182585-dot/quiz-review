import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useBankList, useBank } from '../hooks/useBank'
import { getAllQuestionStats } from '../data/bankRepository'
import { loadLastPractice } from '../data/storage'
import type { LastPractice } from '../data/storage'
import type { Bank } from '../data/schema'
import { ProgressRing } from '../components/ProgressRing'
import { EmptyState } from '../components/EmptyState'
import { PageSkeleton } from '../components/PageSkeleton'
import {
  BookIcon,
  ChartIcon,
  ChevronRightIcon,
  ClockIcon,
  SearchIcon,
  StarIcon,
  XIcon
} from '../components/Icons'
import { getBank } from '../data/bankRepository'

const colorClasses: Record<string, string> = {
  blue: 'from-blue-600 to-blue-500',
  emerald: 'from-emerald-600 to-emerald-500',
  violet: 'from-violet-600 to-violet-500',
  amber: 'from-amber-500 to-orange-500',
  rose: 'from-rose-600 to-rose-500'
}

export default function Home() {
  const { banks, loading, error } = useBankList()
  const primaryBankId = (banks.find((entry) => !entry.imported) ?? banks[0])?.bankId
  const { bank } = useBank(primaryBankId)
  const [lastPractice, setLastPractice] = useState<LastPractice | null>(null)
  const [attempted, setAttempted] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [pendingReview, setPendingReview] = useState(0)
  const [totalQuestions, setTotalQuestions] = useState(0)

  useEffect(() => {
    setLastPractice(loadLastPractice())
    void getAllQuestionStats().then((stats) => {
      const active = stats.filter((stat) => stat.attempts > 0)
      setAttempted(active.length)
      setCorrect(active.reduce((sum, stat) => sum + (stat.lastCorrect ? 1 : 0), 0))
    })
  }, [])

  useEffect(() => {
    if (banks.length === 0) return
    setTotalQuestions(banks.reduce((sum, entry) => sum + entry.questionCount, 0))
    void Promise.all(banks.map((entry) => getBank(entry.bankId))).then((list) => {
      const loaded = list.filter((item): item is Bank => Boolean(item))
      setPendingReview(
        loaded.reduce(
          (sum, item) => sum + item.questions.filter((question) => question.status === 'need-review').length,
          0
        )
      )
    })
  }, [banks])

  if (loading) return <PageSkeleton />
  if (error) {
    return <EmptyState title="题库加载失败" description={error} />
  }

  const uniqueAttempted = Math.min(attempted, totalQuestions)
  const progress = totalQuestions > 0 ? uniqueAttempted / totalQuestions : 0

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between pt-1">
        <div>
          <h1 className="text-2xl font-bold leading-8">离线题库</h1>
        </div>
        <Link
          to="/manage"
          className="grid h-11 w-11 place-items-center rounded-full bg-white text-zinc-500 shadow-sm dark:bg-zinc-900 dark:text-zinc-300"
          aria-label="题库管理"
        >
          <BookIcon />
        </Link>
      </div>

      {pendingReview > 0 ? (
        <Link
          to={primaryBankId ? `/editor/${primaryBankId}` : '/manage'}
          className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300"
        >
          <span className="chip bg-amber-200/70 text-amber-900 dark:bg-amber-900 dark:text-amber-200">
            待复核
          </span>
          有 {pendingReview} 道题答案需要人工确认，点击处理
          <ChevronRightIcon className="ml-auto h-4 w-4" />
        </Link>
      ) : null}

      <section className="card overflow-hidden">
        <div className="flex items-center gap-4 p-4">
          <ProgressRing value={progress} size={112} sublabel={`${uniqueAttempted}/${totalQuestions}`} />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold">总进度</div>
            <p className="mt-1 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
              已完成 {uniqueAttempted} 题
              {attempted > 0 ? `，最近正确率 ${Math.round((correct / attempted) * 100)}%` : ''}
              。覆盖 {banks.length} 个学科，继续练习会自动保存进度。
            </p>
            {lastPractice ? (
              <Link
                to={`/practice/${lastPractice.bankId}?resume=1`}
                className="btn-primary mt-3 w-full text-sm"
              >
                <ClockIcon className="h-4 w-4" />
                继续上次练习
              </Link>
            ) : primaryBankId ? (
              <Link to={`/practice/${primaryBankId}`} className="btn-primary mt-3 w-full text-sm">
                开始第一次练习
              </Link>
            ) : null}
          </div>
        </div>
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-500 dark:text-zinc-400">我的学科</h2>
          <Link to="/manage" className="text-xs text-blue-600 dark:text-blue-400">
            管理题库
          </Link>
        </div>
        {banks.length === 0 ? (
          <EmptyState
            title="还没有题库"
            description="从题库管理导入 JSON，或新建一个学科。"
            action={
              <Link to="/manage" className="btn-primary">
                去导入题库
              </Link>
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {banks.map((entry) => (
              <Link
                key={entry.bankId}
                to={`/subject/${entry.bankId}`}
                className="card flex items-center gap-3 p-4 active:bg-zinc-50 dark:active:bg-zinc-800/60"
              >
                <div
                  className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white ${
                    colorClasses[entry.color] ?? colorClasses.blue
                  }`}
                >
                  <BookIcon />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <div className="truncate font-semibold">{entry.subject}</div>
                    {entry.imported ? (
                      <span className="chip bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                        已导入
                      </span>
                    ) : null}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    {entry.term} · {entry.questionCount} 题
                  </div>
                </div>
                <ChevronRightIcon className="h-5 w-5 text-zinc-400" />
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-zinc-500 dark:text-zinc-400">快捷入口</h2>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {[
            {
              to: primaryBankId ? `/wrong/${primaryBankId}` : '/manage',
              label: '错题本',
              icon: <XIcon />,
              tone: 'bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-300'
            },
            {
              to: primaryBankId ? `/favorites/${primaryBankId}` : '/manage',
              label: '收藏',
              icon: <StarIcon />,
              tone: 'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300'
            },
            {
              to: primaryBankId ? `/exam/${primaryBankId}` : '/manage',
              label: '模拟考',
              icon: <ClockIcon />,
              tone: 'bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-300'
            },
            {
              to: primaryBankId ? `/keypoints/${primaryBankId}` : '/manage',
              label: '复习重点',
              icon: <BookIcon />,
              tone: 'bg-violet-50 text-violet-600 dark:bg-violet-950/40 dark:text-violet-300'
            },
            {
              to: primaryBankId ? `/search/${primaryBankId}` : '/manage',
              label: '搜索',
              icon: <SearchIcon />,
              tone: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
            },
            {
              to: primaryBankId ? `/stats/${primaryBankId}` : '/stats',
              label: '统计',
              icon: <ChartIcon />,
              tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300'
            }
          ].map((item) => (
            <Link
              key={item.label}
              to={item.to}
              className="card flex min-h-[84px] flex-col items-center justify-center gap-2 p-2 text-xs font-medium"
            >
              <span className={`grid h-9 w-9 place-items-center rounded-lg ${item.tone}`}>
                {item.icon}
              </span>
              {item.label}
            </Link>
          ))}
        </div>
      </section>

      {bank ? (
        <p className="pb-2 text-center text-xs text-zinc-400 dark:text-zinc-500">
          当前主学科：{bank.subject} · {bank.term}
        </p>
      ) : null}
    </div>
  )
}
