import { QUESTION_TYPES, type ChapterMeta, type QuestionType } from './schema'
import type { QuestionStat } from './storage'

export interface TypeStat {
  attempts: number
  correct: number
  accuracy: number
}

export interface ChapterStat extends ChapterMeta {
  attempts: number
  correct: number
  accuracy: number
}

export interface DayStat {
  date: string
  label: string
  count: number
}

export interface StatsSummary {
  attempts: number
  correct: number
  accuracy: number
  wrongActive: number
  favorites: number
  unknown: number
  byType: Record<QuestionType, TypeStat>
  byChapter: ChapterStat[]
  last7: DayStat[]
}

function emptyTypeStat(): Record<QuestionType, TypeStat> {
  const record = {} as Record<QuestionType, TypeStat>
  for (const type of QUESTION_TYPES) record[type] = { attempts: 0, correct: 0, accuracy: 0 }
  return record
}

function ratio(correct: number, attempts: number): number {
  return attempts > 0 ? correct / attempts : 0
}

function localDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function computeStats(stats: QuestionStat[], chapters: ChapterMeta[]): StatsSummary {
  const byType = emptyTypeStat()
  const byChapterMap = new Map<number, ChapterStat>()
  for (const chapter of chapters) {
    byChapterMap.set(chapter.no, { ...chapter, attempts: 0, correct: 0, accuracy: 0 })
  }

  let attempts = 0
  let correct = 0
  let wrongActive = 0
  let favorites = 0
  let unknown = 0

  for (const stat of stats) {
    attempts += stat.attempts
    correct += stat.correct
    if (stat.wrongActive) wrongActive += 1
    if (stat.favorite) favorites += 1
    if (stat.unknown) unknown += 1

    byType[stat.type].attempts += stat.attempts
    byType[stat.type].correct += stat.correct

    let chapter = byChapterMap.get(stat.chapter)
    if (!chapter) {
      chapter = {
        no: stat.chapter,
        name: `第 ${stat.chapter} 章`,
        weight: 0,
        attempts: 0,
        correct: 0,
        accuracy: 0
      }
      byChapterMap.set(stat.chapter, chapter)
    }
    chapter.attempts += stat.attempts
    chapter.correct += stat.correct
  }

  for (const type of QUESTION_TYPES) {
    byType[type].accuracy = ratio(byType[type].correct, byType[type].attempts)
  }

  const byChapter = [...byChapterMap.values()]
    .map((chapter) => ({
      ...chapter,
      accuracy: ratio(chapter.correct, chapter.attempts)
    }))
    .sort((a, b) => a.no - b.no)

  const dayMap = new Map<string, number>()
  const today = new Date()
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date(today)
    date.setDate(today.getDate() - offset)
    dayMap.set(localDateKey(date), 0)
  }
  for (const stat of stats) {
    if (!stat.lastAt) continue
    const key = localDateKey(new Date(stat.lastAt))
    if (dayMap.has(key)) dayMap.set(key, (dayMap.get(key) ?? 0) + stat.attempts)
  }
  const last7: DayStat[] = [...dayMap.entries()].map(([date, count]) => ({
    date,
    label: date.slice(5).replace('-', '/'),
    count
  }))

  return {
    attempts,
    correct,
    accuracy: ratio(correct, attempts),
    wrongActive,
    favorites,
    unknown,
    byType,
    byChapter,
    last7
  }
}

export function percent(value: number): string {
  return `${Math.round(value * 100)}%`
}
