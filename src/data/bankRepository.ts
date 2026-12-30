import type { Bank, BankIndexEntry, ChapterMeta, Question, ValidationIssue } from './schema'
import { validateBank } from './schema'
import {
  db,
  deleteImportedBank,
  getOverrides,
  listImportedBanks,
  saveImportedBank,
  saveOverride,
  type ImportedBankRecord
} from './storage'

const base = import.meta.env.BASE_URL.replace(/\/$/, '')
const bankCache = new Map<string, Bank>()

const DEFAULT_CHAPTERS: ChapterMeta[] = [
  { no: 1, name: '第 1 章', weight: 20 },
  { no: 2, name: '第 2 章', weight: 20 },
  { no: 3, name: '第 3 章', weight: 15 },
  { no: 4, name: '第 4 章', weight: 25 },
  { no: 5, name: '第 5 章', weight: 10 },
  { no: 6, name: '第 6 章', weight: 10 }
]

export interface ImportResult {
  ok: boolean
  bank: Bank | null
  errors: ValidationIssue[]
  warnings: ValidationIssue[]
  added: number
  skipped: number
}

function assetUrl(file: string): string {
  if (/^https?:\/\//.test(file)) return file
  return `${base}/banks/${file.replace(/^\//, '')}`
}

function applyOverrides(bank: Bank, overrides: Awaited<ReturnType<typeof getOverrides>>): Bank {
  if (overrides.length === 0) return bank
  const map = new Map(overrides.map((item) => [item.questionId, item.patch]))
  return {
    ...bank,
    questions: bank.questions.map((question) => {
      const patch = map.get(question.id)
      if (!patch) return question
      return { ...question, ...patch, id: question.id, type: patch.type ?? question.type }
    })
  }
}

export async function listBanks(): Promise<BankIndexEntry[]> {
  let staticEntries: BankIndexEntry[] = []
  try {
    const response = await fetch(assetUrl('index.json'))
    if (response.ok) {
      const data = (await response.json()) as { banks?: BankIndexEntry[] }
      staticEntries = Array.isArray(data.banks) ? data.banks : []
    }
  } catch {
    staticEntries = []
  }
  const imported = await listImportedBanks()
  const importedEntries: BankIndexEntry[] = imported.map((item) => ({
    bankId: item.bankId,
    subject: item.subject,
    file: '',
    questionCount: item.questionCount,
    term: item.term,
    color: item.color,
    imported: true
  }))
  const importedIds = new Set(importedEntries.map((item) => item.bankId))
  return [...importedEntries, ...staticEntries.filter((item) => !importedIds.has(item.bankId))]
}

async function fetchStaticBank(entry: BankIndexEntry): Promise<Bank | null> {
  const response = await fetch(assetUrl(entry.file))
  if (!response.ok) return null
  const raw: unknown = await response.json()
  const result = validateBank(raw)
  return result.bank
}

export async function getBank(bankId: string): Promise<Bank | null> {
  if (bankCache.has(bankId)) return bankCache.get(bankId) ?? null

  const imported = await db.importedBanks.get(bankId)
  let bank: Bank | null = imported?.bank ?? null
  if (!bank) {
    const entries = await listBanks()
    const entry = entries.find((item) => item.bankId === bankId)
    if (entry && entry.file) bank = await fetchStaticBank(entry)
  }
  if (!bank) return null
  const overrides = await getOverrides(bankId)
  const merged = applyOverrides(bank, overrides)
  bankCache.set(bankId, merged)
  return merged
}

export async function getQuestion(bankId: string, questionId: string): Promise<Question | null> {
  const bank = await getBank(bankId)
  return bank?.questions.find((question) => question.id === questionId) ?? null
}

export function invalidateBankCache(bankId?: string): void {
  if (bankId) bankCache.delete(bankId)
  else bankCache.clear()
}

function entryFromBank(bank: Bank, color = 'blue'): ImportedBankRecord {
  return {
    bankId: bank.bankId,
    subject: bank.subject,
    term: bank.term,
    color,
    questionCount: bank.questions.length,
    bank,
    importedAt: Date.now()
  }
}

function mergeQuestionLists(existing: Question[], incoming: Question[]): {
  questions: Question[]
  added: number
  skipped: number
} {
  const ids = new Set(existing.map((question) => question.id))
  const stems = new Set(
    existing.map((question) => `${question.type}:${question.stem.replace(/\s+/g, '')}`)
  )
  const merged = [...existing]
  let added = 0
  let skipped = 0
  for (const question of incoming) {
    const stemKey = `${question.type}:${question.stem.replace(/\s+/g, '')}`
    if (ids.has(question.id) || stems.has(stemKey)) {
      skipped += 1
      continue
    }
    ids.add(question.id)
    stems.add(stemKey)
    merged.push(question)
    added += 1
  }
  return { questions: merged, added, skipped }
}

export async function importBank(
  raw: unknown,
  options: { replace?: boolean; color?: string } = {}
): Promise<ImportResult> {
  const result = validateBank(raw)
  if (!result.bank || result.errors.length > 0) {
    return {
      ok: false,
      bank: result.bank,
      errors: result.errors,
      warnings: result.warnings,
      added: 0,
      skipped: 0
    }
  }
  const incoming = result.bank
  const existing = await db.importedBanks.get(incoming.bankId)
  if (existing && !options.replace) {
    const mergedQuestions = mergeQuestionLists(existing.bank.questions, incoming.questions)
    const mergedBank: Bank = {
      ...incoming,
      version: incoming.version || existing.bank.version,
      questions: mergedQuestions.questions
    }
    await saveImportedBank({
      ...entryFromBank(mergedBank, options.color ?? existing.color),
      importedAt: existing.importedAt
    })
    invalidateBankCache(incoming.bankId)
    return {
      ok: true,
      bank: mergedBank,
      errors: [],
      warnings: result.warnings,
      added: mergedQuestions.added,
      skipped: mergedQuestions.skipped
    }
  }
  await saveImportedBank(entryFromBank(incoming, options.color ?? 'emerald'))
  invalidateBankCache(incoming.bankId)
  return {
    ok: true,
    bank: incoming,
    errors: [],
    warnings: result.warnings,
    added: incoming.questions.length,
    skipped: 0
  }
}

export async function createSubject(subject: string, term: string): Promise<Bank> {
  const safeId = `custom-${Date.now().toString(36)}`
  const bank: Bank = {
    bankId: safeId,
    subject,
    term: term || '未标注学期',
    version: '1.0.0',
    updatedAt: new Date().toISOString().slice(0, 10),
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
    chapters: DEFAULT_CHAPTERS,
    questions: []
  }
  await saveImportedBank(entryFromBank(bank, 'violet'))
  invalidateBankCache()
  return bank
}

export async function removeImportedBank(bankId: string): Promise<void> {
  await deleteImportedBank(bankId)
  invalidateBankCache(bankId)
}

export async function updateQuestion(
  bankId: string,
  questionId: string,
  patch: Partial<Question>
): Promise<void> {
  await saveOverride(bankId, questionId, patch)
  invalidateBankCache(bankId)
}

export async function addQuestion(bankId: string, question: Question): Promise<void> {
  const record = await db.importedBanks.get(bankId)
  if (!record) throw new Error('内置题库不支持新增题目，请先导出题库再重新导入')
  if (record.bank.questions.some((item) => item.id === question.id)) {
    throw new Error(`题目 id 已存在：${question.id}`)
  }
  const bank: Bank = {
    ...record.bank,
    updatedAt: new Date().toISOString().slice(0, 10),
    questions: [...record.bank.questions, question]
  }
  await saveImportedBank({ ...record, questionCount: bank.questions.length, bank })
  invalidateBankCache(bankId)
}

export async function batchUpdateChapter(
  bankId: string,
  questionIds: string[],
  chapter: number
): Promise<void> {
  await Promise.all(questionIds.map((questionId) => saveOverride(bankId, questionId, { chapter })))
  invalidateBankCache(bankId)
}

export async function exportBank(bankId: string): Promise<Bank | null> {
  return getBank(bankId)
}

export async function isImportedBank(bankId: string): Promise<boolean> {
  const record = await db.importedBanks.get(bankId)
  return Boolean(record)
}

export async function getAllQuestionStats() {
  return db.questionStats.toArray()
}

