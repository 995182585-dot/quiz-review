import { describe, expect, it } from 'vitest'
import {
  buildDeckFromBank,
  describeNextAt,
  isDue,
  maskKeywords,
  nextReviewAt,
  parseDeck,
  splitByKeywords,
  summarizeDeck
} from './recite'
import type { Bank, Question } from './schema'
import type { ReciteRecord } from './storage'

function makeQuestion(patch: Partial<Question>): Question {
  return {
    id: 'q1',
    type: 'single',
    chapter: 1,
    tags: [],
    stem: '题干',
    options: [],
    answers: [],
    answerSource: 'explicit',
    blankAnswers: [],
    judgeAnswer: null,
    referenceAnswer: '',
    explanation: '',
    images: [],
    difficulty: 1,
    status: 'ok',
    source: { doc: 'doc', section: 'section', paraIndex: 1 },
    ...patch
  }
}

function makeBank(questions: Question[]): Bank {
  return {
    bankId: 'demo-bank',
    subject: '演示学科',
    term: '2026-2027-1',
    version: '1.0.0',
    updatedAt: '2026-12-30',
    examBlueprint: { totalScore: 100, durationMinutes: 90, sections: [] },
    chapters: [{ no: 1, name: '第一章', weight: 100 }],
    questions
  }
}

describe('maskKeywords', () => {
  it('每个关键词最多遮两处', () => {
    const text = '主键是唯一的，主键不能为空，主键要稳定。'
    expect(maskKeywords(text, ['主键'])).toBe('____是唯一的，____不能为空，主键要稳定。')
  })

  it('没有关键词时原样返回', () => {
    expect(maskKeywords('数据库是数据的集合', [])).toBe('数据库是数据的集合')
  })

  it('长关键词优先处理，避免被短词拆开', () => {
    const text = '候选码是不含多余属性的超键'
    expect(maskKeywords(text, ['超键', '候选码'])).toBe('____是不含多余属性的____')
  })
})

describe('splitByKeywords', () => {
  it('标记出关键词片段', () => {
    const parts = splitByKeywords('主键非空且唯一', ['主键'])
    expect(parts).toEqual([
      { text: '主键', keyword: true },
      { text: '非空且唯一', keyword: false }
    ])
  })
})

describe('间隔复习', () => {
  const now = Date.UTC(2026, 11, 30)

  it('按自评结果给出下次复习时间', () => {
    expect(nextReviewAt('unknown', now) - now).toBe(24 * 60 * 60 * 1000)
    expect(nextReviewAt('vague', now) - now).toBe(3 * 24 * 60 * 60 * 1000)
    expect(nextReviewAt('mastered', now) - now).toBe(7 * 24 * 60 * 60 * 1000)
  })

  it('没背过的卡片算到期', () => {
    expect(isDue(undefined, now)).toBe(true)
    const record: ReciteRecord = {
      cardId: 'c1',
      bankId: 'demo-bank',
      chapter: 1,
      level: 'vague',
      reviewCount: 1,
      lastAt: now,
      nextAt: now + 3 * 24 * 60 * 60 * 1000
    }
    expect(isDue(record, now)).toBe(false)
    expect(describeNextAt(record, now)).toBe('3 天后复习')
  })
})

describe('buildDeckFromBank', () => {
  it('选择题、判断题、主观题都能生成卡片', () => {
    const deck = buildDeckFromBank(
      makeBank([
        makeQuestion({
          id: 'q-single',
          type: 'single',
          stem: '默认路由的写法是？',
          options: [
            { key: 'A', text: '0.0.0.0/0' },
            { key: 'B', text: '255.255.255.255' }
          ],
          answers: ['A'],
          tags: ['静态路由']
        }),
        makeQuestion({ id: 'q-judge', type: 'judge', stem: 'VLAN 可以隔离广播域。', judgeAnswer: '正确' }),
        makeQuestion({
          id: 'q-short',
          type: 'short',
          stem: '简述 VLAN 的作用。',
          referenceAnswer: '隔离广播域\n提高安全性'
        }),
        makeQuestion({ id: 'q-empty', type: 'short', referenceAnswer: '' })
      ])
    )
    expect(deck.cards).toHaveLength(3)
    const single = deck.cards.find((card) => card.id === 'demo-bank:q:q-single')
    expect(single?.back[0]).toBe('答案：A. 0.0.0.0/0')
    expect(single?.keywords).toEqual(['0.0.0.0/0'])
    const short = deck.cards.find((card) => card.id === 'demo-bank:q:q-short')
    expect(short?.back).toEqual(['隔离广播域', '提高安全性'])
    expect(short?.keywords).toEqual([])
    expect(deck.chapters).toEqual([{ no: 1, name: '第一章' }])
  })
})

describe('parseDeck', () => {
  it('解析讲义卡片并保留章节名', () => {
    const deck = parseDeck({
      source: '大纲',
      chapters: [{ no: 1, name: '数据库基础' }],
      cards: [
        { id: 'db:1', chapter: 1, section: '概览', front: '什么是数据库？', back: ['数据的集合'], keywords: ['数据库'] },
        { id: 'db:1', chapter: 1, section: '重复', front: '重复卡片', back: ['x'] },
        { id: 'db:2', chapter: 1, section: '缺答案', front: '只有正面', back: [] }
      ]
    })
    expect(deck?.cards).toHaveLength(1)
    expect(deck?.chapters).toEqual([{ no: 1, name: '数据库基础' }])
    expect(parseDeck({ cards: [] })).toBeNull()
  })
})

describe('summarizeDeck', () => {
  it('统计已掌握与到期数量', () => {
    const now = Date.UTC(2026, 11, 30)
    const cards = [
      { id: 'c1', chapter: 1, section: '', front: 'a', back: ['a'], keywords: [] },
      { id: 'c2', chapter: 1, section: '', front: 'b', back: ['b'], keywords: [] }
    ]
    const records = new Map<string, ReciteRecord>([
      [
        'c1',
        {
          cardId: 'c1',
          bankId: 'demo-bank',
          chapter: 1,
          level: 'mastered',
          reviewCount: 2,
          lastAt: now,
          nextAt: now + 7 * 24 * 60 * 60 * 1000
        }
      ]
    ])
    expect(summarizeDeck(cards, records, now)).toEqual({
      total: 2,
      memorized: 1,
      studied: 1,
      due: 1
    })
  })
})
