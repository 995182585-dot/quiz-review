import { useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useBank } from '../hooks/useBank'
import { QUESTION_TYPES, TYPE_LABELS, type QuestionType } from '../data/schema'
import { formatCorrectAnswer } from '../data/judge'
import type { Question } from '../data/schema'
import { EmptyState } from '../components/EmptyState'
import { PageSkeleton } from '../components/PageSkeleton'
import { PageHeader } from '../components/Layout'
import { QuestionRow } from '../components/QuestionRow'
import { SearchIcon } from '../components/Icons'

function matches(question: Question, keyword: string): boolean {
  if (!keyword) return true
  const haystack = [
    question.stem,
    ...question.options.map((option) => option.text),
    ...question.answers,
    ...question.blankAnswers.flat(),
    question.referenceAnswer,
    question.explanation,
    question.tags.join(' ')
  ]
    .join('\n')
    .toLowerCase()
  return haystack.includes(keyword)
}

export default function Search() {
  const { bankId } = useParams<{ bankId: string }>()
  const { bank, loading } = useBank(bankId)
  const [keyword, setKeyword] = useState('')
  const [type, setType] = useState<QuestionType | 'all'>('all')
  const [expanded, setExpanded] = useState<string | null>(null)

  const results = useMemo(() => {
    if (!bank) return []
    const query = keyword.trim().toLowerCase()
    return bank.questions
      .filter((question) => (type === 'all' ? true : question.type === type))
      .filter((question) => matches(question, query))
      .slice(0, 80)
  }, [bank, keyword, type])

  if (loading) return <PageSkeleton />
  if (!bank) return <EmptyState title="题库不存在" />

  return (
    <div className="pb-6">
      <PageHeader
        title="搜索题目"
        subtitle={`${bank.subject} · 题干 / 选项 / 答案 / 解析`}
        backTo={`/subject/${bank.bankId}`}
      />

      <div className="sticky top-0 z-20 -mx-4 bg-zinc-100/95 px-4 pb-2 pt-1 backdrop-blur sm:-mx-5 sm:px-5 lg:-mx-6 lg:px-6 dark:bg-zinc-950/95">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-400" />
          <input
            className="input pl-10"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            placeholder="输入关键词，如 OSPF、VLAN、ACL"
            autoComplete="off"
          />
        </div>
        <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setType('all')}
            className={`chip shrink-0 ${
              type === 'all'
                ? 'bg-blue-600 text-white'
                : 'bg-white text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300'
            }`}
          >
            全部
          </button>
          {QUESTION_TYPES.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setType(item)}
              className={`chip shrink-0 ${
                type === item
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300'
              }`}
            >
              {TYPE_LABELS[item]}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-2 mt-3 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
        <span>
          {keyword.trim() ? `“${keyword.trim()}” 找到 ${results.length} 题` : `共 ${results.length} 题`}
        </span>
        {results.length >= 80 ? <span>仅显示前 80 条</span> : null}
      </div>

      {results.length === 0 ? (
        <EmptyState
          title="没有找到题目"
          description="换一个关键词，或把题型筛选改成“全部”。"
        />
      ) : (
        <div className="space-y-2">
          {results.map((question) => {
            const open = expanded === question.id
            return (
              <div key={question.id}>
                <button
                  type="button"
                  className="w-full text-left"
                  onClick={() => setExpanded(open ? null : question.id)}
                >
                  <QuestionRow question={question} />
                </button>
                {open ? (
                  <div className="mt-1 space-y-2 rounded-xl border border-zinc-200 bg-white p-3 text-sm dark:border-zinc-800 dark:bg-zinc-900">
                    {question.options.length > 0 ? (
                      <ul className="space-y-1">
                        {question.options.map((option) => {
                          const correct = question.answers.includes(option.key)
                          return (
                            <li
                              key={option.key}
                              className={
                                correct
                                  ? 'rounded-lg bg-emerald-50 px-2 py-1 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : 'px-2 py-1'
                              }
                            >
                              <span className="font-medium">{option.key}.</span> {option.text}
                            </li>
                          )
                        })}
                      </ul>
                    ) : null}
                    <div className="rounded-lg bg-zinc-50 px-2 py-1.5 text-xs leading-5 text-zinc-600 dark:bg-zinc-800/60 dark:text-zinc-300">
                      <div className="font-medium">参考答案</div>
                      <div className="whitespace-pre-wrap break-words">
                        {formatCorrectAnswer(question)}
                      </div>
                    </div>
                    {question.explanation ? (
                      <div className="px-1 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
                        解析：{question.explanation}
                      </div>
                    ) : null}
                    {question.images.length > 0 ? (
                      <div className="scroll-x">
                        <img
                          src={`${import.meta.env.BASE_URL.replace(/\/$/, '')}/banks/${question.images[0]}`}
                          alt="题目配图"
                          className="max-h-60 rounded-lg border border-zinc-200 object-contain dark:border-zinc-800"
                        />
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
