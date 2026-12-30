import { describe, expect, it } from 'vitest'
import { computeStats, percent } from './stats'
import type { QuestionStat } from './storage'

function makeStat(patch: Partial<QuestionStat>): QuestionStat {
  return {
    key: 'b::q',
    bankId: 'b',
    questionId: 'q',
    chapter: 1,
    type: 'single',
    attempts: 0,
    correct: 0,
    wrong: 0,
    lastAt: Date.now(),
    lastCorrect: false,
    wrongActive: false,
    wrongStreak: 0,
    favorite: false,
    unknown: false,
    ...patch
  }
}

describe('computeStats', () => {
  const chapters = [
    { no: 1, name: '第一章', weight: 50 },
    { no: 2, name: '第二章', weight: 50 }
  ]

  it('汇总作答、正确率、错题与收藏', () => {
    const stats = [
      makeStat({ questionId: 'q1', attempts: 4, correct: 3, wrongActive: true, favorite: true }),
      makeStat({ questionId: 'q2', chapter: 2, type: 'judge', attempts: 2, correct: 2 })
    ]
    const summary = computeStats(stats, chapters)
    expect(summary.attempts).toBe(6)
    expect(summary.correct).toBe(5)
    expect(summary.accuracy).toBeCloseTo(5 / 6)
    expect(summary.wrongActive).toBe(1)
    expect(summary.favorites).toBe(1)
    expect(summary.byType.single.accuracy).toBe(0.75)
    expect(summary.byType.judge.accuracy).toBe(1)
    expect(summary.byChapter.find((chapter) => chapter.no === 2)?.attempts).toBe(2)
  })

  it('近 7 天固定返回 7 个数据点', () => {
    const summary = computeStats([], chapters)
    expect(summary.last7).toHaveLength(7)
    expect(summary.accuracy).toBe(0)
  })

  it('percent 四舍五入', () => {
    expect(percent(0.756)).toBe('76%')
    expect(percent(1)).toBe('100%')
  })
})
