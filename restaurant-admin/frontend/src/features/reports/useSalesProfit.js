import { useEffect, useState } from 'react'
import { useAppSelector } from '@/store/hooks'
import { selectAuth, selectSelectedBranchId } from '@/store/selectors'
import { usePermission } from '@/hooks/usePermission'
import { apiBranchParams } from '@/lib/branches'
import { fetchReportData } from '@/lib/api'

export function useSalesProfit({ allBranches = false, currentBusinessDay = false, refreshInterval = 0 } = {}) {
  const { token } = useAppSelector(selectAuth)
  const branchId = useAppSelector(selectSelectedBranchId)
  const { can } = usePermission()
  const allowed = can('reports.view')
  const [profit, setProfit] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token || !allowed) return
    let active = true
    let pending = false
    setProfit(null)
    setError('')
    async function load() {
      if (pending) return
      pending = true
      try {
        const report = await fetchReportData(token, 'sales', {
          ...(allBranches ? {} : apiBranchParams(branchId)),
          ...(currentBusinessDay ? { currentBusinessDay: 'true' } : {}),
        })
        if (!report.profit || (currentBusinessDay && report.currentBusinessDay !== true)) {
          throw new Error('Profit summary unavailable. Update and restart the backend.')
        }
        if (active) {
          setProfit(report.profit)
          setError('')
        }
      } catch (err) {
        if (active) setError(err.message || 'Could not load profit summary')
      } finally {
        pending = false
      }
    }
    load()
    const intervalId = refreshInterval ? window.setInterval(load, refreshInterval) : null
    return () => {
      active = false
      if (intervalId != null) window.clearInterval(intervalId)
    }
  }, [token, allowed, allBranches, branchId, currentBusinessDay, refreshInterval])

  return { allowed, profit, error }
}

export function profitSummaryRows(profit) {
  if (!profit) return []
  return [
    ['Delivered sales (including tax and delivery)', profit.sales],
    ['Product costs', profit.cost],
    ['Profit before expenses', profit.grossProfit],
    ['Unknown cost items', profit.unknownItems],
    ['Estimated cost items', profit.estimatedItems],
  ]
}
