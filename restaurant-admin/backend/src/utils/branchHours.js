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

export { TIMEZONE }
