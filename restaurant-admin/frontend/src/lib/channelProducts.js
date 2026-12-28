export function priceProductForChannel(product, channel) {
  const apply = (item, override) => override == null || override === ''
    ? item
    : {
        ...item, price: Number(override), discountedPrice: null, channelPriceOverride: true,
        channelOriginalPrice: item.price, channelOriginalDiscountedPrice: item.discountedPrice,
      }
  return {
    ...apply(product, product.channelSettings?.[channel]?.price),
    variations: product.variations?.map((variation) =>
      apply(variation, variation.channelPrices?.[channel]),
    ) ?? null,
  }
}

export function isDealEnabledForChannel(deal, productsById, channel) {
  return (deal.items || []).every((item) => {
    if (!item.productId) return true
    const product = productsById.get(item.productId)
    return !product || product.channelSettings?.[channel]?.enabled !== false
  })
}
