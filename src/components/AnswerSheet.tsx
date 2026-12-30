import type { Question } from '../data/schema'
import type { AnswerPayload } from '../data/judge'
import { answerPayloadIsEmpty } from '../data/judge'
import { XIcon } from './Icons'

export type SheetState = 'unanswered' | 'answered' | 'correct' | 'wrong'

function stateClasses(state: SheetState, current: boolean): string {
  if (current) return 'border-blue-600 bg-blue-600 text-white'
  if (state === 'correct') return 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
  if (state === 'wrong') return 'border-red-200 bg-red-50 text-red-600 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300'
  if (state === 'answered') return 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300'
  return 'border-zinc-200 bg-white text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
}

export function AnswerSheet({
  questions,
  currentIndex,
  answers,
  states,
  onSelect,
  onClose
}: {
  questions: Question[]
  currentIndex: number
  answers: Record<string, AnswerPayload>
  states?: Record<string, SheetState>
  onSelect: (index: number) => void
  onClose?: () => void
}) {
  const answeredCount = questions.filter((question) => !answerPayloadIsEmpty(answers[question.id])).length
  return (
    <div className="flex max-h-[80vh] flex-col">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <div className="font-semibold">答题卡</div>
          <div className="text-xs text-zinc-500 dark:text-zinc-400">
            已答 {answeredCount} / {questions.length}
          </div>
        </div>
        {onClose ? (
          <button type="button" aria-label="关闭答题卡" onClick={onClose} className="btn-ghost h-11 w-11 rounded-full px-0">
            <XIcon />
          </button>
        ) : null}
      </div>
      <div className="grid grid-cols-6 gap-2 overflow-y-auto py-2 sm:grid-cols-7 lg:grid-cols-5">
        {questions.map((question, index) => {
          const state =
            states?.[question.id] ??
            (answerPayloadIsEmpty(answers[question.id]) ? 'unanswered' : 'answered')
          return (
            <button
              key={question.id}
              type="button"
              onClick={() => onSelect(index)}
              className={`grid h-11 min-w-[44px] place-items-center rounded-lg border text-sm font-medium ${stateClasses(
                state,
                index === currentIndex
              )}`}
            >
              {index + 1}
            </button>
          )
        })}
      </div>
    </div>
  )
}
