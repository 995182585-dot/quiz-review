import { describe, expect, it } from 'vitest'
import {
  gradeBlank,
  gradeChoice,
  gradeJudge,
  gradeQuestion,
  normalizeAnswer
} from './judge'
import type { Question } from './schema'

function makeQuestion(patch: Partial<Question>): Question {
  return {
    id: 'q1',
    type: 'single',
    chapter: 1,
    tags: [],
    stem: '题干',
    options: [
      { key: 'A', text: '甲' },
      { key: 'B', text: '乙' },
      { key: 'C', text: '丙' },
      { key: 'D', text: '丁' }
    ],
    answers: ['B'],
    answerSource: 'color',
    blankAnswers: [],
    judgeAnswer: null,
    referenceAnswer: '',
    explanation: '',
    images: [],
    difficulty: 1,
    status: 'ok',
    source: { doc: 'test', section: 'test', paraIndex: 0 },
    ...patch
  }
}

describe('normalizeAnswer', () => {
  it('忽略大小写、全角、空格与中文标点', () => {
    expect(normalizeAnswer(' ＯＳＰＦ， ')).toBe('ospf')
    expect(normalizeAnswer('Router-ID')).toBe('routerid')
    expect(normalizeAnswer('IP 地址。')).toBe('ip地址')
  })
})

describe('gradeChoice 单选', () => {
  const question = makeQuestion({ type: 'single', answers: ['B'] })

  it('选对得分', () => {
    expect(gradeChoice(question, ['B'], false)).toMatchObject({ correct: true, score: 1 })
  })
  it('选错不得分', () => {
    expect(gradeChoice(question, ['A'], false)).toMatchObject({ correct: false, score: 0 })
  })
  it('未作答不得分', () => {
    expect(gradeChoice(question, [], false)).toMatchObject({ correct: false, score: 0 })
  })
})

describe('gradeChoice 多选', () => {
  const question = makeQuestion({ type: 'multiple', answers: ['A', 'C'] })

  it('完全正确得分', () => {
    expect(gradeChoice(question, ['C', 'A'], false)).toMatchObject({ correct: true, score: 1 })
  })
  it('默认漏选不得分', () => {
    expect(gradeChoice(question, ['A'], false)).toMatchObject({ correct: false, score: 0 })
  })
  it('开启漏选计半分时，漏选得 0.5', () => {
    expect(gradeChoice(question, ['A'], true)).toMatchObject({ correct: false, score: 0.5 })
  })
  it('开启漏选计半分时，错选仍为 0', () => {
    expect(gradeChoice(question, ['A', 'B'], true)).toMatchObject({ correct: false, score: 0 })
  })
})

describe('gradeJudge 判断', () => {
  const question = makeQuestion({ type: 'judge', answers: ['正确'], judgeAnswer: '正确' })

  it('判断正确', () => {
    expect(gradeJudge(question, '正确')).toMatchObject({ correct: true, score: 1 })
  })
  it('判断错误', () => {
    expect(gradeJudge(question, '错误')).toMatchObject({ correct: false, score: 0 })
  })
  it('未作答', () => {
    expect(gradeJudge(question, null)).toMatchObject({ correct: false, score: 0 })
  })
})

describe('gradeBlank 填空', () => {
  const question = makeQuestion({
    type: 'blank',
    answers: [],
    blankAnswers: [['OSPF'], ['80', '八十']]
  })

  it('逐空独立判分并忽略大小写', () => {
    const grade = gradeBlank(question, [['ospf'], ['80']])
    expect(grade.correct).toBe(true)
    expect(grade.blank).toMatchObject({ correctCount: 2, total: 2 })
  })
  it('同义答案任一命中即正确', () => {
    const grade = gradeBlank(question, [['OSPF'], ['八十']])
    expect(grade.correct).toBe(true)
  })
  it('部分正确按比例给分', () => {
    const grade = gradeBlank(question, [['RIP'], ['80']])
    expect(grade.correct).toBe(false)
    expect(grade.score).toBe(0.5)
    expect(grade.blank?.results).toEqual([false, true])
  })
})

describe('gradeQuestion 主观题与缺答案', () => {
  it('简答题不自动判分', () => {
    const grade = gradeQuestion(makeQuestion({ type: 'short', answers: [] }), { text: '作答' })
    expect(grade.auto).toBe(false)
    expect(grade.correct).toBeNull()
  })
  it('answer-missing 标记为缺答案', () => {
    const grade = gradeQuestion(
      makeQuestion({ type: 'case', answers: [], status: 'answer-missing' }),
      {}
    )
    expect(grade.missingAnswer).toBe(true)
  })
})
