import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { setOrders } from '@/store/slices/ordersSlice'
import { setCustomers } from '@/store/slices/customersSlice'
import { logout } from '@/store/slices/authSlice'
import { selectAuth, selectSelectedBranchId } from '@/store/selectors'
import { fetchCustomers, fetchOrders, isUnauthorizedError } from '@/lib/api'
import { hasPermission } from '@/lib/permissions'
import { onLiveChange } from '@/lib/liveEvents'
import { apiBranchParams } from '@/lib/branches'
import { formatOrderId } from '@/lib/formatters'

const POLL_INTERVAL_MS = 15_000
const ALARM_REPEAT_MS = 6_000
const NEW_ORDER_TOAST_ID = 'new-pending-orders'

// Three loud pulses of a two-note alarm with harmonics, so it is clearly heard in a busy kitchen.
export function playNewOrderChime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    ctx.resume?.().catch(() => {})
    const now = ctx.currentTime
    const PULSES = 3
    const PULSE_GAP = 0.45
    const NOTES = [988, 1319]
    const HARMONICS = [1, 2, 3]
    const PEAK = 0.2

    for (let p = 0; p < PULSES; p++) {
      NOTES.forEach((freq, n) => {
        const start = now + p * PULSE_GAP + n * 0.1
        const end = start + 0.3
        HARMONICS.forEach((mult, h) => {
          const osc = ctx.createOscillator()
          const gain = ctx.createGain()
          osc.type = 'square'
          osc.frequency.value = freq * mult
          const level = PEAK / (h + 1) / (mult > 1 ? 2 : 1)
          gain.gain.setValueAtTime(0.0001, start)
          gain.gain.exponentialRampToValueAtTime(level, start + 0.01)
          gain.gain.exponentialRampToValueAtTime(0.0001, end)
          osc.connect(gain)
          gain.connect(ctx.destination)
          osc.start(start)
          osc.stop(end + 0.02)
        })
      })
    }
    const totalMs = (PULSES * PULSE_GAP + 0.5) * 1000
    window.setTimeout(() => ctx.close().catch(() => {}), totalMs + 500)
  } catch {
    // ignore audio failures (autoplay policy, etc.)
  }
}

export function OrdersCustomersSync() {
  const dispatch = useAppDispatch()
  const { token, isAuthenticated, user } = useAppSelector(selectAuth)
  const permissions = user?.permissions
  const selectedBranchId = useAppSelector(selectSelectedBranchId)
  const knownIdsRef = useRef(null)
  const alarmRef = useRef(null)

  // Keeps ringing every ALARM_REPEAT_MS while any order is still pending.
  const startAlarm = () => {
    if (alarmRef.current) return
    alarmRef.current = window.setInterval(playNewOrderChime, ALARM_REPEAT_MS)
  }
  const stopAlarm = () => {
    if (!alarmRef.current) return
    window.clearInterval(alarmRef.current)
    alarmRef.current = null
  }

  useEffect(() => {
    knownIdsRef.current = null
  }, [selectedBranchId])

  useEffect(() => {
    if (!isAuthenticated || !token) return
    if (!hasPermission(permissions, 'orders.view') && !hasPermission(permissions, 'pos.view')) return

    let active = true
    const branchParams = apiBranchParams(selectedBranchId)

    async function load(showError = false) {
      try {
        const safe = (p) =>
          p.catch((err) => {
            if (isUnauthorizedError(err)) throw err
            return []
          })

        const [orders, customers] = await Promise.all([
          safe(fetchOrders(token, branchParams)),
          safe(fetchCustomers(token, branchParams)),
        ])
        if (!active) return

        const pending = orders.filter((o) => o.status === 'pending')
        const isFirstLoad = knownIdsRef.current === null
        const fresh = isFirstLoad
          ? pending
          : pending.filter((o) => !knownIdsRef.current.has(o.id))

        if (fresh.length > 0) {
          const first = fresh[0]
          const title =
            fresh.length === 1
              ? `New order ${formatOrderId(first.id)}`
              : `${fresh.length} new orders waiting`
          toast.warning(title, {
            id: NEW_ORDER_TOAST_ID,
            description:
              'Not received yet — open Orders → Pending and set status to Received.',
            duration: 6000,
            action: {
              label: 'View',
              onClick: () => {
                window.location.assign('/orders?tab=pending')
              },
            },
          })
          if (!isFirstLoad) playNewOrderChime()
        }

        knownIdsRef.current = new Set(orders.map((o) => o.id))

        if (pending.length === 0) {
          toast.dismiss(NEW_ORDER_TOAST_ID)
          stopAlarm()
        } else {
          startAlarm()
        }

        dispatch(setOrders(orders))
        dispatch(setCustomers(customers))
      } catch (err) {
        if (!active) return
        if (isUnauthorizedError(err)) {
          dispatch(logout())
          toast.error('Session expired. Please sign in again.')
          return
        }
        if (showError) toast.error('Failed to load orders and customers')
      }
    }

    load(true)
    const intervalId = window.setInterval(() => load(false), POLL_INTERVAL_MS)

    const stopLive = onLiveChange('orders', () => load(false))

    return () => {
      active = false
      stopLive()
      window.clearInterval(intervalId)
      stopAlarm()
    }
  }, [dispatch, isAuthenticated, token, selectedBranchId])

  return null
}
