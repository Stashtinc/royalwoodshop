import { eq } from 'drizzle-orm'
import { getDb } from './db.server.js'
import { siteSettings } from '../db/schema.js'

import { SHOW_WEB_PRICES, SHOW_SALE_PRICES } from './site-setting-keys.js'

export { SHOW_WEB_PRICES, SHOW_SALE_PRICES }

/** The stored value for a key, or the fallback when it is missing or the database cannot be read. */
export async function getSetting(key, fallback) {
  try {
    const db = await getDb()
    const [row] = await db.select().from(siteSettings).where(eq(siteSettings.key, key)).limit(1)
    return row ? row.value : fallback
  } catch {
    return fallback
  }
}

export async function setSetting(key, value) {
  const db = await getDb()
  const now = new Date()
  await db.insert(siteSettings).values({ key, value, updatedAt: now })
    .onConflictDoUpdate({ target: siteSettings.key, set: { value, updatedAt: now } })
}

/**
 * Whether prices show on the public website. Off unless the switch is on, and
 * off when the database cannot be read, so a failure never exposes prices.
 * Print catalogues and the admin do not use this.
 */
export async function webPricesOn() {
  return (await getSetting(SHOW_WEB_PRICES, 'false')) === 'true'
}

/**
 * What the public website may show. Regular prices follow the prices switch.
 * Sale prices need the prices switch on and their own switch on.
 */
export async function webPriceVisibility() {
  const regular = await webPricesOn()
  const sale = regular && (await getSetting(SHOW_SALE_PRICES, 'false')) === 'true'
  return { regular, sale }
}
