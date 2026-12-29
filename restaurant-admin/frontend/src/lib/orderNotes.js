const KNOWN_PREFIXES = [
  'Delivery type:',
  'Address:',
  'Branch:',
  'Landmark:',
  'Payment:',
  'Alternate phone:',
  'Instructions:',
  'Channel:',
]

function isItemExtraLine(line) {
  return / (addons|extras|Make it Meal): /.test(line) || / note: /.test(line)
}

function isKnownLine(line) {
  return KNOWN_PREFIXES.some((prefix) => line.startsWith(prefix)) || isItemExtraLine(line)
}

/**
 * Parse a single add-on token.
 * Supports:
 *   "Extra Cheese"             -> { name: 'Extra Cheese', price: null }
 *   "Extra Cheese (Rs 50)"     -> { name: 'Extra Cheese', price: 50 }
 *   "Extra Cheese:50"          -> { name: 'Extra Cheese', price: 50 }
 *   "Extra Cheese (50)"        -> { name: 'Extra Cheese', price: 50 }
 */
export function parseAddonToken(token) {
  const raw = String(token || '').trim()
  if (!raw) return null

  // name:price
  let m = raw.match(/^(.+?)\s*:\s*([\d.]+)$/)
  if (m) {
    const name = m[1].trim()
    const price = Number(m[2])
    if (name && Number.isFinite(price)) return { name, price }
  }

  // name (Rs 50) / name (PKR 50) / name (₨ 50) / name (50)
  m = raw.match(/^(.+?)\s*\(\s*(?:rs\.?|pkr|₨)?\s*([\d.]+)\s*\)$/i)
  if (m) {
    const name = m[1].trim()
    const price = Number(m[2])
    if (name && Number.isFinite(price)) return { name, price }
  }

  // just a name
  return { name: raw, price: null }
}

/**
 * Parse a comma-separated add-ons string into [{ name, price }].
 */
export function parseAddonsString(value) {
  if (!value) return []
  return String(value)
    .split(',')
    .map((token) => parseAddonToken(token))
    .filter(Boolean)
}

/**
 * Format a single add-on back into a notes-safe token.
 *   { name:'Extra Cheese', price:50 } -> "Extra Cheese (Rs 50)"
 *   { name:'Mayo' }                   -> "Mayo"
 */
export function formatAddonToken(addon) {
  if (!addon?.name) return ''
  const price = Number(addon.price)
  return Number.isFinite(price) && price > 0 ? `${addon.name} (Rs ${price})` : addon.name
}

/**
 * Parse checkout-style notes packed by the website (and admin manual entry).
 */
export function parseOrderNotes(notes) {
  const empty = {
    deliveryType: null,
    address: null,
    branch: null,
    landmark: null,
    payment: null,
    alternatePhone: null,
    instructions: null,
    channel: null,
    itemExtras: [],
    other: null,
    raw: notes || '',
  }

  if (!notes?.trim()) return empty

  const lines = notes.split('\n').map((l) => l.trim()).filter(Boolean)
  const result = { ...empty, itemExtras: [], raw: notes }
  const otherLines = []

  for (const line of lines) {
    if (line.startsWith('Delivery type:')) {
      result.deliveryType = line.slice('Delivery type:'.length).trim()
    } else if (line.startsWith('Address:')) {
      result.address = line.slice('Address:'.length).trim()
    } else if (line.startsWith('Branch:')) {
      result.branch = line.slice('Branch:'.length).trim()
    } else if (line.startsWith('Landmark:')) {
      result.landmark = line.slice('Landmark:'.length).trim()
    } else if (line.startsWith('Payment:')) {
      result.payment = line.slice('Payment:'.length).trim()
    } else if (line.startsWith('Alternate phone:')) {
      result.alternatePhone = line.slice('Alternate phone:'.length).trim()
    } else if (line.startsWith('Instructions:')) {
      result.instructions = line.slice('Instructions:'.length).trim()
    } else if (line.startsWith('Channel:')) {
      result.channel = line.slice('Channel:'.length).trim()
    } else if (isItemExtraLine(line)) {
      const addonsMatch = line.match(/^(.+?) (?:addons|extras): (.+)$/)
      const noteMatch = line.match(/^(.+?) note: (.+)$/)
      if (addonsMatch) {
        result.itemExtras.push({
          itemName: addonsMatch[1].trim(),
          type: 'addons',
          value: addonsMatch[2].trim(),
          addons: parseAddonsString(addonsMatch[2].trim()),
        })
      } else if (noteMatch) {
        result.itemExtras.push({
          itemName: noteMatch[1].trim(),
          type: 'note',
          value: noteMatch[2].trim(),
        })
      }
    } else if (!isKnownLine(line)) {
      otherLines.push(line)
    }
  }

  result.other = otherLines.length ? otherLines.join('\n') : null
  return result
}

/**
 * Build notes string for manual admin orders (same format as website).
 * Accepts either `addonNames` (strings) or `addons` (objects with name/price).
 */
export function buildManualOrderNotes({ freeNotes = '', items = [] } = {}) {
  const lines = []

  if (freeNotes.trim()) {
    lines.push(freeNotes.trim())
  }

  for (const item of items) {
    const name = item.name?.trim()
    if (!name) continue

    const addonTokens = Array.isArray(item.addons) && item.addons.length
      ? item.addons.map(formatAddonToken).filter(Boolean)
      : Array.isArray(item.addonNames)
        ? item.addonNames.map((n) => String(n).trim()).filter(Boolean)
        : []

    if (addonTokens.length) {
      lines.push(`${name} addons: ${addonTokens.join(', ')}`)
    }
    if (item.itemNote?.trim()) {
      lines.push(`${name} note: ${item.itemNote.trim()}`)
    }
  }

  return lines.length ? lines.join('\n') : undefined
}

/**
 * Return the add-ons + note for a given item.
 * `addons` here is a raw string; callers can `parseAddonsString(extras.addons)`.
 */
export function getItemExtras(parsed, itemName) {
  if (!parsed?.itemExtras?.length || !itemName) return { addons: null, note: null, addonList: [] }
  const extras = parsed.itemExtras.filter((e) => e.itemName === itemName)
  const addonEntry = extras.find((e) => e.type === 'addons')
  return {
    addons: addonEntry?.value || null,
    note: extras.find((e) => e.type === 'note')?.value || null,
    addonList: addonEntry?.addons || (addonEntry?.value ? parseAddonsString(addonEntry.value) : []),
  }
}

export function getItemAddons(item, parsed) {
  // An empty snapshot is authoritative; notes are only for older orders without one.
  const addons = Array.isArray(item?.addons)
    ? item.addons
    : getItemExtras(parsed, item?.name).addonList

  return addons
    .map((addon) => {
      const name = String(addon?.name ?? addon?.title ?? '').trim()
      const rawPrice = addon?.price ?? addon?.amount
      const price = rawPrice == null || rawPrice === '' ? null : Number(rawPrice)
      return { name, price: Number.isFinite(price) ? price : null }
    })
    .filter((addon) => addon.name)
}