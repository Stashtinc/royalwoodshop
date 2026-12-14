import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useRouteLoaderData, useSearchParams } from 'react-router'
import EyeIcon from '../components/EyeIcon'
import SearchResultsList from '../components/SearchResultsList'
import { searchScore } from '../lib/product-search-match'
import { askAbout, useStashtAsk } from '../lib/stasht-front-desk'

// The Advanced search link and its fields are hidden. Set to true to show them again.
const SHOW_ADVANCED_SEARCH = false
import { srcSet, thumbSrc, imageFit, showImageFallback, imageFallbackRef } from '../lib/images'
import {
  productPath, catalogueProducts as snapshotProducts,
  categoryTree, speciesFacet, availabilityFacet, availabilityKeys, subKeysOf, catsOf,
  CATEGORY_BY_SLUG,
} from '../data/catalogue'

const DEFAULT_PAGE_SIZE = 16

/**
 * The sidebar selection implied by the URL.
 *
 * Two ways in, both landing in the same place:
 *   /products?category=interior-doors   — the Products menu
 *   /products/interior-doors            — the category route, via initialCategory
 *
 * Selecting a category means ticking every subcategory under it, because that
 * is what the sidebar's own category checkbox does; this keeps a menu click and
 * a click in the sidebar producing an identical state rather than two similar
 * ones.
 *
 * Comma-separated slugs are accepted so /products?category=a,b is possible
 * later without changing the contract.
 */
function allSubKeys(tree) {
  const keys = new Set()
  for (const cat of tree) {
    for (const sub of cat.subcategories) keys.add(`${cat.name}::${sub}`)
  }
  return keys
}

function subsFromUrl({ initialCategory, categoryParam, subParam, tree, nameOfSlug = (slug) => CATEGORY_BY_SLUG[slug] }) {
  const wanted = new Set()
  if (initialCategory) wanted.add(initialCategory)
  for (const slug of (categoryParam || '').split(',')) {
    const name = nameOfSlug(slug.trim())
    if (name) wanted.add(name)
  }

  // No filter specified → all categories selected
  if (wanted.size === 0 && !subParam) return allSubKeys(tree)

  const keys = new Set()
  for (const cat of tree) {
    if (wanted.size > 0 && !wanted.has(cat.name)) continue
    if (subParam) {
      if (cat.subcategories.includes(subParam)) keys.add(`${cat.name}::${subParam}`)
    } else {
      for (const sub of cat.subcategories) keys.add(`${cat.name}::${sub}`)
    }
  }
  return keys
}

const countBy = (rows) => rows.reduce((counts, product) => {
  // Counted under every heading it browses under, once each.
  for (const cat of catsOf(product)) counts[cat] = (counts[cat] || 0) + 1
  // A product under two sub-categories is counted under both — it genuinely
  // belongs in both lists, and the category total still counts it once.
  for (const key of subKeysOf(product)) counts[key] = (counts[key] || 0) + 1
  return counts
}, {})

