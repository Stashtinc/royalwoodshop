import { eq } from 'drizzle-orm'
import { getDb } from './db.server.js'
import { siteSettings } from '../db/schema.js'

export const SHOW_WEB_PRICES = 'show_web_prices'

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
