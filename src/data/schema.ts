export const QUESTION_TYPES = [
  'single',
  'multiple',
  'blank',
  'judge',
  'short',
  'case'
] as const

export type QuestionType = (typeof QUESTION_TYPES)[number]

export const ANSWER_SOURCES = ['explicit', 'color', 'derived', 'generated', 'none'] as const
export type AnswerSource = (typeof ANSWER_SOURCES)[number]

export const QUESTION_STATUSES = [
  'ok',
  'need-review',
  'answer-missing',
  'duplicate'
] as const
export type QuestionStatus = (typeof QUESTION_STATUSES)[number]

export interface QuestionOption {
  key: string
  text: string
}

export interface QuestionSource {
  doc: string
  section: string
  paraIndex: number
}

export interface Question {
  id: string
  type: QuestionType
  chapter: number
  tags: string[]
  stem: string
  options: QuestionOption[]
  answers: string[]
  answerSource: AnswerSource
  blankAnswers: string[][]
  judgeAnswer: '正确' | '错误' | null
  referenceAnswer: string
  explanation: string
  images: string[]
  difficulty: number
  status: QuestionStatus
  source: QuestionSource
  conflict?: boolean
  duplicateOf?: string
  reviewReasons?: string[]
}

export interface ExamSection {
  type: QuestionType
  count: number
  scorePer: number
}

export interface ExamBlueprint {
  totalScore: number
  durationMinutes: number
  sections: ExamSection[]
}

export interface ChapterMeta {
  no: number
  name: string
  weight: number
}

export interface Bank {
  bankId: string
  subject: string
  term: string
  version: string
  updatedAt: string
  examBlueprint: ExamBlueprint
  chapters: ChapterMeta[]
  questions: Question[]
}

export interface BankIndexEntry {
  bankId: string
  subject: string
  file: string
  questionCount: number
  term: string
  color: string
  imported?: boolean
}

export interface ValidationIssue {
  path: string
  message: string
}

export interface ValidationResult {
  bank: Bank | null
  errors: ValidationIssue[]
  warnings: ValidationIssue[]
}

export const TYPE_LABELS: Record<QuestionType, string> = {
  single: '单选题',
  multiple: '多选题',
  blank: '填空题',
  judge: '判断题',
  short: '简答题',
  case: '业务题'
}

export const TYPE_SHORT_LABELS: Record<QuestionType, string> = {
  single: '单选',
  multiple: '多选',
  blank: '填空',
  judge: '判断',
  short: '简答',
  case: '业务'
}

export const SOURCE_LABELS: Record<AnswerSource, string> = {
  explicit: '文字答案',
  color: '红色标注',
  derived: '题干推导',
  generated: '补充参考答案',
  none: '无标准答案'
}

export const STATUS_LABELS: Record<QuestionStatus, string> = {
  ok: '正常',
  'need-review': '待复核',
  'answer-missing': '待补答案',
  duplicate: '重复题'
}

export function isQuestionType(value: unknown): value is QuestionType {
  return typeof value === 'string' && (QUESTION_TYPES as readonly string[]).includes(value)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string')
}

function asStringMatrix(value: unknown): string[][] {
  if (!Array.isArray(value)) return []
  return value.map((row) => asStringArray(row))
}

function asOptions(value: unknown): QuestionOption[] {
  if (!Array.isArray(value)) return []
  return value
    .filter(isRecord)
    .map((item) => ({ key: asString(item.key), text: asString(item.text) }))
    .filter((item) => item.key.length > 0)
}

function asSource(value: unknown): QuestionSource {
  const record = isRecord(value) ? value : {}
  return {
    doc: asString(record.doc, '未知文档'),
    section: asString(record.section, '未分区'),
    paraIndex: asNumber(record.paraIndex, -1)
  }
}

function asBlueprint(value: unknown): ExamBlueprint {
  const record = isRecord(value) ? value : {}
  const rawSections = Array.isArray(record.sections) ? record.sections : []
  const sections: ExamSection[] = rawSections.filter(isRecord).map((item) => ({
    type: isQuestionType(item.type) ? item.type : 'single',
    count: asNumber(item.count, 0),
    scorePer: asNumber(item.scorePer, 0)
  }))
  return {
    totalScore: asNumber(record.totalScore, 100),
    durationMinutes: asNumber(record.durationMinutes, 90),
    sections
  }
}

function asChapters(value: unknown): ChapterMeta[] {
  if (!Array.isArray(value)) return []
  return value
    .filter(isRecord)
    .map((item) => ({
      no: asNumber(item.no, 0),
      name: asString(item.name, `第 ${asNumber(item.no, 0)} 章`),
      weight: asNumber(item.weight, 0)
    }))
    .filter((item) => item.no > 0)
}

function asQuestion(value: unknown): Question {
  const record = isRecord(value) ? value : {}
  const type = isQuestionType(record.type) ? record.type : 'single'
  const answerSource = (ANSWER_SOURCES as readonly string[]).includes(asString(record.answerSource))
    ? (record.answerSource as AnswerSource)
    : 'none'
  const status = (QUESTION_STATUSES as readonly string[]).includes(asString(record.status))
    ? (record.status as QuestionStatus)
    : 'ok'
  const judgeRaw = record.judgeAnswer
  const judgeAnswer =
    judgeRaw === true || judgeRaw === '正确'
      ? '正确'
      : judgeRaw === false || judgeRaw === '错误'
        ? '错误'
        : null
  return {
    id: asString(record.id),
    type,
    chapter: asNumber(record.chapter, 1),
    tags: asStringArray(record.tags),
    stem: asString(record.stem),
    options: asOptions(record.options),
    answers: asStringArray(record.answers),
    answerSource,
    blankAnswers: asStringMatrix(record.blankAnswers),
    judgeAnswer,
    referenceAnswer: asString(record.referenceAnswer),
    explanation: asString(record.explanation),
    images: asStringArray(record.images),
    difficulty: asNumber(record.difficulty, 1),
    status,
    source: asSource(record.source),
    conflict: record.conflict === true,
    duplicateOf: typeof record.duplicateOf === 'string' ? record.duplicateOf : undefined,
    reviewReasons: asStringArray(record.reviewReasons)
  }
}

