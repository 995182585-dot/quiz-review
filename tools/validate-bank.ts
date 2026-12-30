import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  TYPE_LABELS,
  questionCountByType,
  validateBank,
  type BankIndexEntry,
  type QuestionType
} from '../src/data/schema'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const banksDir = join(root, 'public', 'banks')
const mediaDir = join(banksDir, 'media')

let failed = false
const notes: string[] = []

function fail(message: string): void {
  failed = true
  console.error(`  ✗ ${message}`)
}

function ok(message: string): void {
  console.log(`  ✓ ${message}`)
}

function readIndex(): BankIndexEntry[] {
  const raw = JSON.parse(readFileSync(join(banksDir, 'index.json'), 'utf8')) as {
    banks?: BankIndexEntry[]
  }
  if (!Array.isArray(raw.banks)) {
    fail('index.json 缺少 banks 数组')
    return []
  }
  return raw.banks
}

function checkBank(entry: BankIndexEntry): void {
  console.log(`\n[${entry.bankId}] ${entry.subject}`)
  const filePath = join(banksDir, entry.file)
  if (!existsSync(filePath)) {
    fail(`题库文件不存在：${entry.file}`)
    return
  }
  const { bank, errors, warnings } = validateBank(JSON.parse(readFileSync(filePath, 'utf8')))
  if (!bank) {
    fail('题库结构无法解析')
    return
  }
  for (const error of errors) fail(`${error.path}：${error.message}`)
  if (errors.length === 0) ok('结构校验通过')
  if (warnings.length > 0) {
    console.log(`  ! ${warnings.length} 条警告`)
    for (const warning of warnings.slice(0, 5)) {
      console.log(`    - ${warning.path}：${warning.message}`)
    }
  }

  const counts = questionCountByType(bank.questions)
  console.log(
    `  题量：${bank.questions.length}（${(Object.keys(counts) as QuestionType[])
      .map((type) => `${TYPE_LABELS[type]} ${counts[type]}`)
      .join(' / ')}）`
  )
  if (bank.questions.length !== entry.questionCount) {
    fail(`index.json 题量 ${entry.questionCount} 与题库实际 ${bank.questions.length} 不一致`)
  }

  const blueprintTotal = bank.examBlueprint.sections.reduce(
    (sum, section) => sum + section.count * section.scorePer,
    0
  )
  if (blueprintTotal !== bank.examBlueprint.totalScore) {
    fail(`试卷分区合计 ${blueprintTotal} 与满分 ${bank.examBlueprint.totalScore} 不一致`)
  } else {
    ok(`试卷结构合计 ${blueprintTotal} 分`)
  }

  for (const section of bank.examBlueprint.sections) {
    const available = counts[section.type]
    if (available < section.count) {
      fail(
        `${TYPE_LABELS[section.type]} 需要 ${section.count} 题，题库仅有 ${available} 题，无法组出满分试卷`
      )
    }
  }

  const singles = bank.questions.filter((question) => question.type === 'single')
  const emptySingles = singles.filter((question) => question.answers.length === 0)
  if (emptySingles.length > 5) {
    fail(`单选题答案为空 ${emptySingles.length} 道，超过验收阈值 5`)
  } else if (emptySingles.length > 0) {
    notes.push(
      `单选题答案为空 ${emptySingles.length} 道：${emptySingles.map((question) => question.id).join(', ')}`
    )
  } else {
    ok('单选题答案全部存在')
  }
  const colorSingles = singles.filter((question) => question.answerSource === 'color').length
  console.log(
    `  单选 answerSource=color：${colorSingles}/${singles.length}（${
      singles.length > 0 ? Math.round((colorSingles / singles.length) * 100) : 0
    }%）`
  )

  const duplicates = bank.questions.filter((question) => question.status === 'duplicate')
  if (duplicates.some((question) => !question.duplicateOf)) {
    fail('存在未标注 duplicateOf 的重复题')
  }
  console.log(`  重复题（保留并标记）：${duplicates.length}`)

  const withoutExplanation = bank.questions.filter(
    (question) => !question.explanation || question.explanation.trim().length < 60
  )
  if (withoutExplanation.length > 0) {
    fail(
      `有 ${withoutExplanation.length} 道题缺少详细解析：${withoutExplanation
        .slice(0, 8)
        .map((question) => question.id)
        .join(', ')}`
    )
  } else {
    ok('全部题目含详细解析（≥60 字）')
  }

  const missing = bank.questions.filter((question) => question.status === 'answer-missing')
  console.log(`  待补答案（不计正确率）：${missing.length}`)
  const missingSubjective = missing.filter(
    (question) => question.type === 'short' || question.type === 'case'
  )
  if (missing.length !== missingSubjective.length) {
    fail('待补答案标记只应出现在主观题上')
  }

  const mediaFiles = existsSync(mediaDir) ? readdirSync(mediaDir) : []
  let imageBindings = 0
  for (const question of bank.questions) {
    for (const image of question.images) {
      imageBindings += 1
      if (!existsSync(join(banksDir, image))) {
        fail(`${question.id} 引用的图片不存在：${image}`)
      }
    }
  }
  console.log(`  图片：media 文件 ${mediaFiles.length} 个，题目绑定 ${imageBindings} 处`)
  const caseQuestions = bank.questions.filter((question) => question.type === 'case')
  const caseWithImage = caseQuestions.filter((question) => question.images.length > 0)
  if (caseQuestions.length > 0 && caseWithImage.length < Math.min(5, caseQuestions.length)) {
    notes.push(`业务题 ${caseQuestions.length} 道，仅 ${caseWithImage.length} 道带图`)
  }

  const chapterCounts = new Map<number, number>()
  for (const question of bank.questions) {
    chapterCounts.set(question.chapter, (chapterCounts.get(question.chapter) ?? 0) + 1)
  }
  const chapterSummary = bank.chapters
    .map((chapter) => `${chapter.no}章 ${chapterCounts.get(chapter.no) ?? 0}`)
    .join(' / ')
  console.log(`  章节分布：${chapterSummary}`)
  const unknownChapter = [...chapterCounts.keys()].filter(
    (chapter) => !bank.chapters.some((item) => item.no === chapter)
  )
  if (unknownChapter.length > 0) {
    fail(`存在章节号不在 chapters 中的题目：${unknownChapter.join(', ')}`)
  }
}

function checkExtraFiles(index: BankIndexEntry[]): void {
  const known = new Set(index.map((entry) => entry.file))
  const files = readdirSync(banksDir).filter(
    (file) => file.endsWith('.json') && file !== 'index.json'
  )
  for (const file of files) {
    if (!known.has(file) && !file.startsWith('_')) {
      notes.push(`存在未被 index.json 引用的题库文件：${file}`)
    }
  }
}

const index = readIndex()
for (const entry of index) checkBank(entry)
checkExtraFiles(index)

if (notes.length > 0) {
  console.log('\n提示：')
  for (const note of notes) console.log(`  · ${note}`)
}

if (failed) {
  console.error('\n题库校验失败')
  process.exit(1)
}
console.log(`\n题库校验通过：${index.length} 个学科`)
