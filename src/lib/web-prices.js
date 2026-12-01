/**
 * Removes prices from product data before it goes to the public site, so a
 * hidden price is not in the page either. Used only by the public routes;
 * the admin, print catalogues and exports keep the prices.
 *
 * `shown` says which kinds of price may stay: { regular, sale }. With no
 * argument, every price is removed (used for the snapshot bundled into the
 * site's JavaScript).
 */
const NONE = { regular: false, sale: false }
const REGULAR_KEYS = ['price', 'priceFrom']
const SALE_KEYS = ['salePrice', 'salePriceFrom']

export function withoutPrices(product, shown = NONE) {
  const drop = [...(shown.regular ? [] : REGULAR_KEYS), ...(shown.sale ? [] : SALE_KEYS)]
  const out = { ...product }
  for (const k of drop) delete out[k]
  if (Array.isArray(product.partIds)) {
    out.partIds = product.partIds.map((p) => {
      const part = { ...p }
      if (!shown.regular) delete part.price
      if (!shown.sale) delete part.salePrice
      return part
    })
  }
  return out
}

export const hidePrices = (products, shown = NONE) => products.map((p) => withoutPrices(p, shown))
