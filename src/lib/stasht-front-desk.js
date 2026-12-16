// Stasht Front Desk (the Contact Us widget, loaded in root.jsx) and its "Ask us…"
// button on product pages (Chris, 16 Dec 2026: moved off the catalogue cards).
//
// The button is a STAGING-ONLY demo for now: it renders only when the site was
// built with VITE_STASHT_ASK_US=on (set on the Railway staging environment, never
// on production), and only for products Stasht's catalogue knows. Stasht answers
// the lookup only for origins it has listed for this widget, so even a build with
// the flag on shows nothing anywhere else.
import { useEffect, useState } from 'react'
import { productPath } from '../data/catalogue'

// The same widget root.jsx loads (keep the two in step).
// Production's widget unless the build sets VITE_STASHT_WIDGET_ID (staging has its own
// widget, so testing there never switches anything on for the live site).
export const STASHT_WIDGET_ID = import.meta.env.VITE_STASHT_WIDGET_ID || 'w_rjsqmjyrar'
// Where the widget itself loads from: production Stasht Studio unless the build sets
// VITE_STASHT_WIDGET_HOST (staging: https://test.stasht.com, Stasht's staging Studio, so
// the staging site shows Front Desk changes before they reach production).
export const STASHT_WIDGET_HOST = (import.meta.env.VITE_STASHT_WIDGET_HOST || 'https://studio.stasht.com').replace(/\/+$/, '')

export const STASHT_ASK_US_ON = import.meta.env.VITE_STASHT_ASK_US === 'on'

const STASHT_API = (import.meta.env.VITE_STASHT_API_URL || 'https://restapi.stasht.com/api/react').replace(/\/+$/, '')

const BATCH = 50
const DEFAULT_LABEL = 'Ask us…'

// For the whole visit: product path -> Stasht product id (null = not in Stasht's
// catalogue, or still being looked up), so paging and filtering never ask twice.
const ids = new Map()
let label = DEFAULT_LABEL
let off = false // Stasht said no (not listed / not ready): stop asking this visit
const listeners = new Set()

function codeOf(product) {
  return typeof product.productCode === 'string' ? product.productCode.trim() : ''
}

async function lookUp(products) {
  const query = new URLSearchParams()
  for (const product of products) {
    query.append('paths[]', productPath(product))
    if (codeOf(product)) query.append('skus[]', codeOf(product))
  }
  try {
    const res = await fetch(`${STASHT_API}/widgets/${encodeURIComponent(STASHT_WIDGET_ID)}/ask/resolve?${query}`, {
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) {
      off = true
      return
    }
    const data = (await res.json())?.data ?? {}
    if (typeof data.label === 'string' && data.label.trim()) label = data.label.trim()
    const shown = []
    for (const product of products) {
      const id = data.by_path?.[productPath(product)] ?? (codeOf(product) ? data.by_sku?.[codeOf(product)] : undefined)
      const ok = Number.isInteger(id) && id > 0
      ids.set(productPath(product), ok ? id : null)
      if (ok) shown.push(id)
    }
    reportViews(shown)
  } catch {
    off = true // network or CORS refusal: no buttons
  }
  listeners.forEach((fn) => fn())
}

/**
 * Tells Stasht which products just showed an Ask us… button, for Front Desk's
 * "Ask us" report (card views; the tap itself is counted by the widget). A plain
 * form beacon, so the browser sends it without a CORS check and never waits on it.
 * Stasht counts each product once a day per visitor.
 */
function reportViews(productIds) {
  if (productIds.length === 0) return
  try {
    const body = new URLSearchParams({ event: 'view', surface: 'site' })
    for (const id of productIds.slice(0, BATCH)) body.append('product_ids[]', String(id))
    const url = `${STASHT_API}/widgets/${encodeURIComponent(STASHT_WIDGET_ID)}/ask-events`
    if (!(navigator.sendBeacon && navigator.sendBeacon(url, body))) {
      fetch(url, { method: 'POST', mode: 'no-cors', keepalive: true, body }).catch(() => {})
    }
  } catch {
    // never let counting get in the way of the page
  }
}

/**
 * The Ask us… button's label and a function giving a product's Stasht id (null:
 * no button). Looks up the products shown, 50 at a time, in the browser only.
 */
export function useStashtAsk(products) {
  const [, setVersion] = useState(0)

  useEffect(() => {
    if (!STASHT_ASK_US_ON) return undefined
    const bump = () => setVersion((v) => v + 1)
    listeners.add(bump)
    return () => listeners.delete(bump)
  }, [])

  useEffect(() => {
    if (!STASHT_ASK_US_ON || off || !Array.isArray(products)) return
    const todo = products.filter((p) => p && p.slug && p.categorySlug && !ids.has(productPath(p)))
    if (todo.length === 0) return
    for (const p of todo) ids.set(productPath(p), null) // being looked up
    for (let i = 0; i < todo.length; i += BATCH) lookUp(todo.slice(i, i + BATCH))
  }, [products])

  return {
    label,
    idFor: (product) => (STASHT_ASK_US_ON && product ? ids.get(productPath(product)) ?? null : null),
  }
}

/** Opens Front Desk about this product (the widget-loader.js API). */
export function askAbout(id, name) {
  try {
    return window.StashtFrontDesk?.ask?.({ id, name, surface: 'site', widget: STASHT_WIDGET_ID }) ?? false
  } catch {
    return false
  }
}
