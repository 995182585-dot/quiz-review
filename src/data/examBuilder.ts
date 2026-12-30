import type { Bank, Question, QuestionType } from './schema'
import { gradeQuestion, type AnswerPayload, type GradeResult } from './judge'
import type { SelfEval } from './storage'

export interface BuiltExamSection {
  type: QuestionType
  scorePer: number
  questions: Question[]
}

export interface BuiltExam {
  bankId: string
  sections: BuiltExamSection[]
  totalScore: number
  durationMinutes: number
  generatedAt: number
}

export interface ExamSectionScore {
  type: QuestionType
  scorePer: number
  maxScore: number
  earned: number
  questions: Question[]
}

export interface ExamGrade {
  autoScore: number
  subjectiveScore: number
  totalScore: number
  maxScore: number
  sections: ExamSectionScore[]
  results: Record<string, GradeResult>
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function usablePool(bank: Bank, type: QuestionType): Question[] {
  const pool = bank.questions.filter((question) => {
    if (question.type !== type) return false
    if (question.status === 'duplicate') return false
    return true
  })
  return shuffle(pool).sort((a, b) => {
    const score = (question: Question) => {
      let value = 0
      if (question.status === 'ok') value += 4
      if (question.status === 'need-review') value += 2
      if (question.status === 'answer-missing') value -= 6
      if (question.referenceAnswer.trim()) value += 2
      return value
    }
    return score(b) - score(a)
  })
}

export function buildExam(bank: Bank): BuiltExam {
  const sections: BuiltExamSection[] = []
  for (const blueprint of bank.examBlueprint.sections) {
    const pool = usablePool(bank, blueprint.type)
    const questions = pool.slice(0, Math.min(blueprint.count, pool.length))
    if (questions.length > 0) {
      sections.push({
        type: blueprint.type,
        scorePer: blueprint.scorePer,
        questions
      })
    }
  }
  const totalScore = sections.reduce(
    (sum, section) => sum + section.questions.length * section.scorePer,
    0
  )
  return {
    bankId: bank.bankId,
    sections,
    totalScore,
    durationMinutes: bank.examBlueprint.durationMinutes || 90,
    generatedAt: Date.now()
  }
}

export function gradeExam(
  paper: BuiltExam,
  answers: Record<string, AnswerPayload>,
  selfEval: Record<string, SelfEval>,
  partialMultiple: boolean
): ExamGrade {
  const results: Record<string, GradeResult> = {}
  const sections: ExamSectionScore[] = []
  let autoScore = 0
  let subjectiveScore = 0
  let maxScore = 0

  for (const section of paper.sections) {
    let earned = 0
    for (const question of section.questions) {
      const answer = answers[question.id] ?? {}
      const grade = gradeQuestion(question, answer, partialMultiple)
      results[question.id] = grade
      maxScore += section.scorePer
      if (grade.auto) {
        const value = grade.score * section.scorePer
        earned += value
        autoScore += value
      } else {
        const evaluation = selfEval[question.id]
        const value =
          evaluation === 'mastered'
            ? section.scorePer
            : evaluation === 'vague'
              ? section.scorePer / 2
              : 0
        earned += value
        subjectiveScore += value
      }
    }
    sections.push({
      type: section.type,
      scorePer: section.scorePer,
      maxScore: section.questions.length * section.scorePer,
      earned,
      questions: section.questions
    })
  }

  return {
    autoScore,
    subjectiveScore,
    totalScore: autoScore + subjectiveScore,
    maxScore,
    sections,
    results
  }
}

export function scoreLabel(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}
