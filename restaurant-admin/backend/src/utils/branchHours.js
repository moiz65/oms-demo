const TIMEZONE = 'Asia/Karachi'

/** Parse "HH:mm" or "H:mm" into minutes from midnight, or null. */
export function parseClockToMinutes(value) {
  const raw = String(value || '').trim()
  if (!raw) return null
  const match = raw.match(/^(\d{1,2}):(\d{2})$/)
  if (!match) return null
  const h = Number(match[1])
  const m = Number(match[2])
  if (!Number.isFinite(h) || !Number.isFinite(m) || h > 23 || m > 59) return null
  return h * 60 + m
}

export function formatClockLabel(value) {
  const mins = parseClockToMinutes(value)
  if (mins == null) return ''
  const h24 = Math.floor(mins / 60)
  const m = mins % 60
  const period = h24 >= 12 ? 'PM' : 'AM'
  const h12 = h24 % 12 || 12
  return `${h12}:${String(m).padStart(2, '0')} ${period}`
}

export function formatHoursRange(opensAt, closesAt) {
  const openLabel = formatClockLabel(opensAt)
  const closeLabel = formatClockLabel(closesAt)
  if (openLabel && closeLabel) return `${openLabel} – ${closeLabel}`
  return ''
}

/** Current minutes-from-midnight in Asia/Karachi. */
export function karachiMinutesNow(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now)
  const hour = Number(parts.find((p) => p.type === 'hour')?.value || 0)
  const minute = Number(parts.find((p) => p.type === 'minute')?.value || 0)
  return hour * 60 + minute
}

/**
 * Whether ordering is allowed for this shift window.
 * Missing open/close → always open (legacy branches).
 * Supports overnight (open 11:00, close 02:00).
 */
export function isWithinOrderHours(opensAt, closesAt, now = new Date()) {
  const openMins = parseClockToMinutes(opensAt)
  const closeMins = parseClockToMinutes(closesAt)
  if (openMins == null || closeMins == null) return true
  if (openMins === closeMins) return true

  const nowMins = karachiMinutesNow(now)

  if (openMins < closeMins) {
    // Same-day window e.g. 09:00–22:00
    return nowMins >= openMins && nowMins < closeMins
  }
  // Overnight e.g. 11:00–02:00
  return nowMins >= openMins || nowMins < closeMins
}

export function closedMessage(opensAt, closesAt, branchName = 'Restaurant') {
  const range = formatHoursRange(opensAt, closesAt)
  if (range) {
    return `${branchName} is closed right now. Ordering hours: ${range} (Pakistan time).`
  }
  return `${branchName} is closed right now. Please try again during opening hours.`
}

export function withOpenState(branch, now = new Date()) {
  if (!branch) return branch
  const opensAt = branch.opensAt || null
  const closesAt = branch.closesAt || null
  const isOpen = isWithinOrderHours(opensAt, closesAt, now)
  const hoursLabel = formatHoursRange(opensAt, closesAt) || branch.hours || ''
  return {
    ...branch,
    opensAt,
    closesAt,
    isOpen,
    hours: hoursLabel || branch.hours || '',
    closedMessage: isOpen ? null : closedMessage(opensAt, closesAt, branch.name || 'Restaurant'),
  }
}

/** Today’s calendar date in Asia/Karachi as YYYY-MM-DD. */
export function karachiDateString(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

export function getBusinessDateForOrder(createdAt, opensAt, closesAt) {
  if (!createdAt) return ''
  const timestamp = createdAt instanceof Date ? createdAt : new Date(createdAt)
  if (!Number.isFinite(timestamp.getTime())) return ''

  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(timestamp).map(({ type, value }) => [type, value]),
  )
  const date = `${parts.year}-${parts.month}-${parts.day}`
  const openMins = parseClockToMinutes(opensAt)
  const closeMins = parseClockToMinutes(closesAt)
  const orderMins = Number(parts.hour) * 60 + Number(parts.minute)

  if (openMins != null && closeMins != null && openMins > closeMins && orderMins < closeMins) {
    return addDaysToDateString(date, -1)
  }
  return date
}

function addDaysToDateString(dateStr, days) {
  const [y, m, d] = String(dateStr).split('-').map(Number)
  const utc = new Date(Date.UTC(y, m - 1, d + days))
  const yy = utc.getUTCFullYear()
  const mm = String(utc.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(utc.getUTCDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

function clockToSqlTime(value, fallback = '00:00') {
  const mins = parseClockToMinutes(value)
  if (mins == null) {
    const fb = parseClockToMinutes(fallback) ?? 0
    const h = Math.floor(fb / 60)
    const m = fb % 60
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`
  }
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`
}

/**
 * Shift window for a business day (Pakistan calendar date).
 * Overnight e.g. open 11:00 close 02:00 on 2026-10-22 →
 *   2026-10-22 11:00:00 inclusive → 2026-10-23 02:00:00 exclusive.
 * Missing hours → full calendar day 00:00 → next day 00:00.
 */
export function getShiftWindowForDate(opensAt, closesAt, businessDate) {
  const date = String(businessDate || '').trim() || karachiDateString()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('Invalid business date')
  }

  const openMins = parseClockToMinutes(opensAt)
  const closeMins = parseClockToMinutes(closesAt)
  const hasHours = openMins != null && closeMins != null && openMins !== closeMins

  if (!hasHours) {
    const start = `${date} 00:00:00`
    const end = `${addDaysToDateString(date, 1)} 00:00:00`
    return {
      businessDate: date,
      start,
      end,
      overnight: false,
      opensAt: null,
      closesAt: null,
      label: `${date} (full day)`,
      hoursLabel: 'Full day (no shift hours set)',
    }
  }

  const overnight = openMins > closeMins
  const start = `${date} ${clockToSqlTime(opensAt)}`
  const endDate = overnight ? addDaysToDateString(date, 1) : date
  const end = `${endDate} ${clockToSqlTime(closesAt)}`
  const hoursLabel = formatHoursRange(opensAt, closesAt)

  return {
    businessDate: date,
    start,
    end,
    overnight,
    opensAt: String(opensAt).trim(),
    closesAt: String(closesAt).trim(),
    label: overnight ? `${date} ${hoursLabel} (overnight)` : `${date} ${hoursLabel}`,
    hoursLabel,
  }
}

export { TIMEZONE }
