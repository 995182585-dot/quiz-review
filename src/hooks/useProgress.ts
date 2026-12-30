import { useCallback, useEffect, useState } from 'react'
import { getBankStats, type QuestionStat } from '../data/storage'

export function useBankStats(bankId: string | undefined) {
  const [stats, setStats] = useState<QuestionStat[]>([])
  const [loading, setLoading] = useState(true)

  const reload = useCallback(async () => {
    if (!bankId) {
      setStats([])
      setLoading(false)
      return
    }
    const rows = await getBankStats(bankId)
    setStats(rows)
    setLoading(false)
  }, [bankId])

  useEffect(() => {
    void reload()
  }, [reload])

  return { stats, loading, reload }
}
