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

export function getOrderItemMealNames(item) {
  if (!Array.isArray(item.meals)) return []
  return item.meals.map((meal) => String(meal?.name || '').trim()).filter(Boolean)
}

export function getOrderItemDealLabels(item) {
  if (!Array.isArray(item.dealItems)) return []
  return item.dealItems
    .map((deal) => {
      const name = String(deal?.name || '').trim()
      const qty = Number(deal?.qty) || 1
      if (!name) return null
      return qty > 1 ? `${qty}× ${name}` : name
    })
    .filter(Boolean)
}

export function getOrderItemAddonNames(item, notes) {
  if (Array.isArray(item.addons)) {
    return item.addons.map((addon) => String(addon?.name || '').trim()).filter(Boolean)
  }
  const prefixes = [`${item.name} addons: `, `${item.name} extras: `]
  const line = String(notes || '').split('\n').map((value) => value.trim())
    .find((value) => prefixes.some((prefix) => value.startsWith(prefix)))
  if (!line) return []
  const prefix = prefixes.find((value) => line.startsWith(value))
  return line.slice(prefix.length).split(',')
    .map((value) => value.trim().replace(/\s*(?:\(\s*(?:rs\.?|pkr|₨)?\s*[\d.]+\s*\)|:\s*[\d.]+)$/i, '').trim())
    .filter(Boolean)
}

function isKnownLine(line) {
  return KNOWN_PREFIXES.some((prefix) => line.startsWith(prefix)) || isItemExtraLine(line)
}

export function parseOrderNotes(notes) {
  const empty = {
    deliveryType: null,
    address: null,
    branch: null,
    landmark: null,
    payment: null,
    alternatePhone: null,
    instructions: null,
    other: null,
  }

  if (!notes?.trim()) return empty

  const lines = notes.split('\n').map((l) => l.trim()).filter(Boolean)
  const result = { ...empty }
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
    } else if (!isKnownLine(line)) {
      otherLines.push(line)
    }
  }

  result.other = otherLines.length ? otherLines.join('\n') : null
  return result
}

export function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '')
}
