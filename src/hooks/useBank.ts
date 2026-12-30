import { useCallback, useEffect, useState } from 'react'
import { getBank, listBanks } from '../data/bankRepository'
import type { Bank, BankIndexEntry } from '../data/schema'

export function useBankList() {
  const [banks, setBanks] = useState<BankIndexEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    try {
      const entries = await listBanks()
      setBanks(entries)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : '题库清单加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  return { banks, loading, error, reload }
}

export function useBank(bankId: string | undefined) {
  const [bank, setBank] = useState<Bank | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (!bankId) {
      setBank(null)
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const data = await getBank(bankId)
      setBank(data)
      setError(data ? null : '题库不存在或文件损坏')
    } catch (err) {
      setError(err instanceof Error ? err.message : '题库加载失败')
    } finally {
      setLoading(false)
    }
  }, [bankId])

  useEffect(() => {
    void reload()
  }, [reload])

  return { bank, loading, error, reload }
}
