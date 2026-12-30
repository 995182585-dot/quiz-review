import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useBankList } from '../hooks/useBank'
import {
  createSubject,
  exportBank,
  importBank,
  removeImportedBank,
  type ImportResult
} from '../data/bankRepository'
import { EmptyState } from '../components/EmptyState'
import { PageSkeleton } from '../components/PageSkeleton'
import { PageHeader, SectionTitle } from '../components/Layout'
import { BookIcon, DownloadIcon, EditIcon, TrashIcon, UploadIcon } from '../components/Icons'

function download(filename: string, text: string) {
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export default function BankManager() {
  const { banks, loading, reload } = useBankList()
  const fileRef = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const [detail, setDetail] = useState<string[]>([])
  const [subject, setSubject] = useState('')
  const [term, setTerm] = useState('2026-2027-1')
  const [busy, setBusy] = useState(false)

  function report(result: ImportResult) {
    if (!result.ok) {
      setMessage('导入失败，请检查题库格式。')
      setDetail(result.errors.slice(0, 8).map((error) => `${error.path}：${error.message}`))
      return
    }
    setMessage(
      `导入成功：新增 ${result.added} 题${result.skipped > 0 ? `，跳过 ${result.skipped} 题重复题` : ''}。`
    )
    setDetail(result.warnings.slice(0, 6).map((warning) => `${warning.path}：${warning.message}`))
    void reload()
  }

  async function handleFile(file: File) {
    setBusy(true)
    try {
      const raw: unknown = JSON.parse(await file.text())
      const result = await importBank(raw)
      report(result)
    } catch {
      setMessage('导入失败：文件不是合法的 JSON。')
      setDetail([])
    } finally {
      setBusy(false)
    }
  }

  async function handleDemo() {
    setBusy(true)
    try {
      const response = await fetch(`${import.meta.env.BASE_URL.replace(/\/$/, '')}/banks/_sample-new-subject.json`)
      if (!response.ok) {
        setMessage('演示题库文件不存在。')
        return
      }
      const raw: unknown = await response.json()
      const result = await importBank(raw)
      report(result)
    } catch {
      setMessage('演示题库加载失败。')
    } finally {
      setBusy(false)
    }
  }

  async function handleCreate() {
    if (!subject.trim()) {
      setMessage('请先填写学科名称。')
      return
    }
    const bank = await createSubject(subject.trim(), term.trim())
    setSubject('')
    setMessage(`已新建学科“${bank.subject}”，可以进入题库编辑添加题目。`)
    await reload()
  }

  async function handleExport(bankId: string) {
    const bank = await exportBank(bankId)
    if (!bank) {
      setMessage('导出失败：题库不存在。')
      return
    }
    download(`${bank.bankId}.json`, JSON.stringify(bank, null, 2))
    setMessage('题库已导出为 JSON。')
  }

  async function handleRemove(bankId: string, name: string) {
    const ok = window.confirm(`删除“${name}”及其练习记录？内置题库不受影响。`)
    if (!ok) return
    await removeImportedBank(bankId)
    setMessage('已删除导入的题库。')
    await reload()
  }

  if (loading) return <PageSkeleton />

  return (
    <div className="pb-8">
      <PageHeader title="题库管理" subtitle="导入、新建、导出题库" backTo="/" />

      <SectionTitle title="导入题库" />
      <section className="card space-y-3 p-4">
        <p className="text-xs leading-5 text-zinc-500 dark:text-zinc-400">
          支持本平台题库 JSON。导入时按题目 id 与“题型 + 题干”去重，重复题会被跳过而不是删除。
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="btn-primary flex-1"
            disabled={busy}
          >
            <UploadIcon className="h-4 w-4" />
            选择 JSON 文件
          </button>
          <button
            type="button"
            onClick={() => void handleDemo()}
            className="btn-secondary flex-1"
            disabled={busy}
          >
            导入演示学科
          </button>
        </div>
      </section>

      <SectionTitle title="新建学科" />
      <section className="card space-y-2 p-4">
        <label className="block text-xs text-zinc-500 dark:text-zinc-400">
          学科名称
          <input
            className="input mt-1"
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            placeholder="例如：数据结构基础"
          />
        </label>
        <label className="block text-xs text-zinc-500 dark:text-zinc-400">
          学期
          <input
            className="input mt-1"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="2026-2027-1"
          />
        </label>
        <button type="button" onClick={() => void handleCreate()} className="btn-primary w-full">
          创建并开始编辑
        </button>
      </section>

      {message ? (
        <div className="mt-3 rounded-xl bg-blue-50 px-3 py-2 text-sm text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
          {message}
          {detail.length > 0 ? (
            <ul className="mt-1 list-inside list-disc text-xs leading-5">
              {detail.map((item) => (
                <li key={item} className="break-words">
                  {item}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <SectionTitle title={`我的题库（${banks.length}）`} />
      {banks.length === 0 ? (
        <EmptyState title="还没有题库" description="导入 JSON 或新建学科后即可开始。" />
      ) : (
        <div className="space-y-2">
          {banks.map((entry) => (
            <div key={entry.bankId} className="card p-3">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-300">
                  <BookIcon />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-sm font-semibold">{entry.subject}</span>
                    {entry.imported ? (
                      <span className="chip bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                        已导入
                      </span>
                    ) : (
                      <span className="chip bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                        内置
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    {entry.term} · {entry.questionCount} 题 · {entry.bankId}
                  </div>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <Link to={`/subject/${entry.bankId}`} className="btn-secondary flex-1 text-xs">
                  进入
                </Link>
                <Link to={`/editor/${entry.bankId}`} className="btn-secondary flex-1 text-xs">
                  <EditIcon className="h-4 w-4" />
                  编辑
                </Link>
                <button
                  type="button"
                  onClick={() => void handleExport(entry.bankId)}
                  className="btn-secondary flex-1 text-xs"
                >
                  <DownloadIcon className="h-4 w-4" />
                  导出
                </button>
                {entry.imported ? (
                  <button
                    type="button"
                    onClick={() => void handleRemove(entry.bankId, entry.subject)}
                    className="btn-secondary text-xs text-red-600"
                    aria-label="删除题库"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) void handleFile(file)
          event.target.value = ''
        }}
      />
    </div>
  )
}
