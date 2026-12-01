import { useLoaderData } from 'react-router'
import Catalogue from '../pages/Catalogue'
import { catalogueProducts } from '../data/catalogue'
import { pageMeta } from '../seo'
import { hidePrices } from '../lib/web-prices'

export async function loader() {
  const { webPriceVisibility } = await import('../lib/site-settings.server.js')
  const shown = await webPriceVisibility()
  const data = await catalogueData()
  if (shown.regular && shown.sale) return data
  return { ...data, products: hidePrices(data.products, shown) }
}

async function catalogueData() {
  // 1. Live DB (Railway SSR and local dev with DATABASE_URL)
  try {
    const { getDb } = await import('../lib/db.server.js')
    const { getAllProducts, listCategoryTree } = await import('../db/queries.js')
    const db = await getDb()
    const [products, dbCategories] = await Promise.all([getAllProducts(db), listCategoryTree(db)])
    if (products.length > 0) return { products, dbCategories }
  } catch {}
  // 2. Read products.json directly from disk — bypasses Vite's module cache
  try {
    const { readFileSync } = await import('node:fs')
    const { resolve } = await import('node:path')
    const products = JSON.parse(readFileSync(resolve('src/data/products.json'), 'utf8'))
    if (products.length > 0) return { products, dbCategories: [] }
  } catch {}
  // 3. Static module import (last resort)
  return { products: catalogueProducts, dbCategories: [] }
}

export const meta = () => pageMeta({
  title: 'Trim, Mouldings & Interior Doors Catalogue',
  description: 'Browse over 500 in-stock trim profiles, mouldings and interior doors. Filter by availability, wood species, profile type and width. Delivery throughout Toronto, the GTA and York Region.',
  path: '/products',
})

export default function Route() {
  const { products, dbCategories = [] } = useLoaderData()
  return <Catalogue products={products} dbCategories={dbCategories} />
}