export function validateBank(raw: unknown): ValidationResult {
  const errors: ValidationIssue[] = []
  const warnings: ValidationIssue[] = []
  if (!isRecord(raw)) {
    return { bank: null, errors: [{ path: '$', message: '题库根节点不是对象' }], warnings }
  }

  const bankId = asString(raw.bankId)
  const subject = asString(raw.subject)
  if (!bankId) errors.push({ path: '$.bankId', message: 'bankId 不能为空' })
  if (!subject) errors.push({ path: '$.subject', message: 'subject 不能为空' })

  const rawQuestions = Array.isArray(raw.questions) ? raw.questions : []
  if (!Array.isArray(raw.questions)) errors.push({ path: '$.questions', message: 'questions 必须是数组' })
  if (rawQuestions.length === 0) errors.push({ path: '$.questions', message: '题库没有题目' })

  const blueprint = asBlueprint(raw.examBlueprint)
  const blueprintTotal = blueprint.sections.reduce(
    (sum, section) => sum + section.count * section.scorePer,
    0
  )
  if (blueprint.sections.length > 0 && blueprintTotal !== blueprint.totalScore) {
    errors.push({
      path: '$.examBlueprint',
      message: `各分区满分之和 ${blueprintTotal} 与 totalScore ${blueprint.totalScore} 不一致`
    })
  }

  const questions: Question[] = []
  const seenIds = new Set<string>()
  for (let index = 0; index < rawQuestions.length; index += 1) {
    const question = asQuestion(rawQuestions[index])
    const path = `$.questions[${index}]`
    if (!question.id) {
      errors.push({ path, message: '题目 id 不能为空' })
      continue
    }
    if (seenIds.has(question.id)) {
      errors.push({ path, message: `题目 id 重复：${question.id}` })
    }
    seenIds.add(question.id)
    if (!question.stem.trim()) {
      errors.push({ path: `${path}.stem`, message: '题干不能为空' })
    }
    if (question.source.paraIndex < 0) {
      warnings.push({ path: `${path}.source.paraIndex`, message: '缺少原始段落序号' })
    }
    if (question.type === 'single' || question.type === 'multiple') {
      if (question.options.length < 2) {
        errors.push({ path: `${path}.options`, message: '选择题至少需要 2 个选项' })
      }
      const keys = question.options.map((option) => option.key)
      if (new Set(keys).size !== keys.length) {
        errors.push({ path: `${path}.options`, message: '选项字母重复' })
      }
      if (question.type === 'single' && question.answers.length !== 1) {
        errors.push({
          path: `${path}.answers`,
          message: `单选题应有 1 个答案，实际 ${question.answers.length} 个`
        })
      }
      if (question.type === 'multiple' && question.answers.length < 2) {
        warnings.push({
          path: `${path}.answers`,
          message: '多选题答案少于 2 个，建议复核题型'
        })
      }
      for (const answer of question.answers) {
        if (!keys.includes(answer)) {
          errors.push({ path: `${path}.answers`, message: `答案 ${answer} 不在选项中` })
        }
      }
    }
    if (question.type === 'blank') {
      const blankCount = (question.stem.match(/_{4,}/g) ?? []).length
      if (blankCount !== question.blankAnswers.length) {
        errors.push({
          path: `${path}.blankAnswers`,
          message: `题干空位 ${blankCount} 个，答案组 ${question.blankAnswers.length} 组`
        })
      }
      if (question.blankAnswers.some((group) => group.length === 0)) {
        errors.push({ path: `${path}.blankAnswers`, message: '存在空的答案组' })
      }
    }
    if (question.type === 'judge' && question.judgeAnswer === null) {
      errors.push({ path: `${path}.judgeAnswer`, message: '判断题缺少 judgeAnswer' })
    }
    if (
      (question.type === 'short' || question.type === 'case') &&
      !question.referenceAnswer.trim() &&
      question.status !== 'answer-missing'
    ) {
      warnings.push({
        path: `${path}.referenceAnswer`,
        message: '主观题没有参考答案，应标记 answer-missing'
      })
    }
    if (question.status === 'duplicate' && !question.duplicateOf) {
      warnings.push({ path: `${path}.duplicateOf`, message: '重复题缺少 duplicateOf' })
    }
    if (question.images.some((image) => !image.startsWith('media/'))) {
      warnings.push({ path: `${path}.images`, message: '图片路径应以 media/ 开头' })
    }
    questions.push(question)
  }

  if (questions.length !== rawQuestions.length) {
    errors.push({ path: '$.questions', message: '部分题目结构无法解析' })
  }

  const bank: Bank = {
    bankId,
    subject,
    term: asString(raw.term, '未标注学期'),
    version: asString(raw.version, '1.0.0'),
    updatedAt: asString(raw.updatedAt, ''),
    examBlueprint: blueprint,
    chapters: asChapters(raw.chapters),
    questions
  }
  return { bank, errors, warnings }
}

export function questionCountByType(questions: Question[]): Record<QuestionType, number> {
  const counts: Record<QuestionType, number> = {
    single: 0,
    multiple: 0,
    blank: 0,
    judge: 0,
    short: 0,
    case: 0
  }
  for (const question of questions) counts[question.type] += 1
  return counts
}

export function blankCount(stem: string): number {
  return (stem.match(/____/g) ?? []).length
}
