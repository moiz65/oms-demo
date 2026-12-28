export function getBannerLayout(layout) {
  return {
    showLabel: layout?.showLabel !== false,
    showName: layout?.showName !== false,
    showDescription: layout?.showDescription !== false,
    showCount: layout?.showCount !== false,
    showIcon: layout?.showIcon !== false,
    mobileHeight: layout?.mobileHeight == null ? '' : String(layout.mobileHeight),
    desktopHeight: layout?.desktopHeight == null ? '' : String(layout.desktopHeight),
  }
}

export function stageCategoryBanner(current, category, changes) {
  const next = { ...current }
  const draft = { ...current[category.id], ...changes }
  for (const key of ['image', 'bannerIcon', 'bannerIconImage']) {
    if (draft[key] === (category[key] || '')) delete draft[key]
  }
  if (draft.bannerLayout && JSON.stringify(getBannerLayout(draft.bannerLayout)) === JSON.stringify(getBannerLayout(category.bannerLayout))) {
    delete draft.bannerLayout
  }
  if (Object.keys(draft).length === 0) delete next[category.id]
  else next[category.id] = draft
  return next
}
