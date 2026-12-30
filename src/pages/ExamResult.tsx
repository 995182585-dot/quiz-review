import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useBank } from '../hooks/useBank'
import { useSettings } from '../hooks/useSettings'
import { gradeExam, scoreLabel, type BuiltExam } from '../data/examBuilder'
import { TYPE_LABELS } from '../data/schema'
import type { Question } from '../data/schema'
import {
  getExam,
  updateExam,
  type ExamRecord,
  type SelfEval
} from '../data/storage'
import { ScoreCard } from '../components/ScoreCard'
import { QuestionCard } from '../components/QuestionCard'
import { EmptyState } from '../components/EmptyState'
import { PageSkeleton } from '../components/PageSkeleton'
import { PageHeader, SectionTitle } from '../components/Layout'

export default function ExamResult() {
  const { bankId, examId } = useParams<{ bankId: string; examId: string }>()
  const { bank, loading } = useBank(bankId)
  const settings = useSettings((state) => state.settings)
  const [exam, setExam] = useState<ExamRecord | null>(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    async function load() {
      const id = Number(examId)
      if (!Number.isFinite(id)) {
        setLoaded(true)
        return
      }
      const record = await getExam(id)
      setExam(record ?? null)
      setLoaded(true)
    }
    void load()
  }, [examId])

  const paper: BuiltExam | null = useMemo(() => {
    if (!bank || !exam) return null
    const byId = new Map(bank.questions.map((question) => [question.id, question]))
    return {
      bankId: exam.bankId,
      generatedAt: exam.startedAt,
      totalScore: exam.paper.totalScore,
      durationMinutes: exam.paper.durationMinutes,
      sections: exam.paper.sections.map((section) => ({
        type: section.type,
        scorePer: section.scorePer,
        questions: section.questionIds
          .map((id) => byId.get(id))
          .filter((question): question is Question => Boolean(question))
      }))
    }
  }, [bank, exam])

  const grade = useMemo(() => {
    if (!paper || !exam) return null
    return gradeExam(paper, exam.answers, exam.selfEval ?? {}, settings.partialMultiple)
  }, [paper, exam, settings.partialMultiple])

  if (loading || !loaded) return <PageSkeleton />
  if (!bank) return <EmptyState title="题库不存在" />
  if (!exam || !paper || !grade) {
    return (
      <EmptyState
        title="考试记录不存在"
        action={
          <Link to={`/exam/${bank.bankId}`} className="btn-primary">
            返回模拟考试
          </Link>
        }
      />
    )
  }

  function handleSelfEval(questionId: string, value: SelfEval) {
    if (!exam || !paper) return
    const selfEval = { ...(exam.selfEval ?? {}), [questionId]: value }
    const next = gradeExam(paper, exam.answers, selfEval, settings.partialMultiple)
    const updated: ExamRecord = {
      ...exam,
      selfEval,
      autoScore: next.autoScore,
      subjectiveScore: next.subjectiveScore,
      totalScore: next.totalScore
    }
    setExam(updated)
    if (exam.id) {
      void updateExam(exam.id, {
        selfEval,
        autoScore: next.autoScore,
        subjectiveScore: next.subjectiveScore,
        totalScore: next.totalScore
      })
    }
  }

  const answered = Object.keys(exam.answers).length
  const subjectiveCount = paper.sections
    .filter((section) => section.type === 'short' || section.type === 'case')
    .reduce((sum, section) => sum + section.questions.length, 0)

  return (
    <div className="pb-6">
      <PageHeader
        title="考试成绩"
        subtitle={`${bank.subject} · ${new Date(exam.submittedAt ?? exam.startedAt).toLocaleString('zh-CN')}`}
        backTo={`/exam/${bank.bankId}`}
      />

      <ScoreCard
        score={grade.totalScore}
        maxScore={paper.totalScore}
        sublabel={`客观题 ${scoreLabel(grade.autoScore)} 分 · 主观题 ${scoreLabel(
          grade.subjectiveScore
        )} 分`}
      />

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="card py-2.5">
          <div className="text-lg font-semibold">{answered}</div>
          <div className="text-xs text-zinc-500 dark:text-zinc-400">已作答</div>
        </div>
        <div className="card py-2.5">
          <div className="text-lg font-semibold">
            {paper.sections.reduce((sum, section) => sum + section.questions.length, 0)}
          </div>
          <div className="text-xs text-zinc-500 dark:text-zinc-400">总题数</div>
        </div>
        <div className="card py-2.5">
          <div className="text-lg font-semibold">
            {Math.round((grade.totalScore / Math.max(1, paper.totalScore)) * 100)}
          </div>
          <div className="text-xs text-zinc-500 dark:text-zinc-400">得分率 %</div>
        </div>
      </div>

      <SectionTitle title="分区得分" />
      <div className="card divide-y divide-zinc-100 dark:divide-zinc-800">
        {grade.sections.map((section) => (
          <div key={section.type} className="flex items-center justify-between px-4 py-3 text-sm">
            <div>
              <div className="font-medium">{TYPE_LABELS[section.type]}</div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                {section.questions.length} 题 × {section.scorePer} 分
              </div>
            </div>
            <div className="text-right">
              <div className="font-semibold">
                {scoreLabel(section.earned)} / {section.maxScore}
              </div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                {section.maxScore > 0
                  ? `${Math.round((section.earned / section.maxScore) * 100)}%`
                  : '—'}
              </div>
            </div>
          </div>
        ))}
      </div>

      {subjectiveCount > 0 ? (
        <p className="mt-3 rounded-xl bg-blue-50 px-3 py-2.5 text-xs leading-5 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
          共 {subjectiveCount} 道主观题按自评计分：掌握 = 满分，模糊 = 半分，不会 = 0 分。修改自评后成绩会实时更新。
        </p>
      ) : null}

      <Link to={`/stats/${bank.bankId}`} className="btn-secondary mt-3 w-full">
        查看成绩趋势与统计
      </Link>

      <SectionTitle title="答卷详情" />

      <div className="space-y-5">
        {grade.sections.map((section) => (
          <div key={section.type}>
            <h3 className="mb-2 text-sm font-semibold text-zinc-600 dark:text-zinc-300">
              {TYPE_LABELS[section.type]}（{section.questions.length} 题）
            </h3>
            <div className="space-y-3">
              {section.questions.map((question, index) => (
                <QuestionCard
                  key={question.id}
                  question={question}
                  index={index}
                  total={section.questions.length}
                  answer={exam.answers[question.id] ?? {}}
                  submitted
                  grade={grade.results[question.id] ?? null}
                  favorite={false}
                  unknown={false}
                  selfEval={exam.selfEval?.[question.id]}
                  onAnswer={() => undefined}
                  onToggleFavorite={() => undefined}
                  onToggleUnknown={() => undefined}
                  onSelfEval={(value) => handleSelfEval(question.id, value)}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
