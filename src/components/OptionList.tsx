import type { Question, QuestionOption } from '../data/schema'

interface OptionListProps {
  question: Question
  selected: string[]
  submitted: boolean
  onSelect: (keys: string[]) => void
}

function optionState(
  option: QuestionOption,
  question: Question,
  selected: string[],
  submitted: boolean
): 'idle' | 'selected' | 'correct' | 'wrong' {
  const isSelected = selected.includes(option.key)
  const isCorrect = question.answers.includes(option.key)
  if (!submitted) return isSelected ? 'selected' : 'idle'
  if (isCorrect) return 'correct'
  if (isSelected) return 'wrong'
  return 'idle'
}

const stateClasses: Record<string, string> = {
  idle: 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900',
  selected: 'border-blue-500 bg-blue-50 dark:border-blue-500 dark:bg-blue-950/50',
  correct: 'border-emerald-500 bg-emerald-50 dark:border-emerald-500 dark:bg-emerald-950/40',
  wrong: 'border-red-400 bg-red-50 dark:border-red-500 dark:bg-red-950/40'
}

export function OptionList({ question, selected, submitted, onSelect }: OptionListProps) {
  const multiple = question.type === 'multiple'

  function toggle(key: string) {
    if (submitted) return
    if (multiple) {
      onSelect(selected.includes(key) ? selected.filter((item) => item !== key) : [...selected, key])
    } else {
      onSelect([key])
    }
  }

  return (
    <div
      className="space-y-2.5"
      role={multiple ? 'group' : 'radiogroup'}
      aria-label={multiple ? '多选题选项' : '单选题选项'}
    >
      {question.options.map((option) => {
        const state = optionState(option, question, selected, submitted)
        return (
          <button
            key={option.key}
            type="button"
            role={multiple ? 'checkbox' : 'radio'}
            aria-checked={selected.includes(option.key)}
            disabled={submitted}
            onClick={() => toggle(option.key)}
            className={`flex min-h-[48px] w-full items-start gap-3 rounded-xl border px-3 py-3 text-left transition-colors active:bg-zinc-50 disabled:cursor-default dark:active:bg-zinc-800/60 ${stateClasses[state]}`}
          >
            <span
              className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border text-xs font-semibold ${
                state === 'correct'
                  ? 'border-emerald-500 bg-emerald-500 text-white'
                  : state === 'wrong'
                    ? 'border-red-500 bg-red-500 text-white'
                    : state === 'selected'
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-zinc-300 text-zinc-500 dark:border-zinc-700 dark:text-zinc-400'
              }`}
            >
              {option.key}
            </span>
            <span className="min-w-0 flex-1 whitespace-pre-wrap break-words text-[0.95em] leading-6">
              {option.text}
            </span>
            {submitted && state === 'correct' ? (
              <span className="mt-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">正确</span>
            ) : null}
            {submitted && state === 'wrong' ? (
              <span className="mt-0.5 text-xs font-medium text-red-600 dark:text-red-400">所选</span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
