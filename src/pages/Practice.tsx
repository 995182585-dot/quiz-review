import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useBank } from '../hooks/useBank'
import { useBankStats } from '../hooks/useProgress'
import { useSettings } from '../hooks/useSettings'
import {
  answerPayloadIsEmpty,
  gradeQuestion,
  type AnswerPayload,
  type GradeResult
} from '../data/judge'
import {
  loadLastPractice,
  recordAnswer,
  saveLastPractice,
  toggleFavorite,
  toggleUnknown,
  type QuestionStat,
  type SelfEval
} from '../data/storage'
import type { Question } from '../data/schema'
import { TYPE_LABELS, isQuestionType } from '../data/schema'
import { QuestionCard } from '../components/QuestionCard'
import { AnswerSheet, type SheetState } from '../components/AnswerSheet'
import { EmptyState } from '../components/EmptyState'
import { PageSkeleton } from '../components/PageSkeleton'
import { PageHeader } from '../components/Layout'
import { ClockIcon, MenuIcon, ShuffleIcon, XIcon } from '../components/Icons'

type PracticeMode = 'sequential' | 'random' | 'unseen' | 'wrong' | 'favorite' | 'review'

const MODE_LABELS: Record<PracticeMode, string> = {
  sequential: '顺序练习',
  random: '随机练习',
  unseen: '未做题目',
  wrong: '错题重练',
  favorite: '收藏练习',
  review: '待复核题目'
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function isPracticeMode(value: string | null): value is PracticeMode {
  return value !== null && value in MODE_LABELS
}

export default function Practice() {
  const { bankId } = useParams<{ bankId: string }>()
  const { bank, loading } = useBank(bankId)
  const { stats, loading: statsLoading } = useBankStats(bankId)
  const settings = useSettings((state) => state.settings)
  const [searchParams, setSearchParams] = useSearchParams()

  const typeParam = searchParams.get('type')
  const chapterParam = searchParams.get('chapter')
  const modeParam = searchParams.get('mode')
  const resume = searchParams.get('resume') === '1'
  const mode: PracticeMode = isPracticeMode(modeParam)
    ? modeParam
    : settings.onlyReview
      ? 'review'
      : 'sequential'

  const [pool, setPool] = useState<Question[]>([])
  const [poolReady, setPoolReady] = useState(false)
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, AnswerPayload>>({})
  const [submitted, setSubmitted] = useState<Record<string, boolean>>({})
  const [grades, setGrades] = useState<Record<string, GradeResult>>({})
  const [selfEval, setSelfEval] = useState<Record<string, SelfEval>>({})
  const [statMap, setStatMap] = useState<Record<string, QuestionStat>>({})
  const [sheetOpen, setSheetOpen] = useState(false)
  const [poolVersion, setPoolVersion] = useState(0)
  const builtKeyRef = useRef<string>('')
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    const map: Record<string, QuestionStat> = {}
    for (const stat of stats) map[stat.questionId] = stat
    setStatMap(map)
  }, [stats])

  useEffect(() => {
    if (!bank || statsLoading) return
    const key = `${bank.bankId}|${typeParam ?? ''}|${chapterParam ?? ''}|${mode}|${
      settings.onlyReview ? 'review' : 'all'
    }`
    if (builtKeyRef.current === key && pool.length > 0) return

    let list = bank.questions.filter((question) => {
      if (settings.onlyReview && question.status !== 'need-review') return false
      if (typeParam && question.type !== typeParam) return false
      if (chapterParam && String(question.chapter) !== chapterParam) return false
      const stat = statMap[question.id]
      if (mode === 'unseen') return !stat || stat.attempts === 0
      if (mode === 'wrong') return Boolean(stat?.wrongActive)
      if (mode === 'favorite') return Boolean(stat?.favorite)
      if (mode === 'review') return question.status === 'need-review'
      return true
    })

    let startIndex = 0
    if (mode === 'random') list = shuffle(list)

    const last = resume ? loadLastPractice() : null
    if (last && last.bankId === bank.bankId) {
      const byId = new Map(list.map((question) => [question.id, question]))
      const restored = last.ids
        .map((id) => byId.get(id))
        .filter((question): question is Question => Boolean(question))
      if (restored.length > 0) {
        list = restored
        startIndex = Math.min(Math.max(0, last.index), list.length - 1)
      }
    }

    setPool(list)
    setIndex(startIndex)
    setPoolReady(true)
    builtKeyRef.current = key
    // statMap 只在首次组建题池时使用，后续收藏/错题变化不打断当前练习
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bank, statsLoading, typeParam, chapterParam, mode, resume, settings.onlyReview, poolVersion])

  useEffect(() => {
    if (!bank || pool.length === 0) return
    saveLastPractice({
      bankId: bank.bankId,
      mode,
      ids: pool.map((question) => question.id),
      index,
      updatedAt: Date.now()
    })
  }, [bank, pool, index, mode])

  const current = pool[index]

  const goTo = useCallback(
    (next: number) => {
      setIndex(Math.min(Math.max(0, next), Math.max(0, pool.length - 1)))
    },
    [pool.length]
  )

  function handleSubmit() {
    if (!current) return
    const answer = answers[current.id] ?? {}
    const grade = gradeQuestion(current, answer, settings.partialMultiple)
    setSubmitted((prev) => ({ ...prev, [current.id]: true }))
    setGrades((prev) => ({ ...prev, [current.id]: grade }))
    if (bank) {
      void recordAnswer(bank.bankId, current, grade.correct === true, {
        wrongThreshold: settings.wrongThreshold,
        countAccuracy: grade.auto && !grade.missingAnswer
      })
    }
  }

  function handleAnswer(answer: AnswerPayload) {
    if (!current) return
    setAnswers((prev) => ({ ...prev, [current.id]: answer }))
  }

  async function handleFavorite() {
    if (!current || !bank) return
    const favorite = await toggleFavorite(bank.bankId, current)
    setStatMap((prev) => ({
      ...prev,
      [current.id]: {
        ...(prev[current.id] ?? {
          key: `${bank.bankId}::${current.id}`,
          bankId: bank.bankId,
          questionId: current.id,
          chapter: current.chapter,
          type: current.type,
          attempts: 0,
          correct: 0,
          wrong: 0,
          lastAt: 0,
          lastCorrect: false,
          wrongActive: false,
          wrongStreak: 0,
          favorite: false,
          unknown: false
        }),
        favorite
      }
    }))
  }

  async function handleUnknown() {
    if (!current || !bank) return
    const unknown = await toggleUnknown(bank.bankId, current)
    setStatMap((prev) => ({
      ...prev,
      [current.id]: {
        ...(prev[current.id] ?? {
          key: `${bank.bankId}::${current.id}`,
          bankId: bank.bankId,
          questionId: current.id,
          chapter: current.chapter,
          type: current.type,
          attempts: 0,
          correct: 0,
          wrong: 0,
          lastAt: 0,
          lastCorrect: false,
          wrongActive: false,
          wrongStreak: 0,
          favorite: false,
          unknown: false
        }),
        unknown
      }
    }))
  }

  function handleSelfEval(value: SelfEval) {
    if (!current) return
    setSelfEval((prev) => ({ ...prev, [current.id]: value }))
  }

  function handleShuffle() {
    if (pool.length < 2) return
    const currentId = current?.id
    setPool((prev) => [
      ...prev.filter((question) => question.id === currentId),
      ...shuffle(prev.filter((question) => question.id !== currentId))
    ])
    setIndex(0)
  }

  function clearFilters() {
    setSearchParams({})
    builtKeyRef.current = ''
    setAnswers({})
    setSubmitted({})
    setGrades({})
    setPoolReady(false)
    setPoolVersion((value) => value + 1)
  }

  const states: Record<string, SheetState> = {}
  for (const question of pool) {
    if (submitted[question.id]) {
      const grade = grades[question.id]
      states[question.id] = grade?.missingAnswer
        ? 'answered'
        : grade?.correct
          ? 'correct'
          : grade?.score && grade.score > 0
            ? 'answered'
            : 'wrong'
    }
  }

  const answeredCount = pool.filter((question) => !answerPayloadIsEmpty(answers[question.id])).length
  const currentSubmitted = current ? Boolean(submitted[current.id]) : false

  if (loading || !poolReady) return <PageSkeleton />
  if (!bank) {
    return (
      <EmptyState
        title="题库不存在"
        action={
          <Link to="/" className="btn-primary">
            返回首页
          </Link>
        }
      />
    )
  }

  const subtitleParts = [MODE_LABELS[mode]]
  if (typeParam && isQuestionType(typeParam)) subtitleParts.push(TYPE_LABELS[typeParam])
  if (chapterParam) subtitleParts.push(`第 ${chapterParam} 章`)

  return (
    <div className="pb-44 lg:pb-28">
      <PageHeader
        title={bank.subject}
        subtitle={`${subtitleParts.join(' · ')} · 已答 ${answeredCount}/${pool.length}`}
        backTo={`/subject/${bank.bankId}`}
        actions={
          <>
            <button
              type="button"
              onClick={handleShuffle}
              disabled={pool.length < 2}
              aria-label="打乱当前题目顺序"
              title="打乱当前题目顺序（已答记录保留）"
              className="btn-ghost h-11 rounded-full px-3 text-sm"
            >
              <ShuffleIcon className="h-5 w-5" />
              <span className="hidden sm:inline">打乱</span>
            </button>
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="btn-ghost h-11 rounded-full px-3 text-sm lg:hidden"
            >
              <MenuIcon className="h-5 w-5" />
              答题卡
            </button>
          </>
        }
      />

      <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
        <div
          className="h-full rounded-full bg-blue-600 transition-all"
          style={{ width: `${pool.length > 0 ? ((index + 1) / pool.length) * 100 : 0}%` }}
        />
      </div>

      {pool.length === 0 || !current ? (
        <EmptyState
          title={mode === 'wrong' ? '错题本是空的' : mode === 'favorite' ? '还没有收藏题目' : '没有符合条件的题目'}
          description={
            mode === 'unseen'
              ? '这个范围内没有未做过的题目，试试其他题型或章节。'
              : '换一个筛选条件，或先去做几道题。'
          }
          action={
            <button type="button" onClick={clearFilters} className="btn-primary">
              清除筛选条件
            </button>
          }
        />
      ) : (
        <div
          className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]"
          onTouchStart={(event) => {
            if (!settings.swipe || sheetOpen) return
            const touch = event.touches[0]
            touchStartRef.current = { x: touch.clientX, y: touch.clientY }
          }}
          onTouchEnd={(event) => {
            const start = touchStartRef.current
            touchStartRef.current = null
            if (!settings.swipe || !start || sheetOpen) return
            const touch = event.changedTouches[0]
            const dx = touch.clientX - start.x
            const dy = touch.clientY - start.y
            if (Math.abs(dx) < 60 || Math.abs(dy) > 60) return
            if (dx < 0) goTo(index + 1)
            else goTo(index - 1)
          }}
        >
          <div className="min-w-0">
            <QuestionCard
              question={current}
              index={index}
              total={pool.length}
              answer={answers[current.id] ?? {}}
              submitted={currentSubmitted}
              grade={grades[current.id] ?? null}
              favorite={Boolean(statMap[current.id]?.favorite)}
              unknown={Boolean(statMap[current.id]?.unknown)}
              selfEval={selfEval[current.id]}
              onAnswer={handleAnswer}
              onToggleFavorite={() => void handleFavorite()}
              onToggleUnknown={() => void handleUnknown()}
              onSelfEval={handleSelfEval}
            />
          </div>

          <aside className="hidden lg:block">
            <div className="sticky top-20 space-y-3">
              <div className="card p-4">
                <AnswerSheet
                  questions={pool}
                  currentIndex={index}
                  answers={answers}
                  states={states}
                  onSelect={(target) => goTo(target)}
                />
              </div>
              <div className="card space-y-1 p-3 text-xs text-zinc-500 dark:text-zinc-400">
                <div className="flex items-center justify-between">
                  <span>作答进度</span>
                  <span className="font-medium text-zinc-700 dark:text-zinc-200">
                    {answeredCount} / {pool.length}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>当前题号</span>
                  <span className="font-medium text-zinc-700 dark:text-zinc-200">
                    {index + 1}
                  </span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {pool.length > 0 && current ? (
        <div
          className="practice-nav fixed inset-x-0 z-30 border-t border-zinc-200 bg-white/95 px-4 py-2 backdrop-blur lg:mx-auto lg:max-w-md lg:rounded-2xl lg:border lg:shadow-lg lg:shadow-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-950/95"
        >
          <div className="mx-auto flex max-w-app items-center gap-2">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => goTo(index - 1)}
              className="btn-secondary flex-1"
            >
              上一题
            </button>
            {currentSubmitted ? (
              <button
                type="button"
                disabled={index >= pool.length - 1}
                onClick={() => goTo(index + 1)}
                className="btn-primary flex-[1.4]"
              >
                {index >= pool.length - 1 ? '已是最后一题' : '下一题'}
              </button>
            ) : (
              <button type="button" onClick={handleSubmit} className="btn-primary flex-[1.4]">
                提交答案
              </button>
            )}
          </div>
        </div>
      ) : null}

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
              questions={pool}
              currentIndex={index}
              answers={answers}
              states={states}
              onSelect={(target) => {
                goTo(target)
                setSheetOpen(false)
              }}
              onClose={() => setSheetOpen(false)}
            />
          </div>
        </div>
      ) : null}

      <div className="mt-3 hidden items-center justify-between text-xs text-zinc-400 lg:flex dark:text-zinc-500">
        <span className="inline-flex items-center gap-1">
          <ClockIcon className="h-4 w-4" />
          练习进度自动保存
        </span>
        <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1">
          <XIcon className="h-4 w-4" />
          清除筛选
        </button>
      </div>
    </div>
  )
}
