import { Link, useParams } from 'react-router-dom'
import { useBank } from '../hooks/useBank'
import { useBankStats } from '../hooks/useProgress'
import { TYPE_LABELS, questionCountByType } from '../data/schema'
import type { QuestionType } from '../data/schema'
import { ProgressRing } from '../components/ProgressRing'
import { TypeBadge } from '../components/TypeBadge'
import { ChapterBar } from '../components/ChapterBar'
import { EmptyState } from '../components/EmptyState'
import { PageSkeleton } from '../components/PageSkeleton'
import { PageHeader, SectionTitle } from '../components/Layout'
import {
  BookIcon,
  ChartIcon,
  ChevronRightIcon,
  ClockIcon,
  EditIcon,
  SearchIcon,
  ShuffleIcon,
  StarIcon,
  XIcon
} from '../components/Icons'

export default function SubjectDetail() {
  const { bankId } = useParams<{ bankId: string }>()
  const { bank, loading } = useBank(bankId)
  const { stats } = useBankStats(bankId)

  if (loading) return <PageSkeleton />
  if (!bank) return <EmptyState title="题库不存在" />

  const counts = questionCountByType(bank.questions)
  const attempted = stats.filter((stat) => stat.attempts > 0)
  const attempts = stats.reduce((sum, stat) => sum + stat.attempts, 0)
  const correct = stats.reduce((sum, stat) => sum + stat.correct, 0)
  const progress = bank.questions.length > 0 ? attempted.length / bank.questions.length : 0

  const typeStats = (type: QuestionType) => {
    const rows = stats.filter((stat) => stat.type === type)
    const done = rows.filter((stat) => stat.attempts > 0).length
    const totalAttempts = rows.reduce((sum, stat) => sum + stat.attempts, 0)
    const totalCorrect = rows.reduce((sum, stat) => sum + stat.correct, 0)
    return {
      done,
      accuracy: totalAttempts > 0 ? totalCorrect / totalAttempts : 0
    }
  }

  return (
    <div>
      <PageHeader
        title={bank.subject}
        subtitle={`${bank.term} · ${bank.questions.length} 题 · ${bank.chapters.length} 章`}
        backTo="/"
        actions={
          <Link
            to={`/editor/${bank.bankId}`}
            aria-label="题库编辑"
            className="btn-ghost h-11 w-11 rounded-full px-0"
          >
            <EditIcon />
          </Link>
        }
      />

      <section className="card flex items-center gap-4 p-4">
        <ProgressRing value={progress} size={104} sublabel={`${attempted.length}/${bank.questions.length}`} />
        <div className="grid flex-1 grid-cols-2 gap-2 text-center">
          <div className="rounded-xl bg-zinc-50 py-2 dark:bg-zinc-800/60">
            <div className="text-lg font-semibold">{attempts}</div>
            <div className="text-xs text-zinc-500">累计作答</div>
          </div>
          <div className="rounded-xl bg-zinc-50 py-2 dark:bg-zinc-800/60">
            <div className="text-lg font-semibold">
              {attempts > 0 ? `${Math.round((correct / attempts) * 100)}%` : '—'}
            </div>
            <div className="text-xs text-zinc-500">总正确率</div>
          </div>
        </div>
      </section>

      <SectionTitle title="按题型练习" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {(Object.keys(counts) as QuestionType[]).map((type) => {
          const info = typeStats(type)
          return (
            <Link
              key={type}
              to={`/practice/${bank.bankId}?type=${type}`}
              className="card flex min-h-[104px] flex-col justify-between p-3"
            >
              <div className="flex items-start justify-between">
                <TypeBadge type={type} />
                {info.done > 0 ? (
                  <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                    {Math.round(info.accuracy * 100)}%
                  </span>
                ) : null}
              </div>
              <div>
                <div className="text-lg font-semibold leading-6">{counts[type]}</div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">
                  已做 {info.done} · {TYPE_LABELS[type]}
                </div>
              </div>
            </Link>
          )
        })}
      </div>

      <SectionTitle
        title="章节练习"
        extra={
          <Link to={`/practice/${bank.bankId}`} className="text-xs text-blue-600 dark:text-blue-400">
            全部题目
          </Link>
        }
      />
      <div className="grid gap-2 sm:grid-cols-2">
        {bank.chapters.map((chapter) => {
          const rows = stats.filter((stat) => stat.chapter === chapter.no)
          const chapterAttempts = rows.reduce((sum, stat) => sum + stat.attempts, 0)
          const chapterCorrect = rows.reduce((sum, stat) => sum + stat.correct, 0)
          return (
            <Link key={chapter.no} to={`/practice/${bank.bankId}?chapter=${chapter.no}`}>
              <ChapterBar
                chapter={chapter}
                attempts={chapterAttempts}
                accuracy={chapterAttempts > 0 ? chapterCorrect / chapterAttempts : 0}
              />
            </Link>
          )
        })}
      </div>

      <SectionTitle title="更多" />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {[
          {
            to: `/recite/${bank.bankId}`,
            label: '背诵卡片',
            desc: '闪卡 · 挖空 · 遮罩',
            icon: <BookIcon />
          },
          {
            to: `/keypoints/${bank.bankId}`,
            label: '复习重点',
            desc: '章节权重与考点',
            icon: <ChevronRightIcon />
          },
          {
            to: `/practice/${bank.bankId}?mode=random`,
            label: '随机练习',
            desc: '打乱顺序 · 每次都不同',
            icon: <ShuffleIcon />
          },
          {
            to: `/practice/${bank.bankId}?mode=wrong`,
            label: '错题本',
            desc: '连对自动移出',
            icon: <XIcon />
          },
          {
            to: `/favorites/${bank.bankId}`,
            label: '收藏夹',
            desc: '一键开练',
            icon: <StarIcon />
          },
          {
            to: `/exam/${bank.bankId}`,
            label: '模拟考试',
            desc: '90 分钟 · 100 分',
            icon: <ClockIcon />
          },
          {
            to: `/search/${bank.bankId}`,
            label: '搜索题目',
            desc: '题干 / 选项 / 答案',
            icon: <SearchIcon />
          },
          {
            to: `/stats/${bank.bankId}`,
            label: '学习统计',
            desc: '题型与章节分析',
            icon: <ChartIcon />
          }
        ].map((item) => (
          <Link key={item.label} to={item.to} className="card flex items-center gap-3 p-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-300">
              {item.icon}
            </span>
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">{item.label}</div>
              <div className="truncate text-xs text-zinc-500 dark:text-zinc-400">{item.desc}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
