export function ProgressRing({
  value,
  size = 128,
  stroke = 10,
  label,
  sublabel
}: {
  value: number
  size?: number
  stroke?: number
  label?: string
  sublabel?: string
}) {
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(1, value))
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className="stroke-zinc-200 dark:stroke-zinc-800"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped)}
          className="stroke-blue-600 transition-[stroke-dashoffset] duration-500 dark:stroke-blue-400"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="text-xl font-semibold leading-6">{label ?? `${Math.round(clamped * 100)}%`}</div>
          {sublabel ? (
            <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">{sublabel}</div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
