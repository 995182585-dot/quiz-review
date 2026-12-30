import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useBank } from '../hooks/useBank'
import { useSettings } from '../hooks/useSettings'
import { buildExam, gradeExam, type BuiltExam } from '../data/examBuilder'
import type { AnswerPayload } from '../data/judge'
import { answerPayloadIsEmpty } from '../data/judge'
import { TYPE_LABELS } from '../data/schema'
import {
  listExams,
  saveExam,
  type ExamRecord
} from '../data/storage'
import { QuestionCard } from '../components/QuestionCard'
import { AnswerSheet } from '../components/AnswerSheet'
import { EmptyState } from '../components/EmptyState'
import { PageSkeleton } from '../components/PageSkeleton'
import { PageHeader, SectionTitle } from '../components/Layout'
import { ClockIcon } from '../components/Icons'
import { scoreLabel } from '../data/examBuilder'

function formatTime(seconds: number): string {
  const safe = Math.max(0, seconds)
  const minutes = Math.floor(safe / 60)
  const rest = safe % 60
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`
}

export default function Exam() {
  const { bankId } = useParams<{ bankId: string }>()
  const navigate = useNavigate()
  const { bank, loading } = useBank(bankId)
  const settings = useSettings((state) => state.settings)

  const [paper, setPaper] = useState<BuiltExam | null>(null)
  const [answers, setAnswers] = useState<Record<string, AnswerPayload>>({})
  const [index, setIndex] = useState(0)
  const [remaining, setRemaining] = useState(0)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [history, setHistory] = useState<ExamRecord[]>([])
  const [submitting, setSubmitting] = useState(false)
  const startedAtRef = useRef(0)
  const submitRef = useRef<(auto: boolean) => void>(() => {})

  useEffect(() => {
    if (bankId) void listExams(bankId).then((rows) => setHistory(rows.filter((row) => row.submittedAt)))
  }, [bankId])

  const submit = useCallback(
    async (auto: boolean) => {
      if (!paper || submitting) return
      const flat = paper.sections.flatMap((section) => section.questions)
      const unanswered = flat.filter((question) => answerPayloadIsEmpty(answers[question.id]))
      if (!auto && unanswered.length > 0) {
        const ok = window.confirm(`还有 ${unanswered.length} 题未作答，确定交卷吗？`)
        if (!ok) return
      }
      setSubmitting(true)
      const grade = gradeExam(paper, answers, {}, settings.partialMultiple)
      const record: ExamRecord = {
        bankId: paper.bankId,
        paper: {
          sections: paper.sections.map((section) => ({
            type: section.type,
            scorePer: section.scorePer,
            questionIds: section.questions.map((question) => question.id)
          })),
          totalScore: paper.totalScore,
          durationMinutes: paper.durationMinutes
        },
        answers,
        selfEval: {},
        startedAt: startedAtRef.current || Date.now(),
        submittedAt: Date.now(),
        autoScore: grade.autoScore,
        subjectiveScore: 0,
        totalScore: grade.autoScore,
        durationSec: Math.max(
          0,
          Math.round((Date.now() - (startedAtRef.current || Date.now())) / 1000)
        )
      }
      const id = await saveExam(record)
      navigate(`/exam/${paper.bankId}/result/${id}`, { replace: true })
    },
    [paper, submitting, answers, settings.partialMultiple, navigate]
  )

  submitRef.current = (auto) => void submit(auto)

  useEffect(() => {
    if (!paper) return
    const timer = window.setInterval(() => {
      setRemaining((value) => {
        if (value <= 1) {
          window.clearInterval(timer)
          submitRef.current(true)
          return 0
        }
        return value - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [paper])

  if (loading) return <PageSkeleton />
  if (!bank) return <EmptyState title="题库不存在" />

  function start() {
    if (!bank) return
    const built = buildExam(bank)
    startedAtRef.current = Date.now()
    setPaper(built)
    setAnswers({})
    setIndex(0)
    setRemaining(built.durationMinutes * 60)
  }

  if (!paper) {
    return (
      <div>
        <PageHeader
          title="模拟考试"
          subtitle={`${bank.subject} · 满分 ${bank.examBlueprint.totalScore} 分`}
          backTo={`/subject/${bank.bankId}`}
        />

        <section className="card p-4">
          <div className="flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
            <ClockIcon className="h-4 w-4" />
            考试时长 {bank.examBlueprint.durationMinutes} 分钟 · 交卷后客观题自动判分
          </div>
          <div className="mt-4 space-y-2">
            {bank.examBlueprint.sections.map((section) => (
              <div
                key={section.type}
                className="flex items-center justify-between rounded-xl bg-zinc-50 px-3 py-2.5 text-sm dark:bg-zinc-800/60"
              >
                <span>{TYPE_LABELS[section.type]}</span>
                <span className="text-zinc-500 dark:text-zinc-400">
                  {section.count} 题 × {section.scorePer} 分 = {section.count * section.scorePer} 分
                </span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between rounded-xl border border-blue-100 bg-blue-50 px-3 py-2.5 text-sm text-blue-700 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300">
            <span>合计</span>
            <span className="font-semibold">
              {bank.examBlueprint.sections.reduce(
                (sum, section) => sum + section.count * section.scorePer,
                0
              )}{' '}
              分
            </span>
          </div>
          <p className="mt-3 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
            简答题与业务题不自动判分，交卷后按“掌握 / 模糊 / 不会”自评计分（满分 / 半分 / 0 分），
            因此成绩结构仍为 100 分。
          </p>
          <button type="button" onClick={start} className="btn-primary mt-4 w-full">
            开始考试
          </button>
        </section>

        <SectionTitle title="历史成绩" />
        {history.length === 0 ? (
          <p className="card p-4 text-sm text-zinc-500 dark:text-zinc-400">还没有考试记录。</p>
        ) : (
          <div className="space-y-2">
            {history.map((record) => (
              <Link
                key={record.id}
                to={`/exam/${bank.bankId}/result/${record.id}`}
                className="card flex items-center justify-between p-3"
              >
                <div>
                  <div className="text-sm font-medium">
                    {new Date(record.submittedAt ?? record.startedAt).toLocaleString('zh-CN')}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    用时 {formatTime(record.durationSec ?? 0)} · 满分 {record.paper.totalScore}
                  </div>
                </div>
                <div className="text-xl font-semibold text-blue-600 dark:text-blue-400">
                  {scoreLabel(record.totalScore ?? 0)}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    )
  }

  const flat = paper.sections.flatMap((section) => section.questions)
  const current = flat[index]
  const answeredCount = flat.filter((question) => !answerPayloadIsEmpty(answers[question.id])).length
  const lowTime = remaining <= 300

  return (
    <div className="pb-44 lg:pb-0">
      <PageHeader
        title="模拟考试"
        subtitle={`已答 ${answeredCount}/${flat.length} · 满分 ${paper.totalScore}`}
        backTo={`/subject/${paper.bankId}`}
        actions={
          <span
            className={`chip ${
              lowTime
                ? 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-300'
                : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200'
            }`}
          >
            <ClockIcon className="h-4 w-4" />
            {formatTime(remaining)}
          </span>
        }
      />

      <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
        <div
          className="h-full rounded-full bg-blue-600"
          style={{ width: `${flat.length > 0 ? ((index + 1) / flat.length) * 100 : 0}%` }}
        />
      </div>

      {current ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0">
            <QuestionCard
              question={current}
              index={index}
              total={flat.length}
              answer={answers[current.id] ?? {}}
              submitted={false}
              grade={null}
              favorite={false}
              unknown={false}
              onAnswer={(answer) =>
                setAnswers((prev) => ({ ...prev, [current.id]: answer }))
              }
              onToggleFavorite={() => undefined}
              onToggleUnknown={() => undefined}
            />
          </div>

          <aside className="hidden lg:block">
            <div className="card sticky top-20 p-4">
              <AnswerSheet
                questions={flat}
                currentIndex={index}
                answers={answers}
                onSelect={(target) => setIndex(target)}
              />
              <button
                type="button"
                onClick={() => void submit(false)}
                className="btn-primary mt-3 w-full"
                disabled={submitting}
              >
                交卷
              </button>
            </div>
          </aside>
        </div>
      ) : (
        <EmptyState title="试卷为空" description="题库中没有可用于组卷的题目。" />
      )}

      <div
        className="fixed inset-x-0 z-30 border-t border-zinc-200 bg-white/95 px-4 py-2 backdrop-blur lg:static lg:mt-4 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none dark:border-zinc-800 dark:bg-zinc-950/95 lg:dark:bg-transparent"
        style={{ bottom: 'calc(68px + env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="mx-auto flex max-w-app items-center gap-2">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => setIndex(index - 1)}
            className="btn-secondary flex-1"
          >
            上一题
          </button>
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="btn-secondary flex-1"
          >
            答题卡
          </button>
          {index >= flat.length - 1 ? (
            <button
              type="button"
              onClick={() => void submit(false)}
              className="btn-primary flex-[1.2]"
              disabled={submitting}
            >
              交卷
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIndex(index + 1)}
              className="btn-primary flex-[1.2]"
            >
              下一题
            </button>
          )}
        </div>
      </div>

      {sheetOpen ? (
        <div
          className="fixed inset-0 z-50 bg-black/40 lg:hidden"
          role="presentation"
          onClick={() => setSheetOpen(false)}
        >
          <div
            className="absolute inset-x-0 bottom-0 max-h-[80vh] overflow-y-auto rounded-t-2xl bg-white p-4 pb-8 dark:bg-zinc-900"
            onClick={(event) => event.stopPropagation()}
          >
            <AnswerSheet
              questions={flat}
              currentIndex={index}
              answers={answers}
              onSelect={(target) => {
                setIndex(target)
                setSheetOpen(false)
              }}
              onClose={() => setSheetOpen(false)}
            />
            <button
              type="button"
              onClick={() => {
                setSheetOpen(false)
                void submit(false)
              }}
              className="btn-primary mt-3 w-full"
              disabled={submitting}
            >
              交卷
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
