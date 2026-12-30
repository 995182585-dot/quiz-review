import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useSettings } from '../hooks/useSettings'
import {
  clearProgress,
  exportBackup,
  importBackup,
  type ProgressBackup
} from '../data/storage'
import { PageHeader, SectionTitle } from '../components/Layout'
import { ChevronRightIcon, DownloadIcon, TrashIcon, UploadIcon } from '../components/Icons'

function download(filename: string, text: string) {
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

function Row({
  title,
  description,
  children
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <div className="text-sm font-medium">{title}</div>
        {description ? (
          <div className="mt-0.5 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
            {description}
          </div>
        ) : null}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

function Toggle({
  checked,
  onChange,
  label
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="grid h-11 w-14 shrink-0 place-items-center"
    >
      <span
        className={`relative block h-7 w-12 rounded-full transition-colors ${
          checked ? 'bg-blue-600' : 'bg-zinc-300 dark:bg-zinc-700'
        }`}
      >
        <span
          className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
            checked ? 'left-[22px]' : 'left-0.5'
          }`}
        />
      </span>
    </button>
  )
}

export default function Settings() {
  const settings = useSettings((state) => state.settings)
  const update = useSettings((state) => state.update)
  const fileRef = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge')

  async function handleExport() {
    const backup = await exportBackup()
    download(`network-review-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(backup, null, 2))
    setMessage('备份已导出到下载目录。')
  }

  async function handleImport(file: File) {
    try {
      const text = await file.text()
      const raw = JSON.parse(text) as ProgressBackup
      if (!raw || raw.version !== 1 || !Array.isArray(raw.stats)) {
        setMessage('导入失败：不是本应用的备份文件。')
        return
      }
      await importBackup(raw, importMode)
      setMessage(importMode === 'replace' ? '已覆盖并恢复备份。' : '已合并备份数据。')
      await useSettings.getState().load()
    } catch {
      setMessage('导入失败：文件不是合法的 JSON。')
    }
  }

  async function handleClear() {
    const ok = window.confirm('将清空所有练习记录、错题、收藏、考试记录和导入题库，且无法恢复。确定继续？')
    if (!ok) return
    await clearProgress()
    setMessage('已清空所有本地数据。')
  }

  return (
    <div className="pb-8">
      <PageHeader title="设置" subtitle="所有数据都保存在本机" backTo="/" />

      <SectionTitle title="阅读" />
      <div className="card divide-y divide-zinc-100 dark:divide-zinc-800">
        <div className="px-4 py-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">正文字号</span>
            <span className="text-sm font-semibold text-blue-600 dark:text-blue-400">
              {settings.fontSize}px
            </span>
          </div>
          <input
            type="range"
            min={14}
            max={22}
            step={1}
            value={settings.fontSize}
            onChange={(event) => void update({ fontSize: Number(event.target.value) })}
            className="mt-3 w-full accent-blue-600"
            aria-label="正文字号"
          />
          <p className="mt-2 rounded-lg bg-zinc-50 px-3 py-2 text-sm dark:bg-zinc-800/60">
            示例：网络互联技术基础复习重点
          </p>
        </div>

        <Row title="主题" description="跟随系统时会自动切换深色">
          <select
            className="min-h-[44px] rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            value={settings.theme}
            onChange={(event) =>
              void update({ theme: event.target.value as 'system' | 'light' | 'dark' })
            }
            aria-label="主题"
          >
            <option value="system">跟随系统</option>
            <option value="light">浅色</option>
            <option value="dark">深色</option>
          </select>
        </Row>

        <Row title="滑动翻页" description="在答题页左右滑动切换上一题 / 下一题">
          <Toggle
            checked={settings.swipe}
            onChange={(value) => void update({ swipe: value })}
            label="滑动翻页"
          />
        </Row>
      </div>

      <SectionTitle title="判分" />
      <div className="card divide-y divide-zinc-100 dark:divide-zinc-800">
        <Row title="多选漏选计半分" description="关闭时多选必须完全正确才得分">
          <Toggle
            checked={settings.partialMultiple}
            onChange={(value) => void update({ partialMultiple: value })}
            label="多选漏选计半分"
          />
        </Row>
        <Row title="只看待复核题目" description="练习池只保留标记为待复核的题目">
          <Toggle
            checked={settings.onlyReview}
            onChange={(value) => void update({ onlyReview: value })}
            label="只看待复核题目"
          />
        </Row>
        <Row title="错题移出阈值" description="连续答对指定次数后自动移出错题本">
          <select
            className="min-h-[44px] rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            value={settings.wrongThreshold}
            onChange={(event) => void update({ wrongThreshold: Number(event.target.value) })}
            aria-label="错题移出阈值"
          >
            {[1, 2, 3, 4].map((value) => (
              <option key={value} value={value}>
                连对 {value} 次
              </option>
            ))}
          </select>
        </Row>
      </div>

      <SectionTitle title="数据" />
      <div className="card divide-y divide-zinc-100 dark:divide-zinc-800">
        <Row title="导出备份" description="包含练习记录、收藏、错题、考试与导入题库">
          <button type="button" onClick={() => void handleExport()} className="btn-secondary text-sm">
            <DownloadIcon className="h-4 w-4" />
            导出
          </button>
        </Row>
        <Row title="导入备份" description="可选择合并或覆盖现有数据">
          <div className="flex items-center gap-2">
            <select
              className="min-h-[44px] rounded-lg border border-zinc-300 bg-white px-2 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-900"
              value={importMode}
              onChange={(event) => setImportMode(event.target.value as 'merge' | 'replace')}
              aria-label="导入方式"
            >
              <option value="merge">合并</option>
              <option value="replace">覆盖</option>
            </select>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="btn-secondary text-sm"
            >
              <UploadIcon className="h-4 w-4" />
              导入
            </button>
          </div>
        </Row>
        <Row title="清空练习数据" description="练习记录、错题、收藏、考试记录全部删除">
          <button type="button" onClick={() => void handleClear()} className="btn-secondary text-sm text-red-600">
            <TrashIcon className="h-4 w-4" />
            清空
          </button>
        </Row>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) void handleImport(file)
          event.target.value = ''
        }}
      />

      {message ? (
        <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
          {message}
        </p>
      ) : null}

      <SectionTitle title="题库" />
      <Link to="/manage" className="card flex items-center justify-between px-4 py-3 text-sm">
        <span>题库管理 · 导入 / 新建 / 导出</span>
        <ChevronRightIcon className="h-5 w-5 text-zinc-400" />
      </Link>

      <p className="mt-4 text-center text-xs leading-5 text-zinc-400 dark:text-zinc-500">
        网络互联技术基础 · 离线复习平台
        <br />
        数据存储于浏览器 IndexedDB，清理浏览器数据会导致记录丢失。
      </p>
    </div>
  )
}
