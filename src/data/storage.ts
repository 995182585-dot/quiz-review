import Dexie, { type Table } from 'dexie'
import type { Bank, Question, QuestionType } from './schema'

export type ThemeMode = 'system' | 'light' | 'dark'

export interface AppSettings {
  id: 'app'
  fontSize: number
  theme: ThemeMode
  swipe: boolean
  partialMultiple: boolean
  wrongThreshold: number
  onlyReview: boolean
}

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'app',
  fontSize: 16,
  theme: 'system',
  swipe: true,
  partialMultiple: false,
  wrongThreshold: 2,
  onlyReview: false
}

export interface QuestionStat {
  key: string
  bankId: string
  questionId: string
  chapter: number
  type: QuestionType
  attempts: number
  correct: number
  wrong: number
  lastAt: number
  lastCorrect: boolean
  wrongActive: boolean
  wrongStreak: number
  favorite: boolean
  unknown: boolean
}

export interface ImportedBankRecord {
  bankId: string
  subject: string
  term: string
  color: string
  questionCount: number
  bank: Bank
  importedAt: number
}

export interface OverrideRecord {
  key: string
  bankId: string
  questionId: string
  patch: Partial<Question>
  updatedAt: number
}

export interface StoredAnswer {
  keys?: string[]
  blanks?: string[][]
  judge?: '正确' | '错误'
  text?: string
}

export type SelfEval = 'mastered' | 'vague' | 'none'

export type ReciteLevel = 'unknown' | 'vague' | 'mastered'

export interface ReciteRecord {
  cardId: string
  bankId: string
  chapter: number
  level: ReciteLevel
  reviewCount: number
  lastAt: number
  nextAt: number
}

export interface ExamSectionRecord {
  type: QuestionType
  scorePer: number
  questionIds: string[]
}

export interface ExamPaperRecord {
  sections: ExamSectionRecord[]
  totalScore: number
  durationMinutes: number
}

export interface ExamRecord {
  id?: number
  bankId: string
  paper: ExamPaperRecord
  answers: Record<string, StoredAnswer>
  selfEval: Record<string, SelfEval>
  startedAt: number
  submittedAt?: number
  autoScore?: number
  subjectiveScore?: number
  totalScore?: number
  durationSec?: number
}

export interface LastPractice {
  bankId: string
  mode: string
  ids: string[]
  index: number
  updatedAt: number
}

export interface ProgressBackup {
  version: 1
  exportedAt: number
  settings: AppSettings
  stats: QuestionStat[]
  exams: ExamRecord[]
  importedBanks: ImportedBankRecord[]
  overrides: OverrideRecord[]
  recite?: ReciteRecord[]
}

class ReviewDatabase extends Dexie {
  settings!: Table<AppSettings, string>
  questionStats!: Table<QuestionStat, string>
  exams!: Table<ExamRecord, number>
  importedBanks!: Table<ImportedBankRecord, string>
  overrides!: Table<OverrideRecord, string>
  reciteRecords!: Table<ReciteRecord, string>

  constructor() {
    super('network-interconnect-review')
    this.version(1).stores({
      settings: 'id',
      questionStats: 'key, bankId, wrongActive, favorite, lastAt',
      exams: '++id, bankId, submittedAt',
      importedBanks: 'bankId',
      overrides: 'key, bankId'
    })
    this.version(2).stores({
      reciteRecords: 'cardId, bankId, chapter, nextAt'
    })
  }
}

export const db = new ReviewDatabase()

export function statKey(bankId: string, questionId: string): string {
  return `${bankId}::${questionId}`
}

export async function loadSettings(): Promise<AppSettings> {
  const stored = await db.settings.get('app')
  return { ...DEFAULT_SETTINGS, ...(stored ?? {}) }
}

export async function saveSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const current = await loadSettings()
  const next: AppSettings = { ...current, ...patch, id: 'app' }
  await db.settings.put(next)
  return next
}

export async function getStat(bankId: string, questionId: string): Promise<QuestionStat | undefined> {
  return db.questionStats.get(statKey(bankId, questionId))
}

export async function getBankStats(bankId: string): Promise<QuestionStat[]> {
  return db.questionStats.where('bankId').equals(bankId).toArray()
}

