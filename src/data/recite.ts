import type { Bank, Question } from './schema'
import { TYPE_LABELS } from './schema'
import {
  putReciteRecord,
  type ReciteLevel,
  type ReciteRecord
} from './storage'

export interface ReciteCard {
  id: string
  chapter: number
  section: string
  front: string
  back: string[]
  keywords: string[]
}

export interface ReciteChapter {
  no: number
  name: string
}

export interface ReciteDeck {
  source: string
  chapters: ReciteChapter[]
  cards: ReciteCard[]
}

/** 各学科背诵视图 */
export const RECITE_MODES = ['flash', 'cloze', 'mask'] as const
export type ReciteMode = (typeof RECITE_MODES)[number]

export const RECITE_MODE_LABELS: Record<ReciteMode, string> = {
  flash: '闪卡',
  cloze: '挖空',
  mask: '遮罩速览'
}

export const RECITE_LEVELS: ReciteLevel[] = ['unknown', 'vague', 'mastered']

export const RECITE_LEVEL_LABELS: Record<ReciteLevel, string> = {
  unknown: '没记住',
  vague: '模糊',
  mastered: '记住'
}

const base = import.meta.env.BASE_URL.replace(/\/$/, '')
const DAY = 24 * 60 * 60 * 1000

/** 简单间隔重复：没记住 → 明天，模糊 → 3 天后，记住 → 7 天后。 */
export const RECITE_INTERVALS: Record<ReciteLevel, number> = {
  unknown: 1,
  vague: 3,
  mastered: 7
}

export function nextReviewAt(level: ReciteLevel, now = Date.now()): number {
  return now + RECITE_INTERVALS[level] * DAY
}

export function isDue(record: ReciteRecord | undefined, now = Date.now()): boolean {
  return !record || record.nextAt <= now
}

export function describeNextAt(record: ReciteRecord | undefined, now = Date.now()): string {
  if (!record) return '还没背过'
  const days = Math.ceil((record.nextAt - now) / DAY)
  if (days <= 0) return '今天该复习'
  if (days === 1) return '明天复习'
  return `${days} 天后复习`
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
}

/** 解析 public/banks/notes/<bankId>.json */
export function parseDeck(raw: unknown): ReciteDeck | null {
  if (typeof raw !== 'object' || raw === null) return null
  const record = raw as Record<string, unknown>
  const rawCards = Array.isArray(record.cards) ? record.cards : []
  const cards: ReciteCard[] = []
  const seen = new Set<string>()
  for (const item of rawCards) {
    if (typeof item !== 'object' || item === null) continue
    const row = item as Record<string, unknown>
    const id = typeof row.id === 'string' ? row.id.trim() : ''
    const front = typeof row.front === 'string' ? row.front.trim() : ''
    const back = asStringArray(row.back)
    if (!id || !front || back.length === 0 || seen.has(id)) continue
    seen.add(id)
    cards.push({
      id,
      chapter: typeof row.chapter === 'number' ? row.chapter : 1,
      section: typeof row.section === 'string' ? row.section : '',
      front,
      back,
      keywords: asStringArray(row.keywords)
    })
  }
  if (cards.length === 0) return null

  const chapters: ReciteChapter[] = []
  const rawChapters = Array.isArray(record.chapters) ? record.chapters : []
  for (const item of rawChapters) {
    if (typeof item !== 'object' || item === null) continue
    const row = item as Record<string, unknown>
    const no = typeof row.no === 'number' ? row.no : 0
    if (no <= 0 || chapters.some((chapter) => chapter.no === no)) continue
    chapters.push({ no, name: typeof row.name === 'string' ? row.name : `第 ${no} 章` })
  }
  if (chapters.length === 0) {
    const numbers = [...new Set(cards.map((card) => card.chapter))].sort((a, b) => a - b)
    for (const no of numbers) chapters.push({ no, name: `第 ${no} 章` })
  }

  return {
    source: typeof record.source === 'string' ? record.source : '背诵卡片',
    chapters,
    cards
  }
}

function answerLines(question: Question): string[] {
  switch (question.type) {
    case 'single':
    case 'multiple': {
      const picked = question.answers.map((key) => {
        const option = question.options.find((item) => item.key === key)
        return option ? `${key}. ${option.text}` : key
      })
      return picked.length > 0 ? [`答案：${picked.join('；')}`] : []
    }
    case 'judge':
      return question.judgeAnswer ? [`答案：${question.judgeAnswer}`] : []
    case 'blank':
      return question.blankAnswers.length > 0
        ? [`答案：${question.blankAnswers.map((group) => group.join(' / ')).join('；')}`]
        : []
    default:
      return question.referenceAnswer
        .split(/\n+/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0)
  }
}

