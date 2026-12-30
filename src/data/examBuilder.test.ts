import { describe, expect, it } from 'vitest'
import { buildExam, gradeExam } from './examBuilder'
import type { AnswerPayload } from './judge'
import type { Bank, Question, QuestionType } from './schema'

function makeQuestion(type: QuestionType, index: number): Question {
  const common = {
    id: `${type}-${index}`,
    type,
    chapter: (index % 6) + 1,
    tags: [],
    stem: `${type} 题目 ${index}`,
    options: [] as Question['options'],
    answers: [] as string[],
    answerSource: 'explicit' as const,
    blankAnswers: [] as string[][],
    judgeAnswer: null as Question['judgeAnswer'],
    referenceAnswer: '',
    explanation: '',
    images: [] as string[],
    difficulty: 2,
    status: 'ok' as const,
    source: { doc: 'test', section: 'test', paraIndex: index }
  }
  if (type === 'single' || type === 'multiple') {
    return {
      ...common,
      options: [
        { key: 'A', text: '甲' },
        { key: 'B', text: '乙' },
        { key: 'C', text: '丙' },
        { key: 'D', text: '丁' }
      ],
      answers: type === 'single' ? ['A'] : ['A', 'B']
    }
  }
  if (type === 'blank') return { ...common, blankAnswers: [['80']] }
  if (type === 'judge') return { ...common, answers: ['正确'], judgeAnswer: '正确' }
  return { ...common, referenceAnswer: '参考答案' }
}

function makeBank(): Bank {
  const counts: Record<QuestionType, number> = {
    single: 15,
    multiple: 0,
    blank: 10,
    judge: 10,
    short: 6,
    case: 2
  }
  const questions = (Object.keys(counts) as QuestionType[]).flatMap((type) =>
    Array.from({ length: counts[type] }, (_, index) => makeQuestion(type, index + 1))
  )
  return {
    bankId: 'test-bank',
    subject: '测试学科',
    term: '2026-2027-1',
    version: '1.0.0',
    updatedAt: '2026-11-20',
    examBlueprint: {
      totalScore: 100,
      durationMinutes: 90,
      sections: [
        { type: 'single', count: 15, scorePer: 2 },
        { type: 'blank', count: 10, scorePer: 1 },
        { type: 'judge', count: 10, scorePer: 1 },
        { type: 'short', count: 6, scorePer: 6 },
        { type: 'case', count: 2, scorePer: 7 }
      ]
    },
    chapters: Array.from({ length: 6 }, (_, index) => ({
      no: index + 1,
      name: `第 ${index + 1} 章`,
      weight: 16
    })),
    questions
  }
}

describe('buildExam', () => {
  it('按蓝图组卷且满分合计 100', () => {
    const paper = buildExam(makeBank())
    expect(paper.totalScore).toBe(100)
    expect(paper.durationMinutes).toBe(90)
    expect(paper.sections.map((section) => section.questions.length)).toEqual([15, 10, 10, 6, 2])
  })

  it('组卷排除重复题', () => {
    const bank = makeBank()
    const duplicate = makeQuestion('single', 99)
    duplicate.status = 'duplicate'
    duplicate.duplicateOf = 'single-1'
    bank.questions.push(duplicate)
    const paper = buildExam(bank)
    const ids = paper.sections.flatMap((section) => section.questions.map((question) => question.id))
    expect(ids).not.toContain('single-99')
  })
})

describe('gradeExam', () => {
  it('客观题全对 + 主观题自评掌握，总分 100', () => {
    const bank = makeBank()
    const paper = buildExam(bank)
    const answers: Record<string, AnswerPayload> = {}
    const selfEval: Record<string, 'mastered'> = {}
    for (const section of paper.sections) {
      for (const question of section.questions) {
        if (question.type === 'single') answers[question.id] = { keys: ['A'] }
        else if (question.type === 'blank') answers[question.id] = { blanks: [['80']] }
        else if (question.type === 'judge') answers[question.id] = { judge: '正确' }
        else selfEval[question.id] = 'mastered'
      }
    }
    const grade = gradeExam(paper, answers, selfEval, false)
    expect(grade.maxScore).toBe(100)
    expect(grade.autoScore).toBe(50)
    expect(grade.subjectiveScore).toBe(50)
    expect(grade.totalScore).toBe(100)
  })

  it('主观题自评模糊得一半分，不会得 0 分以外的负分', () => {
    const bank = makeBank()
    const paper = buildExam(bank)
    const selfEval = Object.fromEntries(
      paper.sections
        .flatMap((section) => section.questions)
        .filter((question) => question.type === 'short' || question.type === 'case')
        .map((question) => [question.id, 'vague' as const])
    )
    const grade = gradeExam(paper, {}, selfEval, false)
    expect(grade.subjectiveScore).toBe(25)
    expect(grade.totalScore).toBe(25)
  })
})
