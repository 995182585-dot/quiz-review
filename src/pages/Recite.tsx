import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useBank } from '../hooks/useBank'
import {
  RECITE_MODES,
  RECITE_MODE_LABELS,
  RECITE_LEVELS,
  RECITE_LEVEL_LABELS,
  countMasks,
  describeNextAt,
  loadReciteDeck,
  maskKeywords,
  saveReciteGrade,
  splitByKeywords,
  summarizeDeck,
  type ReciteCard,
  type ReciteDeck,
  type ReciteMode
} from '../data/recite'
import { getReciteRecords, type ReciteLevel, type ReciteRecord } from '../data/storage'
import { EmptyState } from '../components/EmptyState'
import { PageSkeleton } from '../components/PageSkeleton'
import { PageHeader } from '../components/Layout'
import { BookIcon, ChevronRightIcon } from '../components/Icons'

const levelStyles: Record<ReciteLevel, string> = {
  unknown: 'border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300',
  vague:
    'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300',
  mastered:
    'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
}

function BackLines({ card, highlight }: { card: ReciteCard; highlight: boolean }) {
  return (
    <>
      {card.back.map((line, index) => (
        <p
          key={index}
          className="whitespace-pre-wrap break-words text-[1rem] leading-8 dark:text-zinc-100"
        >
          {highlight
            ? splitByKeywords(line, card.keywords).map((part, partIndex) =>
                part.keyword ? (
                  <span
                    key={partIndex}
                    className="rounded bg-amber-100 px-0.5 font-medium text-amber-900 dark:bg-amber-900/50 dark:text-amber-200"
                  >
                    {part.text}
                  </span>
                ) : (
                  <span key={partIndex}>{part.text}</span>
                )
              )
            : line}
        </p>
      ))}
    </>
  )
}

function ClozeLine({ card, line }: { card: ReciteCard; line: string }) {
  const masked = maskKeywords(line, card.keywords)
  if (countMasks(masked) === 0) return <span>{line}</span>
  return (
    <>
      {masked.split('____').map((chunk, index, chunks) => (
        <span key={index}>
          {chunk}
          {index < chunks.length - 1 ? (
            <span className="mx-0.5 inline-block min-w-[2.5em] border-b-2 border-dashed border-blue-400 align-middle text-blue-600 dark:border-blue-500 dark:text-blue-300">
              &nbsp;
            </span>
          ) : null}
        </span>
      ))}
    </>
  )
}

