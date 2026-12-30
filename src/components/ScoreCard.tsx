export function ScoreCard({
  score,
  maxScore,
  label,
  sublabel
}: {
  score: number
  maxScore: number
  label?: string
  sublabel?: string
}) {
  const percent = maxScore > 0 ? score / maxScore : 0
  return (
    <div className="card overflow-hidden">
      <div className="bg-gradient-to-br from-blue-600 to-blue-500 px-5 py-6 text-white">
        <div className="text-sm opacity-90">{label ?? '模拟考试成绩'}</div>
        <div className="mt-1 flex items-end gap-2">
          <span className="text-4xl font-bold leading-none">{Math.round(score * 10) / 10}</span>
          <span className="pb-0.5 text-sm opacity-90">/ {maxScore} 分</span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/25">
          <div
            className="h-full rounded-full bg-white"
            style={{ width: `${Math.max(0, Math.min(100, percent * 100))}%` }}
          />
        </div>
        {sublabel ? <div className="mt-2 text-xs opacity-90">{sublabel}</div> : null}
      </div>
    </div>
  )
}
