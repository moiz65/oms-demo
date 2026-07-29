export const ORDER_ADDONS = [
  { id: 'a1', name: 'Extra Cheese', price: 150 },
  { id: 'a2', name: 'Double Meat', price: 250 },
  { id: 'a3', name: 'Add Fries', price: 200 },
  { id: 'a4', name: 'Extra Sauce', price: 50 },
]

export function getAddonById(id) {
  return ORDER_ADDONS.find((addon) => addon.id === id)
}

export function calcAddonsTotal(addonIds = []) {
  return addonIds.reduce((sum, id) => {
    const addon = getAddonById(id)
    return sum + (addon?.price || 0)
  }, 0)
}

export function getAddonNames(addonIds = []) {
  return addonIds
    .map((id) => getAddonById(id)?.name)
    .filter(Boolean)
}