export default function Recite() {
  const { bankId } = useParams<{ bankId: string }>()
  const { bank, loading } = useBank(bankId)

  const [deck, setDeck] = useState<ReciteDeck | null>(null)
  const [deckLoading, setDeckLoading] = useState(true)
  const [records, setRecords] = useState<Record<string, ReciteRecord>>({})
  const [mode, setMode] = useState<ReciteMode>('flash')
  const [chapter, setChapter] = useState(0)
  const [onlyUnsure, setOnlyUnsure] = useState(false)
  const [queue, setQueue] = useState<ReciteCard[]>([])
  const [index, setIndex] = useState(0)
  const [opened, setOpened] = useState(false)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [allOpen, setAllOpen] = useState(false)
  const [round, setRound] = useState<Record<ReciteLevel, number>>({
    unknown: 0,
    vague: 0,
    mastered: 0
  })
  const [refreshTick, setRefreshTick] = useState(0)

  const recordsRef = useRef<Record<string, ReciteRecord>>({})
  recordsRef.current = records

  useEffect(() => {
    if (!bank) return
    let alive = true
    setDeckLoading(true)
    void loadReciteDeck(bank).then((data) => {
      if (!alive) return
      setDeck(data)
      setDeckLoading(false)
    })
    return () => {
      alive = false
    }
  }, [bank])

  useEffect(() => {
    if (!bankId) return
    let alive = true
    void getReciteRecords(bankId).then((rows) => {
      if (!alive) return
      const map: Record<string, ReciteRecord> = {}
      for (const row of rows) map[row.cardId] = row
      setRecords(map)
    })
    return () => {
      alive = false
    }
  }, [bankId])

  useEffect(() => {
    if (!deck) return
    const pool = deck.cards.filter((card) => {
      if (chapter > 0 && card.chapter !== chapter) return false
      if (onlyUnsure && recordsRef.current[card.id]?.level === 'mastered') return false
      return true
    })
    setQueue(pool)
    setIndex(0)
    setOpened(false)
    setExpanded({})
    setAllOpen(false)
    setRound({ unknown: 0, vague: 0, mastered: 0 })
  }, [deck, chapter, onlyUnsure, refreshTick])

  const summary = useMemo(
    () => summarizeDeck(deck?.cards ?? [], new Map(Object.entries(records))),
    [deck, records]
  )

  const current = queue[index]
  const finished = queue.length > 0 && index >= queue.length

  const advance = useCallback(() => {
    setOpened(false)
    setIndex((value) => value + 1)
  }, [])

  const handleGrade = useCallback(
    (level: ReciteLevel) => {
      if (!current || !bank) return
      void saveReciteGrade(bank.bankId, current, level, recordsRef.current[current.id]).then(
        (record) => {
          recordsRef.current = { ...recordsRef.current, [record.cardId]: record }
          setRecords(recordsRef.current)
        }
      )
      setRound((prev) => ({ ...prev, [level]: prev[level] + 1 }))
      advance()
    },
    [advance, bank, current]
  )

  useEffect(() => {
    if (mode === 'mask') return
    function onKeyDown(event: KeyboardEvent) {
      if (!current) return
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault()
        setOpened((value) => !value)
        return
      }
      if (!opened) return
      if (event.key === '1') handleGrade('unknown')
      if (event.key === '2') handleGrade('vague')
      if (event.key === '3') handleGrade('mastered')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [current, handleGrade, mode, opened])

  if (loading || deckLoading) return <PageSkeleton />
  if (!bank) return <EmptyState title="题库不存在" />
  if (!deck || deck.cards.length === 0) {
    return (
      <EmptyState
        title="暂无背诵卡片"
        description="这个题库还没有可背诵的要点。"
        action={
          <Link to={`/subject/${bank.bankId}`} className="btn-primary">
            返回学科
          </Link>
        }
      />
    )
  }

  const chapterName = (no: number) =>
    deck.chapters.find((item) => item.no === no)?.name ?? `第 ${no} 章`
  const record = current ? records[current.id] : undefined
  const maskedTotal = current ? countMasks(maskKeywords(current.back.join(''), current.keywords)) : 0

  const groups: { section: string; cards: ReciteCard[] }[] = []
  for (const card of queue) {
    const label = card.section || chapterName(card.chapter)
    const last = groups[groups.length - 1]
    if (last && last.section === label) last.cards.push(card)
    else groups.push({ section: label, cards: [card] })
  }

  return (
    <div className={mode === 'mask' ? 'pb-8' : 'pb-44 lg:pb-28'}>
      <PageHeader
        title="背诵卡片"
        subtitle={`${bank.subject} · ${deck.source}`}
        backTo={`/subject/${bank.bankId}`}
      />

      <div className="card mb-3 p-3">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800">
          {RECITE_MODES.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={mode === item}
              onClick={() => {
                setMode(item)
                setOpened(false)
              }}
              className={`min-h-[36px] rounded-lg text-sm font-medium transition-colors ${
                mode === item
                  ? 'bg-white text-blue-700 shadow-sm dark:bg-zinc-950 dark:text-blue-300'
                  : 'text-zinc-600 dark:text-zinc-300'
              }`}
            >
              {RECITE_MODE_LABELS[item]}
            </button>
          ))}
        </div>

        <div className="mt-3 flex items-center gap-2">
          <select
            className="input min-h-[40px] flex-1 text-sm"
            value={chapter}
            onChange={(event) => setChapter(Number(event.target.value))}
            aria-label="选择章节"
          >
            <option value={0}>全部章节（{deck.cards.length} 张）</option>
            {deck.chapters.map((item) => (
              <option key={item.no} value={item.no}>
                {item.no}. {item.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-pressed={onlyUnsure}
            onClick={() => setOnlyUnsure((value) => !value)}
            className={`min-h-[40px] shrink-0 rounded-xl border px-3 text-sm ${
              onlyUnsure
                ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                : 'border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300'
            }`}
          >
            只背未掌握
          </button>
        </div>

        <div className="mt-2 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
          <span>
            本组 {queue.length} 张 · 已掌握 {summary.memorized}/{summary.total} · 今日到期{' '}
            {summary.due}
          </span>
          <button
            type="button"
            onClick={() => setRefreshTick((value) => value + 1)}
            className="text-blue-600 dark:text-blue-400"
          >
            重新开始
          </button>
        </div>
      </div>

      {queue.length === 0 ? (
        <EmptyState
          title="没有符合条件的卡片"
          description="这个范围里的卡片都已掌握，换一个章节或关掉“只背未掌握”。"
          action={
            <button type="button" onClick={() => setOnlyUnsure(false)} className="btn-primary">
              查看全部卡片
            </button>
          }
        />
      ) : mode === 'mask' ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              共 {queue.length} 张 · 轻点一条揭开
            </span>
            <button
              type="button"
              onClick={() => setAllOpen((value) => !value)}
              className="btn-secondary px-3 text-xs"
            >
              {allOpen ? '全部遮住' : '全部揭开'}
            </button>
          </div>
          {groups.map((group) => (
            <section key={group.section} className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-2 dark:border-zinc-800">
                <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  {group.section}
                </h3>
                <span className="text-xs text-zinc-400 dark:text-zinc-500">{group.cards.length}</span>
              </div>
              <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {group.cards.map((card) => {
                  const open = allOpen || Boolean(expanded[card.id])
                  const hides = countMasks(maskKeywords(card.back.join(''), card.keywords)) > 0
                  return (
                    <li key={card.id}>
                      <button
                        type="button"
                        onClick={() =>
                          setExpanded((prev) => ({ ...prev, [card.id]: !prev[card.id] }))
                        }
                        className="block w-full px-4 py-3 text-left"
                      >
                        <div className="mb-1 flex items-center gap-2 text-xs text-zinc-400 dark:text-zinc-500">
                          <span className="chip bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                            第 {card.chapter} 章
                          </span>
                          <span>{open ? '已揭开' : '轻点揭开'}</span>
                        </div>
                        <div
                          className={`space-y-1 text-sm leading-7 ${
                            open
                              ? ''
                              : hides
                                ? 'text-zinc-700 dark:text-zinc-200'
                                : 'select-none blur-[5px]'
                          }`}
                        >
                          {open ? (
                            <BackLines card={card} highlight />
                          ) : (
                            <p className="whitespace-pre-wrap break-words">
                              <ClozeLine card={card} line={card.back.join(' ')} />
                            </p>
                          )}
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      ) : finished ? (
        <div className="card p-6 text-center">
          <BookIcon className="mx-auto h-8 w-8 text-blue-600 dark:text-blue-400" />
          <h2 className="mt-2 text-lg font-semibold">这一组背完了</h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            记住 {round.mastered} · 模糊 {round.vague} · 没记住 {round.unknown}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => setRefreshTick((value) => value + 1)}
              className="btn-primary"
            >
              再来一轮
            </button>
            <Link to={`/subject/${bank.bankId}`} className="btn-secondary">
              返回学科
            </Link>
          </div>
        </div>
      ) : current ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="min-w-0">
            <div className="card flex min-h-[52vh] flex-col p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="chip bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                  {chapterName(current.chapter)}
                </span>
                {current.section ? (
                  <span className="chip bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                    {current.section}
                  </span>
                ) : null}
                <span className="ml-auto text-xs text-zinc-400 dark:text-zinc-500">
                  {index + 1} / {queue.length}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setOpened((value) => !value)}
                aria-label={opened ? '收起答案' : '显示答案'}
                className="flex flex-1 flex-col justify-center py-6 text-left"
              >
                {mode === 'flash' ? (
                  opened ? (
                    <div className="space-y-2">
                      <div className="text-xs font-medium text-zinc-400 dark:text-zinc-500">
                        答案
                      </div>
                      <BackLines card={current} highlight={false} />
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="text-xs font-medium text-zinc-400 dark:text-zinc-500">
                        正面 · 先自己回想
                      </div>
                      <p className="whitespace-pre-wrap break-words text-[1.15rem] font-medium leading-8">
                        {current.front}
                      </p>
                    </div>
                  )
                ) : (
                  <div className="space-y-2">
                    <div className="text-xs font-medium text-zinc-400 dark:text-zinc-500">
                      {opened
                        ? '答案'
                        : maskedTotal > 0
                          ? `挖空 · 共 ${maskedTotal} 处`
                          : '挖空 · 先回想，再点开答案'}
                    </div>
                    {opened ? (
                      <BackLines card={current} highlight />
                    ) : maskedTotal > 0 ? (
                      <div className="space-y-1">
                        {current.back.map((line, lineIndex) => (
                          <p
                            key={lineIndex}
                            className="whitespace-pre-wrap break-words text-[1rem] leading-8"
                          >
                            <ClozeLine card={current} line={line} />
                          </p>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50 px-4 py-10 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800/50 dark:text-zinc-400">
                        这张卡片没有可挖空的关键词，答案已遮住，轻点卡片查看。
                      </div>
                    )}
                  </div>
                )}
              </button>

              <div className="border-t border-zinc-100 pt-2 text-xs text-zinc-400 dark:border-zinc-800 dark:text-zinc-500">
                {record
                  ? `上次${RECITE_LEVEL_LABELS[record.level]} · ${describeNextAt(record)} · 共背 ${record.reviewCount} 次`
                  : '轻点卡片翻面，再用下方按钮自评'}
              </div>
            </div>
          </div>

          <aside className="hidden lg:block">
            <div className="card sticky top-20 space-y-2 p-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">本组进度</span>
                <span className="font-medium">
                  {Math.min(index + 1, queue.length)} / {queue.length}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all"
                  style={{ width: `${(index / Math.max(1, queue.length)) * 100}%` }}
                />
              </div>
              <div className="space-y-1 pt-1 text-xs text-zinc-500 dark:text-zinc-400">
                <div className="flex justify-between">
                  <span>记住</span>
                  <span>{round.mastered}</span>
                </div>
                <div className="flex justify-between">
                  <span>模糊</span>
                  <span>{round.vague}</span>
                </div>
                <div className="flex justify-between">
                  <span>没记住</span>
                  <span>{round.unknown}</span>
                </div>
              </div>
              <div className="border-t border-zinc-100 pt-2 text-xs leading-5 text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                没记住 → 明天再背；模糊 → 3 天后；记住 → 7 天后。
              </div>
              <div className="text-xs leading-5 text-zinc-400 dark:text-zinc-500">
                快捷键：空格翻面，1 / 2 / 3 自评。
              </div>
            </div>
          </aside>
        </div>
      ) : null}

      {mode !== 'mask' && !finished && current ? (
        <div className="practice-nav fixed inset-x-0 z-30 border-t border-zinc-200 bg-white/95 px-4 py-2 backdrop-blur lg:mx-auto lg:max-w-md lg:rounded-2xl lg:border lg:shadow-lg lg:shadow-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-950/95">
          <div className="mx-auto flex max-w-app items-center gap-2">
            {opened ? (
              RECITE_LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => handleGrade(level)}
                  className={`min-h-[44px] flex-1 rounded-xl border text-sm font-medium ${levelStyles[level]}`}
                >
                  {RECITE_LEVEL_LABELS[level]}
                </button>
              ))
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setIndex((value) => Math.max(0, value - 1))}
                  disabled={index === 0}
                  className="btn-secondary flex-1"
                >
                  上一张
                </button>
                <button
                  type="button"
                  onClick={() => setOpened(true)}
                  className="btn-primary flex-[1.4]"
                >
                  {mode === 'flash' ? '显示答案' : '看答案'}
                </button>
              </>
            )}
          </div>
        </div>
      ) : null}

      {mode !== 'mask' && !finished ? (
        <div className="mt-3 hidden items-center justify-between text-xs text-zinc-400 lg:flex dark:text-zinc-500">
          <span className="inline-flex items-center gap-1">
            <BookIcon className="h-4 w-4" />
            卡片 {summary.total} 张 · 已掌握 {summary.memorized}
          </span>
          <Link
            to={`/keypoints/${bank.bankId}`}
            className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400"
          >
            复习重点
            <ChevronRightIcon className="h-4 w-4" />
          </Link>
        </div>
      ) : null}
    </div>
  )
}
