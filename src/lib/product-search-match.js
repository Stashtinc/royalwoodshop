/**
 * Smart matching for the Product Search box on the catalogue page.
 *
 * - Every word typed must match, in any order ("moulding cap" = "cap moulding").
 * - Searches product code, name, Part IDs, species, size, category,
 *   sub-category, description and SEO text. Code and name count for more.
 * - Codes ignore punctuation: "AP 1 1/4" and "AP-1-1/4" find the same products.
 * - "molding" finds "moulding", and a plural finds the singular ("baseboards").
 * - A small typo still finds the word ("bassboard" finds "baseboard").
 *
 * Pure functions with no imports, so it runs in the browser.
 */

const index = new WeakMap()

/** Lower case, no accents, British "moulding", punctuation turned into spaces. */
export function foldText(s) {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/molding/g, 'moulding')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** Letters and digits only, for matching codes typed with or without dashes. */
const compact = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')

/** Edit distance between two words, stopping early once it passes max. */
function withinEdits(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return false
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let best = i
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (cur[j] < best) best = cur[j]
    }
    if (best > max) return false
    prev = cur
  }
  return prev[b.length] <= max
}

function build(p) {
  const primary = foldText([p.productCode, p.name].join(' '))
  const others = [
    ...(p.partNumbers ?? []),
    p.slug,
    p.category,
    ...(p.subcategories ?? []),
    ...(p.species ?? []),
    p.size,
    p.description,
    p.seoTitle,
    p.seoDescription,
  ].filter(Boolean)
  const secondary = foldText(others.join(' '))
  const all = `${primary} ${secondary}`
  return {
    primary,
    primaryWords: primary.split(' '),
    secondary,
    secondaryWords: secondary.split(' '),
    words: [...new Set(all.split(' ').filter(Boolean))],
    allCompact: compact([p.productCode, p.name, ...others].join('')),
    primaryCompact: compact([p.productCode, p.name].join('')),
  }
}

/** How well one typed word matches: 3 in code or name, 1 elsewhere, 0.5 for a typo, 0 for none. */
function wordScore(t, idx) {
  if (t.length === 1) {
    if (idx.primaryWords.includes(t)) return 3
    if (idx.secondaryWords.includes(t)) return 1
    return 0
  }
  if (idx.primary.includes(t)) return 3
  if (idx.secondary.includes(t)) return 1
  if (t.length > 3 && t.endsWith('s')) {
    const singular = t.slice(0, -1)
    if (idx.primary.includes(singular)) return 3
    if (idx.secondary.includes(singular)) return 1
  }
  if (t.length >= 5) {
    const max = t.length >= 8 ? 2 : 1
    if (idx.words.some((w) => withinEdits(t, w, max))) return 0.5
  }
  return 0
}

/**
 * How well a product matches what was typed. Higher is better; -1 means no match.
 * Only meaningful for a non-empty query.
 */
export function searchScore(product, query) {
  const words = foldText(query).split(' ').filter(Boolean)
  if (words.length === 0) return 0
  let idx = index.get(product)
  if (!idx) {
    idx = build(product)
    index.set(product, idx)
  }

  let total = 0
  for (const t of words) {
    const s = wordScore(t, idx)
    if (s === 0) {
      total = -1
      break
    }
    total += s
  }
  if (total >= 0) return total

  // Code typed as one piece, e.g. "AP114X212" for AP-1-1/4X2-1/2.
  const raw = compact(query)
  if (raw.length >= 4 && idx.allCompact.includes(raw)) {
    return idx.primaryCompact.includes(raw) ? 5 : 2
  }
  return -1
}