interface RecordOptions {
  wrongThreshold: number
  countAccuracy?: boolean
}

export async function recordAnswer(
  bankId: string,
  question: Question,
  correct: boolean,
  options: RecordOptions
): Promise<QuestionStat> {
  const key = statKey(bankId, question.id)
  const previous = await db.questionStats.get(key)
  const countAccuracy = options.countAccuracy !== false
  const base: QuestionStat =
    previous ??
    ({
      key,
      bankId,
      questionId: question.id,
      chapter: question.chapter,
      type: question.type,
      attempts: 0,
      correct: 0,
      wrong: 0,
      lastAt: 0,
      lastCorrect: false,
      wrongActive: false,
      wrongStreak: 0,
      favorite: false,
      unknown: false
    } satisfies QuestionStat)

  const attempts = countAccuracy ? base.attempts + 1 : base.attempts
  const correctCount = countAccuracy && correct ? base.correct + 1 : base.correct
  const wrongCount = countAccuracy && !correct ? base.wrong + 1 : base.wrong

  let wrongActive = base.wrongActive
  let wrongStreak = base.wrongStreak
  if (countAccuracy) {
    if (correct) {
      if (wrongActive) {
        wrongStreak += 1
        if (wrongStreak >= Math.max(1, options.wrongThreshold)) {
          wrongActive = false
          wrongStreak = 0
        }
      } else {
        wrongStreak = 0
      }
    } else {
      wrongActive = true
      wrongStreak = 0
    }
  }

  const next: QuestionStat = {
    ...base,
    chapter: question.chapter,
    type: question.type,
    attempts,
    correct: correctCount,
    wrong: wrongCount,
    lastAt: Date.now(),
    lastCorrect: countAccuracy ? correct : base.lastCorrect,
    wrongActive,
    wrongStreak
  }
  await db.questionStats.put(next)
  return next
}

export async function toggleFavorite(bankId: string, question: Question): Promise<boolean> {
  const key = statKey(bankId, question.id)
  const current = await db.questionStats.get(key)
  if (!current) {
    await db.questionStats.put({
      key,
      bankId,
      questionId: question.id,
      chapter: question.chapter,
      type: question.type,
      attempts: 0,
      correct: 0,
      wrong: 0,
      lastAt: 0,
      lastCorrect: false,
      wrongActive: false,
      wrongStreak: 0,
      favorite: true,
      unknown: false
    })
    return true
  }
  const favorite = !current.favorite
  await db.questionStats.update(key, { favorite })
  return favorite
}

export async function toggleUnknown(bankId: string, question: Question): Promise<boolean> {
  const key = statKey(bankId, question.id)
  const current = await db.questionStats.get(key)
  if (!current) {
    await db.questionStats.put({
      key,
      bankId,
      questionId: question.id,
      chapter: question.chapter,
      type: question.type,
      attempts: 0,
      correct: 0,
      wrong: 0,
      lastAt: 0,
      lastCorrect: false,
      wrongActive: false,
      wrongStreak: 0,
      favorite: false,
      unknown: true
    })
    return true
  }
  const unknown = !current.unknown
  await db.questionStats.update(key, { unknown })
  return unknown
}

export async function removeFromWrongBook(bankId: string, questionId: string): Promise<void> {
  await db.questionStats.update(statKey(bankId, questionId), {
    wrongActive: false,
    wrongStreak: 0
  })
}

export async function clearProgress(bankId?: string): Promise<void> {
  if (bankId) {
    await db.questionStats.where('bankId').equals(bankId).delete()
    await db.exams.where('bankId').equals(bankId).delete()
    await db.reciteRecords.where('bankId').equals(bankId).delete()
  } else {
    await db.questionStats.clear()
    await db.exams.clear()
    await db.overrides.clear()
    await db.reciteRecords.clear()
    localStorage.removeItem('review:lastPractice')
  }
}

export async function getReciteRecords(bankId: string): Promise<ReciteRecord[]> {
  return db.reciteRecords.where('bankId').equals(bankId).toArray()
}

export async function putReciteRecord(record: ReciteRecord): Promise<void> {
  await db.reciteRecords.put(record)
}

