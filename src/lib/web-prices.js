/**
 * Removes prices from product data before it goes to the public site, so a
 * hidden price is not in the page either. Used only by the public routes;
 * the admin, print catalogues and exports keep the prices.
 */
const PRICE_KEYS = ['price', 'salePrice', 'priceFrom', 'salePriceFrom']

export function withoutPrices(product) {
  const out = { ...product }
  for (const k of PRICE_KEYS) delete out[k]
  if (Array.isArray(product.partIds)) {
    out.partIds = product.partIds.map(({ price: _price, salePrice: _sale, ...rest }) => rest)
  }
  return out
}

export const hidePrices = (products) => products.map(withoutPrices)