/** 题目卡片的挖空词：选择题遮住正确选项文字，其他题目用答案里出现的标签。 */
function derivedKeywords(question: Question, backText: string): string[] {
  if (question.type === 'single' || question.type === 'multiple') {
    const texts = question.answers
      .map((key) => question.options.find((option) => option.key === key)?.text ?? '')
      .filter((text) => text.length >= 2 && text.length <= 24)
    if (texts.length > 0) return texts.slice(0, 2)
  }
  return question.tags.filter((tag) => tag.length >= 2 && backText.includes(tag)).slice(0, 2)
}

/** 没有大纲讲义时，用题目本身生成背诵卡片。 */
export function buildDeckFromBank(bank: Bank): ReciteDeck {
  const cards: ReciteCard[] = []
  for (const question of bank.questions) {
    const back = answerLines(question)
    if (back.length === 0) continue
    const explanation = question.explanation.trim()
    if (explanation && back.join('').length < 80) back.push(`解析：${explanation}`)
    cards.push({
      id: `${bank.bankId}:q:${question.id}`,
      chapter: question.chapter,
      section: TYPE_LABELS[question.type],
      front: question.stem,
      back,
      keywords: derivedKeywords(question, back.join('\n'))
    })
  }
  return {
    source: '按题库题目自动生成',
    chapters: bank.chapters.map((chapter) => ({ no: chapter.no, name: chapter.name })),
    cards
  }
}

const deckCache = new Map<string, ReciteDeck>()

async function fetchDeck(bankId: string): Promise<ReciteDeck | null> {
  try {
    const response = await fetch(`${base}/banks/notes/${bankId}.json`, { cache: 'no-cache' })
    if (!response.ok) return null
    return parseDeck(await response.json())
  } catch {
    return null
  }
}

export async function loadReciteDeck(bank: Bank): Promise<ReciteDeck> {
  const cached = deckCache.get(bank.bankId)
  if (cached) return cached
  const deck = (await fetchDeck(bank.bankId)) ?? buildDeckFromBank(bank)
  deckCache.set(bank.bankId, deck)
  return deck
}

export async function saveReciteGrade(
  bankId: string,
  card: ReciteCard,
  level: ReciteLevel,
  previous: ReciteRecord | undefined
): Promise<ReciteRecord> {
  const now = Date.now()
  const record: ReciteRecord = {
    cardId: card.id,
    bankId,
    chapter: card.chapter,
    level,
    reviewCount: (previous?.reviewCount ?? 0) + 1,
    lastAt: now,
    nextAt: nextReviewAt(level, now)
  }
  await putReciteRecord(record)
  return record
}

export interface ReciteSummary {
  total: number
  memorized: number
  studied: number
  due: number
}

export function summarizeDeck(
  cards: ReciteCard[],
  records: Map<string, ReciteRecord>,
  now = Date.now()
): ReciteSummary {
  let memorized = 0
  let studied = 0
  let due = 0
  for (const card of cards) {
    const record = records.get(card.id)
    if (record) {
      studied += 1
      if (record.level === 'mastered') memorized += 1
    }
    if (isDue(record, now)) due += 1
  }
  return { total: cards.length, memorized, studied, due }
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function replaceLimited(text: string, keyword: string, limit: number): string {
  let used = 0
  return text.replace(new RegExp(escapeRegExp(keyword), 'g'), (match) => {
    if (used >= limit) return match
    used += 1
    return '____'
  })
}

/** 把关键词替换成空格线；每个词最多遮 2 处，避免整段都是空。 */
export function maskKeywords(text: string, keywords: string[], limit = 2): string {
  let result = text
  for (const keyword of [...keywords].sort((a, b) => b.length - a.length)) {
    if (keyword.length < 2) continue
    result = replaceLimited(result, keyword, limit)
  }
  return result
}

export function countMasks(text: string): number {
  return (text.match(/____/g) ?? []).length
}

export function splitByKeywords(
  text: string,
  keywords: string[]
): { text: string; keyword: boolean }[] {
  const valid = keywords.filter((keyword) => keyword.length >= 2 && text.includes(keyword))
  if (valid.length === 0) return [{ text, keyword: false }]
  const pattern = valid
    .sort((a, b) => b.length - a.length)
    .map((keyword) => escapeRegExp(keyword))
    .join('|')
  const parts: { text: string; keyword: boolean }[] = []
  let last = 0
  for (const match of text.matchAll(new RegExp(pattern, 'g'))) {
    const start = match.index ?? 0
    if (start > last) parts.push({ text: text.slice(last, start), keyword: false })
    parts.push({ text: match[0], keyword: true })
    last = start + match[0].length
  }
  if (last < text.length) parts.push({ text: text.slice(last), keyword: false })
  return parts
}