export async function saveExam(record: ExamRecord): Promise<number> {
  return db.exams.add(record)
}

export async function listExams(bankId: string): Promise<ExamRecord[]> {
  const rows = await db.exams.where('bankId').equals(bankId).toArray()
  return rows.sort((a, b) => (b.submittedAt ?? b.startedAt) - (a.submittedAt ?? a.startedAt))
}

export async function getExam(id: number): Promise<ExamRecord | undefined> {
  return db.exams.get(id)
}

export async function updateExam(id: number, patch: Partial<ExamRecord>): Promise<void> {
  await db.exams.update(id, patch)
}

export async function deleteExam(id: number): Promise<void> {
  await db.exams.delete(id)
}

export async function listImportedBanks(): Promise<ImportedBankRecord[]> {
  return db.importedBanks.toArray()
}

export async function saveImportedBank(record: ImportedBankRecord): Promise<void> {
  await db.importedBanks.put(record)
}

export async function deleteImportedBank(bankId: string): Promise<void> {
  await db.importedBanks.delete(bankId)
  await db.overrides.where('bankId').equals(bankId).delete()
  await db.questionStats.where('bankId').equals(bankId).delete()
  await db.exams.where('bankId').equals(bankId).delete()
  await db.reciteRecords.where('bankId').equals(bankId).delete()
}

export async function getOverrides(bankId: string): Promise<OverrideRecord[]> {
  return db.overrides.where('bankId').equals(bankId).toArray()
}

export async function saveOverride(
  bankId: string,
  questionId: string,
  patch: Partial<Question>
): Promise<void> {
  const key = `${bankId}::${questionId}`
  const existing = await db.overrides.get(key)
  await db.overrides.put({
    key,
    bankId,
    questionId,
    patch: { ...(existing?.patch ?? {}), ...patch },
    updatedAt: Date.now()
  })
}

export async function saveLastPractice(last: LastPractice): Promise<void> {
  localStorage.setItem('review:lastPractice', JSON.stringify(last))
}

export function loadLastPractice(): LastPractice | null {
  try {
    const raw = localStorage.getItem('review:lastPractice')
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<LastPractice>
    if (!parsed.bankId || !Array.isArray(parsed.ids)) return null
    return {
      bankId: parsed.bankId,
      mode: parsed.mode ?? 'sequential',
      ids: parsed.ids,
      index: Math.max(0, Number(parsed.index) || 0),
      updatedAt: Number(parsed.updatedAt) || 0
    }
  } catch {
    return null
  }
}

export async function exportBackup(): Promise<ProgressBackup> {
  const [settings, stats, exams, importedBanks, overrides, recite] = await Promise.all([
    loadSettings(),
    db.questionStats.toArray(),
    db.exams.toArray(),
    db.importedBanks.toArray(),
    db.overrides.toArray(),
    db.reciteRecords.toArray()
  ])
  return {
    version: 1,
    exportedAt: Date.now(),
    settings,
    stats,
    exams,
    importedBanks,
    overrides,
    recite
  }
}

export async function importBackup(
  backup: ProgressBackup,
  mode: 'merge' | 'replace' = 'merge'
): Promise<void> {
  if (mode === 'replace') {
    await Promise.all([
      db.questionStats.clear(),
      db.exams.clear(),
      db.importedBanks.clear(),
      db.overrides.clear(),
      db.reciteRecords.clear()
    ])
  }
  await db.transaction(
    'rw',
    [db.settings, db.questionStats, db.exams, db.importedBanks, db.overrides, db.reciteRecords],
    async () => {
      await db.settings.put({ ...DEFAULT_SETTINGS, ...backup.settings, id: 'app' })
      if (backup.stats.length) await db.questionStats.bulkPut(backup.stats)
      if (backup.exams.length) await db.exams.bulkPut(backup.exams)
      if (backup.importedBanks.length) await db.importedBanks.bulkPut(backup.importedBanks)
      if (backup.overrides.length) await db.overrides.bulkPut(backup.overrides)
      if (backup.recite?.length) await db.reciteRecords.bulkPut(backup.recite)
    }
  )
}