function CustomSelect({ value, onChange, options }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const selected = options.find((o) => o.value === value) ?? options[0]

  useEffect(() => {
    if (!open) return
    function handleClick(e) {
      if (!ref.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open])

  function handleKey(e) {
    if (e.key === 'Escape') setOpen(false)
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen((o) => !o) }
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        onKeyDown={handleKey}
        className="flex w-full items-center justify-between rounded-lg border border-gray-300 px-3 py-2.5 font-sans text-sm text-gray-900 outline-none focus:border-royal-blue"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span>{selected?.label}</span>
        <svg
          width="12" height="12" viewBox="0 0 12 12" fill="none"
          className={`shrink-0 text-gray-400 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        >
          <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <ul
          role="listbox"
          className="absolute z-50 mt-1 w-full overflow-auto rounded-lg border border-gray-200 bg-white py-1 shadow-lg"
          style={{ maxHeight: '240px' }}
        >
          {options.map((o) => (
            <li
              key={o.value}
              role="option"
              aria-selected={o.value === value}
              onClick={() => { onChange(o.value); setOpen(false) }}
              className={`cursor-pointer px-3 py-2 font-sans text-sm transition-colors hover:bg-gray-50 ${o.value === value ? 'font-semibold text-royal-blue' : 'text-gray-900'}`}
            >
              {o.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function SearchIcon({ className = '' }) {
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" fill="none" className={className} xmlns="http://www.w3.org/2000/svg">
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.5" />
      <line x1="12.7" y1="12.7" x2="17" y2="17" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

function GridIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="1" width="6" height="6" rx="1" fill="currentColor" />
      <rect x="9" y="1" width="6" height="6" rx="1" fill="currentColor" />
      <rect x="1" y="9" width="6" height="6" rx="1" fill="currentColor" />
      <rect x="9" y="9" width="6" height="6" rx="1" fill="currentColor" />
    </svg>
  )
}

function ListIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="2" width="14" height="3" rx="1" fill="currentColor" />
      <rect x="1" y="7" width="14" height="3" rx="1" fill="currentColor" />
      <rect x="1" y="12" width="14" height="3" rx="1" fill="currentColor" />
    </svg>
  )
}

function Highlight({ text, query }) {
  if (!text || !query.trim()) return text
  const q = query.trim()
  const idx = String(text).toLowerCase().indexOf(q.toLowerCase())
  if (idx === -1) return text
  const s = String(text)
  return (
    <>
      {s.slice(0, idx)}
      <mark className="rounded-sm bg-yellow-200 px-0 text-inherit not-italic">{s.slice(idx, idx + q.length)}</mark>
      {s.slice(idx + q.length)}
    </>
  )
}

function LoadingSpinner() {
  return (
    <div className="flex justify-center py-8">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-gray-200 border-t-royal-blue" aria-label="Loading more products" />
    </div>
  )
}

const AVAILABILITY_PILL = {
  in_stock:      { label: 'Stock Item',       className: 'bg-green-100 text-green-800' },
  quick_ship:    { label: 'Quick Ship',     className: 'bg-amber-100 text-amber-800' },
  made_to_order: { label: 'Made-to-Order',  className: 'bg-gray-100 text-gray-600' },
}

function AvailabilityPill({ availability, className = '' }) {
  if (!availability) return null
  const pill = AVAILABILITY_PILL[availability]
  if (!pill) return null
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-sans text-xs font-medium ${pill.className} ${className}`}>
      {pill.label}
    </span>
  )
}

/** Admin-only view count beside the edit pencil. */
function Views({ product }) {
  return (
    <span title="Product page views on this site (from Oct 13, 2026)"
      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 font-sans text-[11px] font-medium text-amber-700">
      <EyeIcon size={11} /> {Number(product.views ?? 0).toLocaleString('en-CA')}
    </span>
  )
}

/**
 * Stasht Front Desk's "Ask us…" (staging-only demo, src/lib/stasht-front-desk.js):
 * opens the chat about this product. A small left-aligned outlined button under the
 * card's details (Chris, 14 Dec 2026: the full-width buttons overpowered the catalogue).
 * Outside the card's link, so it is its own button and never navigates.
 */
function AskUsButton({ product, ask }) {
  const short = ask.label.replace(/[\s.…]+$/u, '') || 'Ask us'
  return (
    <button
      type="button"
      data-stasht-ask={ask.id}
      aria-label={`${short} about ${product.name}`}
      onClick={() => askAbout(ask.id, product.name)}
      className="rounded-md border border-royal-blue bg-white px-3 py-1.5 font-sans text-[13px] leading-[18px] font-medium text-royal-blue transition-colors hover:bg-royal-blue hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-royal-blue"
    >
      {ask.label}
    </button>
  )
}

const CARD_CLASS = 'group relative flex flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white transition-shadow duration-300 hover:shadow-lg'

function ProductCard({ product, query = '', isAdmin = false, ask = null }) {
  if (ask) {
    return (
      <div className={CARD_CLASS}>
        <Link to={productPath(product)} className="flex flex-1 flex-col">
          <ProductCardBody product={product} query={query} isAdmin={isAdmin} />
        </Link>
        <div className="-mt-1.5 px-4 pb-4">
          <AskUsButton product={product} ask={ask} />
        </div>
      </div>
    )
  }
  return (
    <Link to={productPath(product)} className={CARD_CLASS}>
      <ProductCardBody product={product} query={query} isAdmin={isAdmin} />
    </Link>
  )
}

function ProductCardBody({ product, query, isAdmin }) {
  return (
    <>
      {/* Profile drawings are wide technical illustrations — contain, never
          crop, or the detail a customer is reading gets cut off. */}
      <div className={`aspect-[4/3] w-full overflow-hidden bg-white ${imageFit(product.imageRole).pad ? 'p-4' : ''}`}>
        {product.image ? (
          <img
            src={product.image}
            srcSet={srcSet(product.image, product.imageWidth) ?? undefined}
            sizes="(min-width: 1024px) 300px, (min-width: 640px) 45vw, 90vw"
            alt={`${product.name}${product.productCode ? ` (${product.productCode})` : ''} profile drawing`}
            loading="lazy"
            className={`h-full w-full ${imageFit(product.imageRole).className} transition-transform duration-300 group-hover:scale-105`}
            ref={imageFallbackRef}
            onError={(e) => showImageFallback(e.currentTarget)}
          />
        ) : null}
        <div
          className="h-full w-full items-center justify-center bg-gray-50"
          style={{ display: product.image ? 'none' : 'flex' }}
        >
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none" className="text-gray-300">
            <rect x="6" y="10" width="36" height="28" rx="3" stroke="currentColor" strokeWidth="2"/>
            <circle cx="17" cy="20" r="4" stroke="currentColor" strokeWidth="2"/>
            <path d="M6 32l10-8 8 6 6-5 12 9" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
          </svg>
        </div>
      </div>
      {(availabilityKeys(product).length > 0 || product.salePrice) && (
        <div className="absolute top-3 left-3 flex flex-col gap-1">
          {product.salePrice && (
            <span className="inline-flex w-fit items-center rounded-full bg-red-500 px-2.5 py-0.5 font-sans text-xs font-medium text-white">
              On Sale
            </span>
          )}
          {availabilityKeys(product).map((key) => (
            <AvailabilityPill key={key} availability={key} />
          ))}
        </div>
      )}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-1">
          <p className="font-serif text-base leading-snug font-medium text-tundora"><Highlight text={product.name} query={query} /></p>
          {isAdmin && product.dbId && (
            <div className="flex shrink-0 items-center gap-1">
              <Views product={product} />
              <Link
                to={`/admin/products/${product.dbId}`}
                onClick={(e) => e.stopPropagation()}
                title="Edit product"
                className="shrink-0 rounded-md border border-amber-300 bg-amber-50 p-1 text-amber-600 hover:bg-amber-100"
              >
                <svg width="11" height="11" viewBox="0 0 14 14" fill="none">
                  <path d="M9.5 1.5l3 3-8 8H1.5v-3l8-8z" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </Link>
            </div>
          )}
        </div>
        <div className="mt-auto flex flex-col gap-0.5 font-sans text-xs text-gray-500">
          <p>
            <span className="font-medium text-gray-700">Product Code </span>
            <Highlight text={product.productCode} query={query} />
          </p>
          {product.size && (
            <p>
              <span className="font-medium text-gray-700">Size </span>
              {product.size}
            </p>
          )}
          {product.priceFrom != null ? (
            <p className="mt-1 font-sans text-sm font-semibold text-tundora">
              <span className="font-normal text-gray-500">From </span>
              {product.salePriceFrom != null ? (
                <>
                  <span className="text-red-600">${product.salePriceFrom.toFixed(2)}</span>
                  <span className="ml-1.5 text-xs font-normal text-gray-400 line-through">${product.priceFrom.toFixed(2)}</span>
                </>
              ) : (
                <span>${product.priceFrom.toFixed(2)}</span>
              )}
            </p>
          ) : product.price != null && (
            <p className="mt-1 font-sans text-sm font-semibold text-tundora">
              {product.salePrice != null ? (
                <>
                  <span className="text-red-600">${Number(product.salePrice).toFixed(2)}</span>
                  <span className="ml-1.5 text-xs font-normal text-gray-400 line-through">${Number(product.price).toFixed(2)}</span>
                </>
              ) : (
                <span>${Number(product.price).toFixed(2)}</span>
              )}
            </p>
          )}
        </div>
      </div>
    </>
  )
}

function ProductRow({ product, query = '', isAdmin = false }) {
  return (
    <Link
      to={productPath(product)}
      className="group flex gap-5 rounded-2xl border border-gray-100 bg-white p-4 transition-shadow duration-300 hover:shadow-lg"
    >
      <div className="h-28 w-28 shrink-0 overflow-hidden rounded-xl bg-white p-2">
        {product.image ? (
          <img
            src={thumbSrc(product.image, product.imageWidth)}
            alt={`${product.name}${product.productCode ? ` (${product.productCode})` : ''} profile drawing`}
            loading="lazy"
            className="h-full w-full object-contain"
            ref={imageFallbackRef}
            onError={(e) => showImageFallback(e.currentTarget)}
          />
        ) : null}
        <div
          className="h-full w-full items-center justify-center bg-gray-50 rounded-lg"
          style={{ display: product.image ? 'none' : 'flex' }}
        >
          <svg width="32" height="32" viewBox="0 0 48 48" fill="none" className="text-gray-300">
            <rect x="6" y="10" width="36" height="28" rx="3" stroke="currentColor" strokeWidth="2"/>
            <circle cx="17" cy="20" r="4" stroke="currentColor" strokeWidth="2"/>
            <path d="M6 32l10-8 8 6 6-5 12 9" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
          </svg>
        </div>
      </div>
      <div className="flex flex-1 flex-col justify-center gap-1.5">
        <p className="font-sans text-xs font-bold tracking-wide text-royal-blue uppercase">
          {product.subcategory}
        </p>
        <div className="flex items-start justify-between gap-2">
          <p className="font-serif text-lg leading-snug font-medium text-tundora"><Highlight text={product.name} query={query} /></p>
          {isAdmin && product.dbId && (
            <div className="flex shrink-0 items-center gap-1">
              <Views product={product} />
              <Link
                to={`/admin/products/${product.dbId}`}
                onClick={(e) => e.stopPropagation()}
                title="Edit product"
                className="shrink-0 rounded-md border border-amber-300 bg-amber-50 p-1 text-amber-600 hover:bg-amber-100"
              >
                <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
                  <path d="M9.5 1.5l3 3-8 8H1.5v-3l8-8z" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </Link>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 font-sans text-sm text-gray-500">
          <p>
            <span className="font-medium text-gray-700">Product Code </span>
            <Highlight text={product.productCode} query={query} />
          </p>
          {product.size && (
            <p>
              <span className="font-medium text-gray-700">Size </span>
              {product.size}
            </p>
          )}
          {product.availability
            ? <AvailabilityPill availability={product.availability} />
            : product.material && (
              <p>
                <span className="font-medium text-gray-700">Material </span>
                {product.material}
              </p>
            )}
        </div>
      </div>
    </Link>
  )
}

export default function Catalogue({ initialCategory = null, products = null, dbCategories = [] }) {
  const { isAdmin = false } = useRouteLoaderData('root') ?? {}
  // Products come from the loader (Postgres at build time). The snapshot is the
  // fallback so this component still renders on its own.
  const allProducts = products ?? snapshotProducts
  const categoryCounts = useMemo(() => countBy(allProducts), [allProducts])
  // Categories and sub-categories with no products are left out of the filter.
  const catalogueCategoryOrder = useMemo(
    () => categoryTree(allProducts, dbCategories)
      .map((cat) => ({ ...cat, subcategories: cat.subcategories.filter((sub) => categoryCounts[`${cat.name}::${sub}`]) }))
      .filter((cat) => categoryCounts[cat.name]),
    [allProducts, dbCategories, categoryCounts],
  )
  const speciesOptions = useMemo(() => speciesFacet(allProducts), [allProducts])
  const availabilityOptions = useMemo(() => availabilityFacet(allProducts), [allProducts])
  const [searchParams] = useSearchParams()
  // A URL slug names a category as the database has it: the admin's category list first, then the
  // products' own category slugs, then the static map. The static names can drift from the live ones.
  const nameOfSlug = (slug) => dbCategories.find((c) => c.slug === slug)?.name
    ?? allProducts.find((p) => p.categorySlug === slug)?.category
    ?? CATEGORY_BY_SLUG[slug] ?? null
  const [search, setSearch] = useState('')
  const [productCode, setProductCode] = useState(() => searchParams.get('code') || '')
  const [sizeCategory, setSizeCategory] = useState('All')
  // Door height in inches (80), or 'All'. Shown as pills when a door style is in view.
  const [heightFilter, setHeightFilter] = useState('All')
  const [species, setSpecies] = useState('All')
  const [availability, setAvailability] = useState('All')
  // Seeded from initialCategory only — never from the query string. /products
  // is prerendered without one, so reading ?category= here would make the
  // client's first render disagree with the served HTML and trip a hydration
  // mismatch. The effect below applies it a beat later instead.
  const [selectedSubs, setSelectedSubs] = useState(() =>
    subsFromUrl({ initialCategory, categoryParam: null, tree: catalogueCategoryOrder, nameOfSlug }),
  )
  const [expandedCats, setExpandedCats] = useState(new Set())
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [view, setView] = useState('grid')
  // Most popular first by default; "Product code" is the old alphanumeric order.
  const [sortOrder, setSortOrder] = useState(() => (searchParams.get('sort') === 'code' ? 'code' : 'popular'))
  const [suggestOpen, setSuggestOpen] = useState(false)
  const navigate = useNavigate()
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const resultsRef = useRef(null)
  const sidebarRef = useRef(null)
  const sentinelRef = useRef(null)

  useEffect(() => {
    const sidebar = sidebarRef.current
    if (!sidebar || typeof ResizeObserver === 'undefined') return
    const obs = new ResizeObserver(([entry]) => {
      const h = entry.contentRect.height
      // Grid: ~300px per card row. Use 4 cols at lg, 2 at smaller — assume 4.
      // List: ~120px per row.
      const rowHeight = view === 'list' ? 128 : 300
      const cols = view === 'list' ? 1 : 4
      const rows = Math.max(2, Math.ceil(h / rowHeight))
      setPageSize(rows * cols)
    })
    obs.observe(sidebar)
    return () => obs.disconnect()
  }, [view])

  // A search result link can deep-link straight to a product via ?code=; re-sync
  // if the query param changes while already on this page (client-side nav).
  useEffect(() => {
    const code = searchParams.get('code')
    if (code) {
      setProductCode(code)
      setPage(1)
    }
  }, [searchParams])

  // Same for the category and subcategory. The URL is the source of truth for
  // which categories are ticked, so navigating from Products > Interior Doors
  // to Products > Door Hardware replaces the selection rather than adding to
  // it. ?sub=<name> narrows to a single subcategory (used by landing pages).
  // Manual sidebar clicks do not touch the URL, so they are never clobbered.
  const categoryParam = searchParams.get('category')
  const subParam = searchParams.get('sub')
  // Sidebar picks are remembered against this history entry, so Back from a
  // product returns to the same sub-category rather than the whole category.
  const { key: historyKey } = useLocation()
  const savedKey = `rws-catalogue-subs:${historyKey}`
  useEffect(() => {
    let saved = null
    try { saved = JSON.parse(sessionStorage.getItem(savedKey) ?? 'null') } catch {}
    const known = new Set(catalogueCategoryOrder.flatMap((c) => c.subcategories.map((sub) => `${c.name}::${sub}`)))
    setSelectedSubs(
      Array.isArray(saved) && saved.some((k) => known.has(k))
        ? new Set(saved.filter((k) => known.has(k)))
        : subsFromUrl({ initialCategory, categoryParam, subParam, tree: catalogueCategoryOrder, nameOfSlug }),
    )
    setPage(1)
  }, [categoryParam, subParam, initialCategory, catalogueCategoryOrder, savedKey])

  function rememberSubs(next) {
    try { sessionStorage.setItem(savedKey, JSON.stringify([...next])) } catch {}
    return next
  }

  function withPageReset(setter) {
    return (value) => {
      setter(value)
      setPage(1)
    }
  }

  function toggleSub(category, sub) {
    const key = `${category}::${sub}`
    setSelectedSubs((prev) => {
      const everything = allSubKeys(catalogueCategoryOrder)
      const categorySubs = [...(catalogueCategoryOrder.find((c) => c.name === category)?.subcategories ?? [])]
        .map((sub) => `${category}::${sub}`)
      // Everything, or a whole category, is ticked: the first pick narrows to just that sub
      const wholeCategory = prev.size === categorySubs.length && categorySubs.every((k) => prev.has(k))
      if (prev.size >= everything.length || wholeCategory) return rememberSubs(new Set([key]))
      // Otherwise add or remove this sub, leaving the others as they are
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      // Unticking the last one restores everything, so the list is never empty
      if (next.size === 0) return rememberSubs(new Set(everything))
      return rememberSubs(next)
    })
    setPage(1)
  }

  function toggleCategory(category, subs) {
    setSelectedSubs((prev) => {
      const keys = subs.map((sub) => `${category}::${sub}`)
      // Exclusively selected = only this category's subs are in the set
      const exclusivelySelected =
        keys.length > 0 &&
        keys.every((k) => prev.has(k)) &&
        prev.size === keys.length
      if (exclusivelySelected) {
        // Toggle off — restore all categories
        return rememberSubs(allSubKeys(catalogueCategoryOrder))
      }
      // Exclusively select this category — deselect everything else
      return rememberSubs(new Set(keys))
    })
    setPage(1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Phone and tablet: tapping a category opens its sub-category list in the panel.
  // Choosing a sub-category is what loads products and closes the panel.
  // Desktop keeps the sidebar behaviour.
  function openCategoryOnMobile(category, subs) {
    if (typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches) {
      return toggleCategory(category, subs)
    }
    // Phone: one tap opens the list and selects every sub-category in it.
    toggleExpanded(category)
    setSelectedSubs(rememberSubs(new Set(subs.map((sub) => `${category}::${sub}`))))
  }

  // Phone and tablet: tapping a sub-category loads just that sub-category and closes the panel.
  function loadSubOnMobile(category, sub) {
    if (typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches) {
      return toggleSub(category, sub)
    }
    setSelectedSubs(rememberSubs(new Set([`${category}::${sub}`])))
    setPage(1)
    setFilterOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function toggleExpanded(catName) {
    setExpandedCats((prev) => {
      const next = new Set(prev)
      if (next.has(catName)) next.delete(catName)
      else next.add(catName)
      return next
    })
  }

  function clearFilters() {
    setSearch('')
    setProductCode('')
    setSizeCategory('All')
    setHeightFilter('All')
    setSpecies('All')
    setAvailability('All')
    setSelectedSubs(rememberSubs(allSubKeys(catalogueCategoryOrder)))
    setPage(1)
  }

  const totalSubCount = useMemo(
    () => catalogueCategoryOrder.reduce((s, cat) => s + cat.subcategories.length, 0),
    [catalogueCategoryOrder],
  )

  const hasActiveFilters =
    Boolean(search.trim()) ||
    Boolean(productCode.trim()) ||
    sizeCategory !== 'All' ||
    heightFilter !== 'All' ||
    species !== 'All' ||
    availability !== 'All' ||
    selectedSubs.size < totalSubCount

  const filtered = useMemo(() => {
    const searchTerm = search.trim()
    const codeTerm = productCode.trim().toLowerCase()

    return allProducts.filter((product) => {
      if (searchTerm && searchScore(product, searchTerm) < 0) return false
      if (codeTerm && !product.productCode.toLowerCase().includes(codeTerm)) return false
      if (sizeCategory !== 'All' && product.sizeCategory !== sizeCategory) return false
      if (heightFilter !== 'All' && !(product.heights ?? []).includes(heightFilter)) return false
      if (species !== 'All' && !(product.species ?? []).includes(species) && !(species === 'Flex' && product.flexAvailability)) return false
      // Availability is per species, so a profile in stock in poplar and made
      // to order in walnut answers to both filters.
      if (availability !== 'All' && !availabilityKeys(product).includes(availability)) return false
      const productSubKeys = subKeysOf(product)
      if (productSubKeys.length > 0) {
        if (!productSubKeys.some((key) => selectedSubs.has(key))) return false
      } else {
        // Product has no sub-category — show it whenever its top-level category is selected
        const cats = new Set(catsOf(product))
        if (![...selectedSubs].some((k) => cats.has(k.split('::')[0]))) return false
      }
      return true
    })
  }, [allProducts, search, productCode, sizeCategory, heightFilter, species, availability, selectedSubs])

  // Heights that exist in the catalogue, smallest first.
  const heightOptions = useMemo(
    () => [...new Set(allProducts.flatMap((p) => p.heights ?? []))].sort((a, b) => a - b),
    [allProducts],
  )
  // Height pills belong to the categories that carry heights (the doors), whatever they are named:
  // shown while a sub-category of one of them is in view.
  // Keyed by sub-category, as the sidebar keys its selection: the row shows only while a
  // sub-category that has products with heights is selected.
  const heightSubs = useMemo(() => {
    const keys = new Set()
    for (const p of allProducts) {
      if (!(p.heights ?? []).length) continue
      for (const key of p.heightKeys ?? []) keys.add(key)
    }
    return keys
  }, [allProducts])
  const showHeights = heightOptions.length > 0 && [...selectedSubs].some((k) => heightSubs.has(k))

  // The closest matches while typing, shown under the search box.
  const suggestions = useMemo(() => {
    const term = search.trim()
    if (!term) return []
    return allProducts
      .map((product) => ({ product, score: searchScore(product, term) }))
      .filter((x) => x.score >= 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map(({ product }) => ({
        label: product.name,
        group: 'Product',
        path: `/products/${product.categorySlug}/${product.slug}`,
      }))
  }, [allProducts, search])

  const sorted = useMemo(() => {
    const catIndex = Object.fromEntries(catalogueCategoryOrder.map((c, i) => [c.name, i]))
    const searchTerm = search.trim()
    return [...filtered].sort((a, b) =>
      ((catIndex[a.category] ?? 99) - (catIndex[b.category] ?? 99))
      // While searching, the closest matches come first within each category.
      || (searchTerm ? searchScore(b, searchTerm) - searchScore(a, searchTerm) : 0)
      || (sortOrder === 'popular' ? (b.views ?? 0) - (a.views ?? 0) : 0))
  }, [filtered, catalogueCategoryOrder, sortOrder, search])

  const visibleCount = page * pageSize
  const hasMore = visibleCount < sorted.length
  const pageItems = sorted.slice(0, visibleCount)
  // Staging-only "Ask us…" on the cards shown (nothing unless VITE_STASHT_ASK_US=on).
  const stashtAsk = useStashtAsk(view === 'grid' ? pageItems : null)

  // Phone: the category being viewed, so its sub-categories can be tapped as pills.
  const phoneCat = useMemo(() => {
    const cats = new Set([...selectedSubs].map((k) => k.split('::')[0]))
    return cats.size === 1 ? catalogueCategoryOrder.find((c) => c.name === [...cats][0]) ?? null : null
  }, [selectedSubs, catalogueCategoryOrder])

  // Each product sits under the category the customer is browsing: its own
  // category if that is selected, otherwise the selected category it belongs to.
  const groupFor = (product) => {
    const keys = subKeysOf(product).filter((key) => selectedSubs.has(key))
    if (keys.length === 0) return product.category
    const own = keys.find((key) => key.split('::')[0] === product.category)
    return (own ?? keys[0]).split('::')[0]
  }
  const grouped = catalogueCategoryOrder
    .map((cat) => ({ name: cat.name, items: pageItems.filter((p) => groupFor(p) === cat.name) }))
    .filter((group) => group.items.length > 0)

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel || !hasMore) return
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setPage((p) => p + 1) },
      { rootMargin: '300px' },
    )
    obs.observe(sentinel)
    return () => obs.disconnect()
  }, [hasMore, visibleCount])

  return (
    <section className="w-full bg-[#fbfbfb] py-16 lg:py-24">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-12 px-6 lg:px-8">
        <div className="flex flex-col gap-5">
          <h1 className="font-serif text-3xl font-bold text-royal-blue lg:text-[36px]">
            Products Catalogue
          </h1>
        </div>

        <div className="flex flex-col gap-10 lg:flex-row lg:items-start">
          {/* Mobile flyout backdrop */}
          {filterOpen && (
            <div
              className="fixed inset-0 z-40 bg-black/40 lg:hidden"
              onClick={() => setFilterOpen(false)}
              aria-hidden="true"
            />
          )}

          <aside
            ref={sidebarRef}
            className={
              filterOpen
                ? 'fixed inset-y-0 left-0 z-50 flex w-[min(85vw,320px)] flex-col bg-white shadow-2xl lg:relative lg:inset-auto lg:z-auto lg:w-[280px] lg:shrink-0 lg:bg-transparent lg:shadow-none lg:sticky lg:top-28'
                : 'hidden lg:flex lg:w-[280px] lg:shrink-0 lg:flex-col lg:sticky lg:top-28'
            }
          >
          {/* Mobile flyout header */}
          <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4 lg:hidden">
            <p className="font-serif text-base font-bold text-tundora">Categories</p>
            <button
              type="button"
              onClick={() => setFilterOpen(false)}
              aria-label="Close filters"
              className="text-gray-400 hover:text-gray-600"
            >
              <svg width="18" height="18" viewBox="0 0 14 14" fill="none">
                <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          <div className="flex flex-1 flex-col gap-8 overflow-x-hidden overflow-y-auto px-5 py-4 lg:max-h-[calc(100vh-7rem)] lg:px-0 lg:py-0 lg:overscroll-contain lg:pr-2">
            <div className="flex flex-col gap-3">
              <p className="font-serif text-base font-bold text-tundora">Product Search</p>
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    withPageReset(setSearch)(e.target.value)
                    setSuggestOpen(true)
                  }}
                  onFocus={() => setSuggestOpen(true)}
                  onBlur={(e) => {
                    if (!e.currentTarget.parentElement.contains(e.relatedTarget)) setSuggestOpen(false)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setSuggestOpen(false)
                    if (e.key === 'Enter' && suggestions[0]) {
                      e.preventDefault()
                      setSuggestOpen(false)
                      navigate(suggestions[0].path)
                    }
                  }}
                  placeholder="Search..."
                  className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-8 font-sans text-sm text-gray-900 outline-none focus:border-royal-blue"
                />
                {suggestOpen && search.trim() && (
                  <div className="absolute top-full right-0 left-0 z-30 mt-1 overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg">
                    <SearchResultsList
                      query={search.trim()}
                      results={suggestions}
                      onPick={(result) => {
                        setSuggestOpen(false)
                        navigate(result.path)
                      }}
                    />
                  </div>
                )}
                {search && (
                  <button
                    type="button"
                    onClick={() => withPageReset(setSearch)('')}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    aria-label="Clear search"
                  >
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                  </button>
                )}
              </div>
              {SHOW_ADVANCED_SEARCH && (
              <button
                type="button"
                onClick={() => setAdvancedOpen((o) => !o)}
                className="flex w-fit items-center gap-1 font-sans text-sm text-royal-blue hover:underline"
              >
                <svg
                  width="12" height="12" viewBox="0 0 12 12" fill="none"
                  className={`transition-transform duration-200 ${advancedOpen ? 'rotate-90' : ''}`}
                >
                  <path d="M4 2l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Advanced search
              </button>
              )}
              {SHOW_ADVANCED_SEARCH && advancedOpen && (
                <div className="flex flex-col gap-4 pt-1">
                  <div className="flex flex-col gap-2">
                    <p className="font-serif text-base font-bold text-tundora">Product Code</p>
                    <div className="relative">
                      <input
                        type="text"
                        value={productCode}
                        onChange={(e) => withPageReset(setProductCode)(e.target.value)}
                        placeholder="e.g. BB-5014"
                        className="w-full rounded-lg border border-gray-300 py-2.5 pl-3 pr-8 font-sans text-sm text-gray-900 outline-none focus:border-royal-blue"
                      />
                      {productCode && (
                        <button
                          type="button"
                          onClick={() => withPageReset(setProductCode)('')}
                          className="absolute top-1/2 right-3 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                          aria-label="Clear product code"
                        >
                          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                            <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                    <p className="font-serif text-base font-bold text-tundora">Width</p>
                    <CustomSelect
                      value={sizeCategory}
                      onChange={withPageReset(setSizeCategory)}
                      options={[
                        { value: 'All', label: 'All' },
                        { value: 'Under 2"', label: 'Under 2"' },
                        { value: '2" – 4"', label: '2" – 4"' },
                        { value: '4" – 7"', label: '4" – 7"' },
                        { value: 'Over 7"', label: 'Over 7"' },
                        { value: 'Made to order', label: 'Made to order' },
                      ]}
                    />
                  </div>
                  {speciesOptions.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <p className="font-serif text-base font-bold text-tundora">Wood species</p>
                      <CustomSelect
                        value={species}
                        onChange={withPageReset(setSpecies)}
                        options={[
                          { value: 'All', label: 'All' },
                          ...speciesOptions.map((o) => ({ value: o.value, label: `${o.value} (${o.count})` })),
                        ]}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-4">
              <p className="font-serif text-base font-bold text-tundora">Categories</p>
              <div className="flex flex-col">
                {catalogueCategoryOrder.map((cat) => {
                  const keys = cat.subcategories.map((sub) => `${cat.name}::${sub}`)
                  const catChecked = keys.length > 0 && keys.every((key) => selectedSubs.has(key))
                  const hasAnySelected = keys.some((key) => selectedSubs.has(key))
                  const isOpen = hasAnySelected || expandedCats.has(cat.name)
                  return (
                    <div key={cat.name} className="border-b border-gray-100 last:border-b-0">
                      <div className="flex items-center gap-2 py-2.5">
                        <input
                          type="checkbox"
                          checked={catChecked}
                          onChange={() => toggleCategory(cat.name, cat.subcategories)}
                          className="h-4 w-4 shrink-0 rounded border-gray-300 accent-royal-blue"
                        />
                        <button
                          type="button"
                          onClick={() => openCategoryOnMobile(cat.name, cat.subcategories)}
                          className="flex flex-1 items-center justify-between gap-1 text-left font-sans text-sm font-semibold text-tundora hover:text-royal-blue"
                        >
                          <span>
                            {cat.name}{' '}
                            <span className="font-normal text-gray-400">({categoryCounts[cat.name] || 0})</span>
                          </span>
                          <svg
                            width="12" height="12" viewBox="0 0 12 12" fill="none"
                            className={`shrink-0 text-gray-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                          >
                            <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>
                      </div>
                      {isOpen && (
                        <div className="flex flex-col gap-1.5 pb-2.5 pl-6">
                          {cat.subcategories.map((sub) => {
                            const key = `${cat.name}::${sub}`
                            return (
                              <label
                                key={sub}
                                className="flex cursor-pointer items-center gap-2 font-sans text-sm text-gray-600 hover:text-royal-blue"
                              >
                                <input
                                  type="checkbox"
                                  checked={selectedSubs.has(key)}
                                  onChange={() => loadSubOnMobile(cat.name, sub)}
                                  className="h-3.5 w-3.5 shrink-0 rounded border-gray-300 accent-royal-blue"
                                />
                                {sub} <span className="text-gray-400">({categoryCounts[key] || 0})</span>
                              </label>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>


            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="w-fit font-sans text-sm text-royal-blue underline underline-offset-2 hover:text-royal-blue-dark"
              >
                Clear all filters
              </button>
            )}
          </div>
          {/* Mobile flyout footer */}
          <div className="border-t border-gray-200 px-5 py-4 lg:hidden">
            <button
              type="button"
              onClick={() => setFilterOpen(false)}
              className="w-full rounded-lg bg-royal-blue py-3 font-sans text-sm font-medium text-white hover:bg-royal-blue-dark"
            >
              Show {filtered.length} product{filtered.length === 1 ? '' : 's'}
            </button>
          </div>
          </aside>

          <div ref={resultsRef} className="flex min-w-0 flex-1 scroll-mt-28 flex-col gap-8">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 pb-5 lg:flex-nowrap">
              <div className="flex min-w-0 flex-wrap items-center gap-3">
                {/* Mobile categories trigger */}
                <button
                  type="button"
                  onClick={() => setFilterOpen(true)}
                  className="relative flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 font-sans text-sm text-gray-700 hover:border-royal-blue lg:hidden"
                >
                  <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
                    <path d="M2 4h12M4 8h8M6 12h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                  {selectedSubs.size >= totalSubCount ? 'All Categories' : 'Categories'}
                  {selectedSubs.size < totalSubCount && (
                    <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-royal-blue" />
                  )}
                </button>
                <p className="font-sans text-sm text-gray-500">
                  {filtered.length} product{filtered.length === 1 ? '' : 's'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { key: 'All', label: 'All' },
                    { key: 'in_stock', label: 'Stock Item' },
                    { key: 'quick_ship', label: 'Quick Ship' },
                    { key: 'made_to_order', label: 'Made to Order' },
                  ].map(({ key, label }) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => withPageReset(setAvailability)(key)}
                      className={`rounded-full px-3 py-1 font-sans text-xs transition-colors ${
                        availability === key
                          ? 'bg-royal-blue text-white'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {phoneCat && (
                  <div className="w-44 lg:hidden">
                    <CustomSelect
                      value={
                        selectedSubs.size === phoneCat.subcategories.length
                          ? '__all'
                          : selectedSubs.size === 1 ? [...selectedSubs][0].split('::')[1] : '__all'
                      }
                      onChange={(value) => {
                        const subs = value === '__all' ? phoneCat.subcategories : [value]
                        setSelectedSubs(rememberSubs(new Set(subs.map((sub) => `${phoneCat.name}::${sub}`))))
                        setPage(1)
                      }}
                      options={[
                        { value: '__all', label: 'All sub-categories' },
                        ...phoneCat.subcategories.map((sub) => ({ value: sub, label: sub })),
                      ]}
                    />
                  </div>
                )}
                <div className="hidden w-44 lg:block">
                  <CustomSelect
                    value={sortOrder}
                    onChange={withPageReset(setSortOrder)}
                    options={[
                      { value: 'popular', label: 'Sort: Most popular' },
                      { value: 'code', label: 'Sort: Product code' },
                    ]}
                  />
                </div>
                {speciesOptions.length > 0 && (
                  <div className="w-44">
                    <CustomSelect
                      value={species}
                      onChange={withPageReset(setSpecies)}
                      options={[
                        { value: 'All', label: 'Specifications' },
                        ...speciesOptions.map((o) => ({ value: o.value, label: `${o.value} (${o.count})` })),
                      ]}
                    />
                  </div>
                )}
                <div className="flex items-center gap-1 rounded-lg border border-gray-200 p-1">
                  <button
                    type="button"
                    aria-label="Grid view"
                    onClick={() => setView('grid')}
                    className={`rounded-md p-1.5 transition-colors ${
                      view === 'grid' ? 'bg-royal-blue text-white' : 'text-gray-400 hover:text-royal-blue'
                    }`}
                  >
                    <GridIcon />
                  </button>
                  <button
                    type="button"
                    aria-label="List view"
                    onClick={() => setView('list')}
                    className={`rounded-md p-1.5 transition-colors ${
                      view === 'list' ? 'bg-royal-blue text-white' : 'text-gray-400 hover:text-royal-blue'
                    }`}
                  >
                    <ListIcon />
                  </button>
                </div>
              </div>
            </div>

            {showHeights && (
              <div className="-mt-4 flex flex-wrap items-center gap-1.5 border-b border-gray-200 pb-4">
                <span className="mr-1 inline-flex h-7 items-center font-sans text-xs font-medium text-gray-500">Height</span>
                {['All', ...heightOptions].map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => withPageReset(setHeightFilter)(key)}
                    className={`inline-flex h-7 items-center rounded-full px-3 font-sans text-xs leading-none transition-colors ${
                      heightFilter === key
                        ? 'bg-royal-blue text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {key === 'All' ? 'Any height' : `${key}"`}
                  </button>
                ))}
              </div>
            )}

            {grouped.length === 0 ? (
              <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-gray-300 py-20 text-center">
                {selectedSubs.size === 0 ? (
                  <>
                    <p className="font-serif text-xl font-bold text-tundora">Please select items from our catalogue or use search</p>
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="mt-2 rounded-lg border border-royal-blue bg-royal-blue px-5 py-2.5 font-sans text-sm text-white transition-colors hover:border-royal-blue-dark hover:bg-royal-blue-dark"
                    >
                      Show all products
                    </button>
                  </>
                ) : (
                  <>
                    <p className="font-serif text-xl font-bold text-tundora">No products match your filters</p>
                    <p className="font-sans text-gray-500">Try adjusting or clearing your search and filters.</p>
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="mt-2 rounded-lg border border-royal-blue bg-royal-blue px-5 py-2.5 font-sans text-sm text-white transition-colors hover:border-royal-blue-dark hover:bg-royal-blue-dark"
                    >
                      Clear all filters
                    </button>
                  </>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-12">
                {grouped.map((group) => {
                  const activeSub = selectedSubs.size === 1
                    ? [...selectedSubs][0].split('::')
                    : null
                  const subName = activeSub?.[0] === group.name ? activeSub[1] : null
                  return (
                  <div key={group.name} className="flex flex-col gap-5">
                    <h2 className="font-serif text-xl font-bold text-royal-blue">
                      {subName ? (
                        <>
                          <span className="font-normal text-gray-400">{group.name} › </span>
                          {subName}
                        </>
                      ) : group.name}
                    </h2>
                    {view === 'grid' ? (
                      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
                        {group.items.map((product) => (
                          <ProductCard key={product.id} product={product} query={search} isAdmin={isAdmin}
                            ask={stashtAsk.idFor(product) ? { id: stashtAsk.idFor(product), label: stashtAsk.label } : null} />
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-col gap-4">
                        {group.items.map((product) => (
                          <ProductRow key={product.id} product={product} query={search} isAdmin={isAdmin} />
                        ))}
                      </div>
                    )}
                  </div>
                  )
                })}
              </div>
            )}

            <div ref={sentinelRef} aria-hidden="true" />
            {hasMore && grouped.length > 0 && <LoadingSpinner />}
          </div>
        </div>
      </div>
    </section>
  )
}
