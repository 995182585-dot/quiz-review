import { NavLink, useNavigate } from 'react-router-dom'
import type { ReactNode } from 'react'
import { BackIcon, ChartIcon, HomeIcon, SettingsIcon, StarIcon } from './Icons'

const navItems = [
  { to: '/', label: '首页', icon: HomeIcon },
  { to: '/stats', label: '统计', icon: ChartIcon },
  { to: '/settings', label: '设置', icon: SettingsIcon }
]

export function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-zinc-100 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <header className="sticky top-0 z-30 hidden border-b border-zinc-200 bg-white/90 backdrop-blur lg:block dark:border-zinc-800 dark:bg-zinc-950/90">
        <div className="mx-auto flex h-14 max-w-app items-center justify-between px-6">
          <NavLink to="/" className="flex items-center gap-2 font-semibold">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-600 text-sm text-white">
              题
            </span>
            离线题库复习
          </NavLink>
          <nav className="flex items-center gap-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm ${
                    isActive
                      ? 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                      : 'text-zinc-600 dark:text-zinc-300'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <NavLink
              to="/manage"
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 text-sm ${
                  isActive
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`
              }
            >
              题库
            </NavLink>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-app px-4 pb-24 pt-3 sm:px-5 lg:px-6 lg:pb-12">
        {children}
      </main>
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white/95 backdrop-blur lg:hidden dark:border-zinc-800 dark:bg-zinc-950/95">
        <div className="mx-auto grid max-w-md grid-cols-3">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-xs ${
                    isActive ? 'text-blue-600 dark:text-blue-400' : 'text-zinc-500 dark:text-zinc-400'
                  }`
                }
              >
                <Icon className="h-5 w-5" />
                {item.label}
              </NavLink>
            )
          })}
        </div>
      </nav>
    </div>
  )
}

export function PageHeader({
  title,
  subtitle,
  backTo,
  actions
}: {
  title: string
  subtitle?: string
  backTo?: string
  actions?: ReactNode
}) {
  const navigate = useNavigate()
  return (
    <div className="mb-4 flex items-start gap-2 pt-1">
      <button
        type="button"
        aria-label="返回"
        onClick={() => (backTo ? navigate(backTo) : navigate(-1))}
        className="btn-ghost -ml-2 mt-0.5 h-11 w-11 shrink-0 rounded-full px-0"
      >
        <BackIcon />
      </button>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-xl font-semibold leading-7">{title}</h1>
        {subtitle ? (
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">{subtitle}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-1">{actions}</div> : null}
    </div>
  )
}

export function BottomActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 px-4 pt-2 backdrop-blur lg:hidden dark:border-zinc-800 dark:bg-zinc-950/95">
      <div className="mx-auto flex max-w-app items-center gap-2 pb-2">{children}</div>
    </div>
  )
}

export function SectionTitle({
  title,
  extra
}: {
  title: string
  extra?: ReactNode
}) {
  return (
    <div className="mb-2 mt-5 flex items-center justify-between">
      <h2 className="text-sm font-semibold text-zinc-500 dark:text-zinc-400">{title}</h2>
      {extra}
    </div>
  )
}

export function MiniStat({
  label,
  value,
  icon
}: {
  label: string
  value: string
  icon?: ReactNode
}) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 dark:bg-zinc-900">
      {icon ? <span className="text-blue-600 dark:text-blue-400">{icon}</span> : null}
      <div>
        <div className="text-lg font-semibold leading-6">{value}</div>
        <div className="text-xs text-zinc-500 dark:text-zinc-400">{label}</div>
      </div>
    </div>
  )
}

export { StarIcon }
