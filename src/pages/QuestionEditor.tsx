import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useBank } from '../hooks/useBank'
import {
  addQuestion,
  batchUpdateChapter,
  isImportedBank,
  updateQuestion
} from '../data/bankRepository'
import {
  QUESTION_STATUSES,
  QUESTION_TYPES,
  STATUS_LABELS,
  TYPE_LABELS,
  type Question,
  type QuestionStatus,
  type QuestionType
} from '../data/schema'
import { EmptyState } from '../components/EmptyState'
import { PageSkeleton } from '../components/PageSkeleton'
import { PageHeader, SectionTitle } from '../components/Layout'
import { TypeBadge } from '../components/TypeBadge'
import { XIcon } from '../components/Icons'

function blankTemplate(type: QuestionType): Question {
  return {
    id: `custom-${Date.now().toString(36)}`,
    type,
    chapter: 1,
    tags: [],
    stem: '',
    options:
      type === 'single' || type === 'multiple'
        ? [
            { key: 'A', text: '' },
            { key: 'B', text: '' },
            { key: 'C', text: '' },
            { key: 'D', text: '' }
          ]
        : [],
    answers: [],
    answerSource: 'explicit',
    blankAnswers: [],
    judgeAnswer: type === 'judge' ? '正确' : null,
    referenceAnswer: '',
    explanation: '',
    images: [],
    difficulty: 2,
    status: 'ok',
    source: { doc: '手动录入', section: '题库编辑', paraIndex: -1 }
  }
}

function blankText(question: Question): string {
  return question.blankAnswers.map((group) => group.join(' / ')).join('\n')
}

