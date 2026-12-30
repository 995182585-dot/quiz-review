import type { Question } from './schema'

export interface BlankGradeDetail {
  results: boolean[]
  correctCount: number
  total: number
}

export interface GradeResult {
  auto: boolean
  correct: boolean | null
  score: number
  missingAnswer: boolean
  blank?: BlankGradeDetail
}

export interface AnswerPayload {
  keys?: string[]
  blanks?: string[][]
  judge?: '正确' | '错误'
  text?: string
}

export function normalizeAnswer(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[，。；：、！？“”‘’（）【】《》]/g, '')
    .replace(/[\s\-_—–·.,;:!?"'()[\]{}/\\]/g, '')
    .trim()
}

export function isAutoGraded(type: Question['type']): boolean {
  return type === 'single' || type === 'multiple' || type === 'blank' || type === 'judge'
}

export function gradeChoice(
  question: Question,
  selected: string[],
  partialMultiple: boolean
): GradeResult {
  const selectedSet = new Set(selected)
  const answerSet = new Set(question.answers)
  const exact =
    selectedSet.size === answerSet.size && [...selectedSet].every((key) => answerSet.has(key))

  if (question.type === 'multiple' && partialMultiple && !exact) {
    const hasWrong = [...selectedSet].some((key) => !answerSet.has(key))
    if (hasWrong) {
      return { auto: true, correct: false, score: 0, missingAnswer: false }
    }
    if (selectedSet.size > 0 && selectedSet.size < answerSet.size) {
      return { auto: true, correct: false, score: 0.5, missingAnswer: false }
    }
  }
  return { auto: true, correct: exact, score: exact ? 1 : 0, missingAnswer: false }
}

export function gradeJudge(question: Question, value: '正确' | '错误' | null): GradeResult {
  if (!question.judgeAnswer || !value) {
    return { auto: true, correct: false, score: 0, missingAnswer: false }
  }
  const correct = value === question.judgeAnswer
  return { auto: true, correct, score: correct ? 1 : 0, missingAnswer: false }
}

export function gradeBlank(question: Question, values: string[][]): GradeResult {
  const groups = question.blankAnswers
  if (groups.length === 0) {
    return { auto: true, correct: false, score: 0, missingAnswer: true }
  }
  const results = groups.map((accepted, index) => {
    const input = normalizeAnswer(values[index]?.[0] ?? '')
    if (!input) return false
    return accepted.some((candidate) => normalizeAnswer(candidate) === input)
  })
  const correctCount = results.filter(Boolean).length
  return {
    auto: true,
    correct: correctCount === groups.length,
    score: correctCount / groups.length,
    missingAnswer: false,
    blank: { results, correctCount, total: groups.length }
  }
}

export function gradeQuestion(
  question: Question,
  answer: AnswerPayload,
  partialMultiple = false
): GradeResult {
  if (question.status === 'answer-missing') {
    return { auto: false, correct: null, score: 0, missingAnswer: true }
  }
  switch (question.type) {
    case 'single':
    case 'multiple':
      return gradeChoice(question, answer.keys ?? [], partialMultiple)
    case 'judge':
      return gradeJudge(question, answer.judge ?? null)
    case 'blank':
      return gradeBlank(question, answer.blanks ?? [])
    case 'short':
    case 'case':
    default:
      return { auto: false, correct: null, score: 0, missingAnswer: false }
  }
}

export function answerPayloadIsEmpty(answer: AnswerPayload | undefined): boolean {
  if (!answer) return true
  if (answer.keys && answer.keys.length > 0) return false
  if (answer.judge) return false
  if (answer.text && answer.text.trim()) return false
  if (answer.blanks && answer.blanks.some((group) => group.some((item) => item.trim()))) {
    return false
  }
  return true
}

export function formatCorrectAnswer(question: Question): string {
  if (question.type === 'single' || question.type === 'multiple') {
    const parts = question.answers.map((key) => {
      const option = question.options.find((item) => item.key === key)
      return option ? `${key}. ${option.text}` : key
    })
    return parts.join('；')
  }
  if (question.type === 'blank') {
    return question.blankAnswers
      .map((group, index) => `第 ${index + 1} 空：${group.join(' / ')}`)
      .join('\n')
  }
  if (question.type === 'judge') {
    return question.judgeAnswer ?? '无'
  }
  return question.referenceAnswer || '暂无参考答案'
}

export function blankInputsFromQuestion(question: Question): string[][] {
  return question.blankAnswers.map(() => [''])
}
