import { describe, expect, it } from 'vitest'
import { validateBank } from './schema'

function baseBank() {
  return {
    bankId: 'b1',
    subject: '测试',
    term: '2026',
    examBlueprint: {
      totalScore: 100,
      durationMinutes: 90,
      sections: [{ type: 'single', count: 2, scorePer: 50 }]
    },
    chapters: [{ no: 1, name: '第一章', weight: 100 }],
    questions: [
      {
        id: 'q1',
        type: 'single',
        chapter: 1,
        stem: '题目一',
        options: [
          { key: 'A', text: '甲' },
          { key: 'B', text: '乙' }
        ],
        answers: ['A']
      },
      {
        id: 'q2',
        type: 'judge',
        chapter: 1,
        stem: '题目二',
        judgeAnswer: '正确'
      }
    ]
  }
}

describe('validateBank', () => {
  it('接受结构完整的题库', () => {
    const result = validateBank(baseBank())
    expect(result.errors).toEqual([])
    expect(result.bank?.questions.length).toBe(2)
  })

  it('试卷分区合计与满分不一致时报错', () => {
    const bank = baseBank()
    bank.examBlueprint.sections[0].scorePer = 40
    const result = validateBank(bank)
    expect(result.errors.some((error) => error.path === '$.examBlueprint')).toBe(true)
  })

  it('题目 id 重复时报错', () => {
    const bank = baseBank()
    bank.questions[1].id = 'q1'
    const result = validateBank(bank)
    expect(result.errors.some((error) => error.message.includes('重复'))).toBe(true)
  })

  it('选择题答案不在选项内时报错', () => {
    const bank = baseBank()
    bank.questions[0].answers = ['D']
    const result = validateBank(bank)
    expect(result.errors.some((error) => error.message.includes('不在选项中'))).toBe(true)
  })
})
