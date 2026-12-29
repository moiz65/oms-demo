/** Mirrors backend/src/utils/branchHours.js so dashboard numbers match shift reports. */
const TIMEZONE = 'Asia/Karachi'

function clockToMinutes(value) {
  const match = /^(\d{1,2}):(\d{2})/.exec(String(value ?? '').trim())
  if (!match) return null
  return Number(match[1]) * 60 + Number(match[2])
}

export function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/**
 * Business date (YYYY-MM-DD, Pakistan time) of a timestamp for a branch.
 * Overnight shifts (e.g. 11:00 → 02:00) belong to the previous calendar date before closing.
 */
export function getBusinessDate(timestamp, branch) {
  const date = timestamp instanceof Date ? timestamp : new Date(timestamp)
  if (!Number.isFinite(date.getTime())) return ''

  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map(({ type, value }) => [type, value]),
  )
  const day = `${parts.year}-${parts.month}-${parts.day}`
  const openMins = clockToMinutes(branch?.opensAt)
  const closeMins = clockToMinutes(branch?.closesAt)
  const orderMins = Number(parts.hour) * 60 + Number(parts.minute)

  if (openMins != null && closeMins != null && openMins > closeMins && orderMins < closeMins) {
    return addDays(day, -1)
  }
  return day
}

