import { useState } from 'react'
import type { Question } from '../data/schema'
import { SOURCE_LABELS } from '../data/schema'
import type { AnswerPayload, GradeResult } from '../data/judge'
import { formatCorrectAnswer } from '../data/judge'
import type { SelfEval } from '../data/storage'
import { TypeBadge, StatusBadge } from './TypeBadge'
import { OptionList } from './OptionList'
import { StarIcon } from './Icons'

const base = import.meta.env.BASE_URL.replace(/\/$/, '')

export interface QuestionCardProps {
  question: Question
  index: number
  total: number
  answer: AnswerPayload
  submitted: boolean
  grade: GradeResult | null
  favorite: boolean
  unknown: boolean
  selfEval?: SelfEval
  onAnswer: (answer: AnswerPayload) => void
  onToggleFavorite: () => void
  onToggleUnknown: () => void
  onSelfEval?: (value: SelfEval) => void
}

function looksLikeCommand(stem: string): boolean {
  return (
    /\n/.test(stem) ||
    /\[[A-Za-z]/.test(stem) ||
    /^\s*(display|system-view|interface|ip route-static|acl|rule|vlan|port|undo|quit|dhcp|nat)\b/m.test(
      stem
    )
  )
}

export function QuestionCard({
  question,
  index,
  total,
  answer,
  submitted,
  grade,
  favorite,
  unknown,
  selfEval,
  onAnswer,
  onToggleFavorite,
  onToggleUnknown,
  onSelfEval
}: QuestionCardProps) {
  const [showReference, setShowReference] = useState(false)
  const command = looksLikeCommand(question.stem)
  const subjective = question.type === 'short' || question.type === 'case'

  function updateBlank(blankIndex: number, value: string) {
    const groups = question.blankAnswers.map((_, i) => [answer.blanks?.[i]?.[0] ?? ''])
    groups[blankIndex] = [value]
    onAnswer({ ...answer, blanks: groups })
  }

  return (
    <article className="card p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <TypeBadge type={question.type} />
        <span className="chip bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
          第 {question.chapter} 章
        </span>
        <StatusBadge status={question.status} conflict={question.conflict} />
        <span className="ml-auto text-xs text-zinc-400 dark:text-zinc-500">
          {index + 1} / {total}
        </span>
        <button
          type="button"
          aria-label={favorite ? '取消收藏' : '收藏'}
          aria-pressed={favorite}
          onClick={onToggleFavorite}
          className={`grid h-11 w-11 place-items-center rounded-full ${
            favorite ? 'text-amber-500' : 'text-zinc-400'
          }`}
        >
          <StarIcon className="h-5 w-5" fill={favorite ? 'currentColor' : 'none'} />
        </button>
        <button
          type="button"
          aria-label={unknown ? '取消不懂标记' : '标记不懂'}
          aria-pressed={unknown}
          onClick={onToggleUnknown}
          className={`min-h-[44px] rounded-full px-3 text-xs font-medium ${
            unknown
              ? 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300'
              : 'text-zinc-400'
          }`}
        >
          不懂
        </button>
      </div>

      {command ? (
        <div className="scroll-x mb-4 rounded-xl bg-zinc-950 px-3 py-3 text-zinc-100">
          <pre className="mono-block min-w-max text-[0.85em] leading-6">{question.stem}</pre>
        </div>
      ) : (
        <h2 className="mb-4 whitespace-pre-wrap break-words text-[1.05em] font-medium leading-7">
          {question.stem}
        </h2>
      )}

      {question.images.length > 0 ? (
        <div className="mb-4 space-y-2">
          {question.images.map((image) => (
            <div key={image} className="scroll-x rounded-xl border border-zinc-200 bg-white p-2 dark:border-zinc-800 dark:bg-zinc-950">
              <img
                src={`${base}/banks/${image}`}
                alt={`第 ${index + 1} 题配图`}
                className="mx-auto max-h-80 w-auto max-w-full rounded-lg object-contain"
                loading="lazy"
              />
            </div>
          ))}
        </div>
      ) : null}

      {(question.type === 'single' || question.type === 'multiple') && (
        <OptionList
          question={question}
          selected={answer.keys ?? []}
          submitted={submitted}
          onSelect={(keys) => onAnswer({ ...answer, keys })}
        />
      )}

      {question.type === 'judge' && (
        <div className="grid grid-cols-2 gap-3">
          {(['正确', '错误'] as const).map((value) => {
            const selected = answer.judge === value
            const isAnswer = submitted && question.judgeAnswer === value
            return (
              <button
                key={value}
                type="button"
                disabled={submitted}
                onClick={() => onAnswer({ ...answer, judge: value })}
                className={`min-h-[56px] rounded-xl border text-base font-medium ${
                  isAnswer
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : selected
                      ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                      : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900'
                }`}
              >
                {value}
              </button>
            )
          })}
        </div>
      )}

      {question.type === 'blank' && (
        <div className="space-y-3">
          {question.blankAnswers.length === 0 ? (
            <p className="text-sm text-zinc-500">该题暂无填空答案。</p>
          ) : (
            question.blankAnswers.map((_, blankIndex) => {
              const value = answer.blanks?.[blankIndex]?.[0] ?? ''
              const result = grade?.blank?.results[blankIndex]
              return (
                <label key={blankIndex} className="block">
                  <span className="mb-1 block text-xs text-zinc-500 dark:text-zinc-400">
                    第 {blankIndex + 1} 空
                  </span>
                  <input
                    className={`input ${
                      submitted
                        ? result
                          ? 'border-emerald-500'
                          : 'border-red-400'
                        : ''
                    }`}
                    value={value}
                    disabled={submitted}
                    onChange={(event) => updateBlank(blankIndex, event.target.value)}
                    placeholder="请输入答案"
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                  />
                </label>
              )
            })
          )}
        </div>
      )}

      {subjective && (
        <div>
          <textarea
            className="input min-h-[140px] resize-y"
            value={answer.text ?? ''}
            onChange={(event) => onAnswer({ ...answer, text: event.target.value })}
            placeholder="在此作答（本题不自动判分）"
          />
          <button
            type="button"
            onClick={() => setShowReference((value) => !value)}
            className="btn-ghost mt-2 px-2 text-sm"
          >
            {showReference ? '收起参考答案' : '查看参考答案'}
          </button>
        </div>
      )}

      {submitted || (subjective && showReference) ? (
        <div className="mt-4 space-y-3">
          {submitted && grade ? (
            grade.missingAnswer ? (
              <div className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                该题暂无标准答案，不计入正确率，已计入“待补答案”。
              </div>
            ) : grade.auto ? (
              <div
                className={`rounded-xl px-3 py-2 text-sm ${
                  grade.correct
                    ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : grade.score > 0
                      ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                      : 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'
                }`}
              >
                {grade.correct
                  ? '回答正确'
                  : grade.score > 0
                    ? '部分正确（漏选，按设置计半分）'
                    : '回答错误'}
              </div>
            ) : (
              <div className="rounded-xl bg-zinc-100 px-3 py-2 text-sm text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                主观题不自动判分，请对照参考答案自评。
              </div>
            )
          ) : null}

          {subjective || submitted ? (
            <div className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
              <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">参考答案</div>
              <div className="mt-1 whitespace-pre-wrap break-words text-sm leading-6">
                {formatCorrectAnswer(question)}
              </div>
              {question.explanation ? (
                <div className="mt-3 border-t border-zinc-100 pt-3 text-sm text-zinc-600 dark:border-zinc-800 dark:text-zinc-300">
                  <span className="font-medium">解析：</span>
                  <span className="whitespace-pre-wrap">{question.explanation}</span>
                </div>
              ) : null}
            </div>
          ) : null}

          {subjective && submitted && onSelfEval ? (
            <div>
              <div className="mb-2 text-xs text-zinc-500 dark:text-zinc-400">自评掌握程度</div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['mastered', '掌握'],
                    ['vague', '模糊'],
                    ['none', '不会']
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => onSelfEval(value)}
                    className={`min-h-[44px] rounded-xl border text-sm ${
                      selfEval === value
                        ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                        : 'border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="text-xs text-zinc-400 dark:text-zinc-500">
            出处：{question.source.section} · 段落 #{question.source.paraIndex} · 答案来源：
            {SOURCE_LABELS[question.answerSource]}
          </div>
        </div>
      ) : null}
    </article>
  )
}