export default function QuestionEditor() {
  const { bankId } = useParams<{ bankId: string }>()
  const { bank, loading, reload } = useBank(bankId)
  const [imported, setImported] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [typeFilter, setTypeFilter] = useState<QuestionType | 'all'>('all')
  const [statusFilter, setStatusFilter] = useState<QuestionStatus | 'all'>('all')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [batchChapter, setBatchChapter] = useState(1)
  const [draft, setDraft] = useState<Question | null>(null)
  const [isNew, setIsNew] = useState(false)
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (bankId) void isImportedBank(bankId).then(setImported)
  }, [bankId])

  const questions = useMemo(() => {
    if (!bank) return []
    const query = keyword.trim().toLowerCase()
    return bank.questions.filter((question) => {
      if (typeFilter !== 'all' && question.type !== typeFilter) return false
      if (statusFilter !== 'all' && question.status !== statusFilter) return false
      if (query && !question.stem.toLowerCase().includes(query)) return false
      return true
    })
  }, [bank, keyword, typeFilter, statusFilter])

  if (loading) return <PageSkeleton />
  if (!bank || !bankId) return <EmptyState title="题库不存在" />

  const shown = questions.slice(0, 200)

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function openEdit(question: Question) {
    setDraft(structuredClone(question))
    setIsNew(false)
    setMessage('')
  }

  function openNew() {
    setDraft(blankTemplate('single'))
    setIsNew(true)
    setMessage('')
  }

  async function saveDraft() {
    if (!draft || !bankId) return
    if (!draft.stem.trim()) {
      setMessage('题干不能为空。')
      return
    }
    setSaving(true)
    try {
      if (isNew) {
        await addQuestion(bankId, draft)
      } else {
        await updateQuestion(bankId, draft.id, draft)
      }
      await reload()
      setDraft(null)
      setMessage(isNew ? '题目已新增。' : '修改已保存。')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '保存失败。')
    } finally {
      setSaving(false)
    }
  }

  async function applyBatchChapter() {
    if (!bankId || selected.size === 0) return
    const count = selected.size
    await batchUpdateChapter(bankId, [...selected], batchChapter)
    setSelected(new Set())
    await reload()
    setMessage(`已将 ${count} 道题归入第 ${batchChapter} 章。`)
  }

  function updateDraft(patch: Partial<Question>) {
    setDraft((prev) => (prev ? { ...prev, ...patch } : prev))
  }

  function parseAnswers(text: string): string[] {
    return text
      .toUpperCase()
      .split(/[,\s，、;；]+/)
      .map((item) => item.trim())
      .filter(Boolean)
  }

  return (
    <div className="pb-8">
      <PageHeader
        title="题库编辑"
        subtitle={`${bank.subject} · ${bank.questions.length} 题`}
        backTo={`/subject/${bank.bankId}`}
        actions={
          imported ? (
            <button type="button" onClick={openNew} className="btn-primary text-sm">
              新增题目
            </button>
          ) : undefined
        }
      />

      {!imported ? (
        <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
          内置题库的修改会以“覆盖记录”保存在本机，不会改动原始 JSON。新增题目需要先在题库管理中导出并重新导入。
        </p>
      ) : null}

      <div className="card space-y-2 p-3">
        <input
          className="input"
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          placeholder="搜索题干关键词"
          autoComplete="off"
        />
        <div className="grid grid-cols-2 gap-2">
          <select
            className="input"
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value as QuestionType | 'all')}
            aria-label="题型筛选"
          >
            <option value="all">全部题型</option>
            {QUESTION_TYPES.map((type) => (
              <option key={type} value={type}>
                {TYPE_LABELS[type]}
              </option>
            ))}
          </select>
          <select
            className="input"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as QuestionStatus | 'all')}
            aria-label="状态筛选"
          >
            <option value="all">全部状态</option>
            {QUESTION_STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
          <span>筛选结果 {questions.length} 题{questions.length > 200 ? '（显示前 200 条）' : ''}</span>
          <button
            type="button"
            onClick={() => setSelected(new Set(shown.map((question) => question.id)))}
            className="text-blue-600 dark:text-blue-400"
          >
            全选当前
          </button>
        </div>
      </div>

      {selected.size > 0 ? (
        <div className="mt-2 flex items-center gap-2 rounded-xl bg-blue-50 px-3 py-2 dark:bg-blue-950/40">
          <span className="text-xs text-blue-700 dark:text-blue-300">已选 {selected.size} 题</span>
          <select
            className="rounded-lg border border-blue-200 bg-white px-2 py-1.5 text-xs dark:border-blue-900 dark:bg-zinc-900"
            value={batchChapter}
            onChange={(event) => setBatchChapter(Number(event.target.value))}
            aria-label="批量章节"
          >
            {bank.chapters.map((chapter) => (
              <option key={chapter.no} value={chapter.no}>
                第 {chapter.no} 章 {chapter.name}
              </option>
            ))}
          </select>
          <button type="button" onClick={() => void applyBatchChapter()} className="btn-primary ml-auto text-xs">
            批量归类
          </button>
          <button
            type="button"
            onClick={() => setSelected(new Set())}
            className="btn-ghost px-2 text-xs"
          >
            取消
          </button>
        </div>
      ) : null}

      {message ? (
        <p className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
          {message}
        </p>
      ) : null}

      <SectionTitle title="题目列表" />
      <div className="space-y-1.5">
        {shown.map((question) => (
          <div key={question.id} className="card flex items-start gap-2 p-2.5">
            <input
              type="checkbox"
              checked={selected.has(question.id)}
              onChange={() => toggleSelect(question.id)}
              className="mt-1 h-5 w-5 shrink-0 accent-blue-600"
              aria-label="选择题目"
            />
            <button
              type="button"
              onClick={() => openEdit(question)}
              className="min-w-0 flex-1 text-left"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <TypeBadge type={question.type} compact />
                <span className="text-[11px] text-zinc-400">第 {question.chapter} 章</span>
                {question.status !== 'ok' ? (
                  <span className="chip bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                    {STATUS_LABELS[question.status]}
                  </span>
                ) : null}
                <span className="ml-auto text-[11px] text-zinc-400">{question.id}</span>
              </div>
              <p className="mt-1 line-clamp-2 text-sm leading-6">{question.stem}</p>
            </button>
          </div>
        ))}
        {shown.length === 0 ? (
          <EmptyState title="没有符合条件的题目" description="调整搜索关键词或筛选条件。" />
        ) : null}
      </div>

      {draft ? (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/40 p-0 sm:p-4">
          <div className="mx-auto min-h-full w-full max-w-3xl bg-white p-4 sm:min-h-0 sm:rounded-2xl dark:bg-zinc-900">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold">{isNew ? '新增题目' : '编辑题目'}</h2>
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="btn-ghost h-11 w-11 rounded-full px-0"
                aria-label="关闭"
              >
                <XIcon />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block text-xs text-zinc-500 dark:text-zinc-400">
                题型
                <select
                  className="input mt-1"
                  value={draft.type}
                  onChange={(event) => updateDraft({ type: event.target.value as QuestionType })}
                >
                  {QUESTION_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {TYPE_LABELS[type]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs text-zinc-500 dark:text-zinc-400">
                题干
                <textarea
                  className="input mt-1 min-h-[110px]"
                  value={draft.stem}
                  onChange={(event) => updateDraft({ stem: event.target.value })}
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block text-xs text-zinc-500 dark:text-zinc-400">
                  章节
                  <select
                    className="input mt-1"
                    value={draft.chapter}
                    onChange={(event) => updateDraft({ chapter: Number(event.target.value) })}
                  >
                    {bank.chapters.map((chapter) => (
                      <option key={chapter.no} value={chapter.no}>
                        第 {chapter.no} 章 {chapter.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs text-zinc-500 dark:text-zinc-400">
                  状态
                  <select
                    className="input mt-1"
                    value={draft.status}
                    onChange={(event) =>
                      updateDraft({ status: event.target.value as QuestionStatus })
                    }
                  >
                    {QUESTION_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {STATUS_LABELS[status]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {draft.type === 'single' || draft.type === 'multiple' ? (
                <div>
                  <div className="mb-1 text-xs text-zinc-500 dark:text-zinc-400">选项</div>
                  <div className="space-y-2">
                    {draft.options.map((option, optionIndex) => (
                      <div key={option.key} className="flex gap-2">
                        <input
                          className="input w-14 shrink-0 text-center"
                          value={option.key}
                          onChange={(event) => {
                            const options = draft.options.map((item, index) =>
                              index === optionIndex ? { ...item, key: event.target.value.toUpperCase() } : item
                            )
                            updateDraft({ options })
                          }}
                          aria-label="选项字母"
                        />
                        <input
                          className="input"
                          value={option.text}
                          onChange={(event) => {
                            const options = draft.options.map((item, index) =>
                              index === optionIndex ? { ...item, text: event.target.value } : item
                            )
                            updateDraft({ options })
                          }}
                          aria-label={`选项 ${option.key}`}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft({
                              options: draft.options.filter((_, index) => index !== optionIndex)
                            })
                          }
                          className="btn-ghost h-11 w-11 shrink-0 px-0 text-red-500"
                          aria-label="删除选项"
                        >
                          <XIcon className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const nextKey = String.fromCharCode(65 + draft.options.length)
                      updateDraft({ options: [...draft.options, { key: nextKey, text: '' }] })
                    }}
                    className="btn-ghost mt-1 px-2 text-xs"
                  >
                    添加选项
                  </button>
                  <label className="mt-2 block text-xs text-zinc-500 dark:text-zinc-400">
                    正确答案（多个用逗号分隔）
                    <input
                      className="input mt-1"
                      value={draft.answers.join(', ')}
                      onChange={(event) => updateDraft({ answers: parseAnswers(event.target.value) })}
                      placeholder="B 或 A,C"
                    />
                  </label>
                </div>
              ) : null}

              {draft.type === 'judge' ? (
                <label className="block text-xs text-zinc-500 dark:text-zinc-400">
                  正确答案
                  <select
                    className="input mt-1"
                    value={draft.judgeAnswer ?? '正确'}
                    onChange={(event) => {
                      const value = event.target.value as '正确' | '错误'
                      updateDraft({ judgeAnswer: value, answers: [value] })
                    }}
                  >
                    <option value="正确">正确</option>
                    <option value="错误">错误</option>
                  </select>
                </label>
              ) : null}

              {draft.type === 'blank' ? (
                <label className="block text-xs text-zinc-500 dark:text-zinc-400">
                  填空答案（每行一个空，同义答案用 / 分隔）
                  <textarea
                    className="input mt-1 min-h-[90px]"
                    value={blankText(draft)}
                    onChange={(event) =>
                      updateDraft({
                        blankAnswers: event.target.value
                          .split('\n')
                          .map((line) =>
                            line
                              .split('/')
                              .map((item) => item.trim())
                              .filter(Boolean)
                          )
                          .filter((group) => group.length > 0)
                      })
                    }
                    placeholder={'80\nTCP / 传输控制协议'}
                  />
                </label>
              ) : null}

              {draft.type === 'short' || draft.type === 'case' ? (
                <label className="block text-xs text-zinc-500 dark:text-zinc-400">
                  参考答案
                  <textarea
                    className="input mt-1 min-h-[120px]"
                    value={draft.referenceAnswer}
                    onChange={(event) => updateDraft({ referenceAnswer: event.target.value })}
                  />
                </label>
              ) : null}

              <label className="block text-xs text-zinc-500 dark:text-zinc-400">
                解析（选填）
                <textarea
                  className="input mt-1 min-h-[70px]"
                  value={draft.explanation}
                  onChange={(event) => updateDraft({ explanation: event.target.value })}
                />
              </label>
            </div>

            <div className="sticky bottom-0 mt-4 flex gap-2 bg-white py-2 dark:bg-zinc-900">
              <button type="button" onClick={() => setDraft(null)} className="btn-secondary flex-1">
                取消
              </button>
              <button
                type="button"
                onClick={() => void saveDraft()}
                className="btn-primary flex-[1.4]"
                disabled={saving}
              >
                {saving ? '保存中…' : '保存'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="mt-4 text-center text-xs text-zinc-400 dark:text-zinc-500">
        修改会立即影响练习与模拟考 ·{' '}
        <Link to={`/manage`} className="text-blue-600 dark:text-blue-400">
          题库管理
        </Link>
      </div>
    </div>
  )
}
