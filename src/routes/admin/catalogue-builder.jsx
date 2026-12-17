import { useEffect, useMemo, useRef, useState } from 'react'
import { Form, Link, useActionData, useLoaderData, useSubmit } from 'react-router'
import { requireUser } from '../../lib/auth.server'
import { log } from '../../lib/activity.server'
import { saveUpload } from '../../lib/uploads.server'
import { thumbSrc } from '../../lib/images'
import { AVAILABILITY, AVAILABILITY_LABEL, SPECIES } from '../../lib/catalogue-constants'
import MultiSelect from '../../components/admin/MultiSelect'
import {
  getPrintCatalogue, updatePrintCatalogue, addProductsToCatalogue,
  removeItemFromCatalogue, setItemHidden, searchProductsForCatalogue, reorderCatalogueItems, listCategoryOptions,
  updateCover, setCoverBackground, removeProductsFromCatalogue, updateCatalogueStyle,
} from '../../lib/print-catalogues.server'
import SectionTabs from '../../components/admin/SectionTabs'
import CataloguePreview from '../../components/admin/CataloguePreview'
import { CoverStyleFields, FontFields, StyleSaveBar } from '../../components/admin/CatalogueStyleForm'
import { DEFAULT_STYLE, normalizeStoredStyle, normalizeStyle } from '../../lib/catalogue-style'
import { useDragReorder } from '../../components/admin/useDragReorder'
import TableScroll from '../../components/TableScroll'

const PICKER_PAGE = 50
const SORT_LABEL = { default: 'Category, sub-category, code', name: 'Name', code: 'Product code', category: 'Category', subcategory: 'Sub-category', species: 'Species', availability: 'Availability', price: 'Price' }
const money = (v) => `$${Number(v).toFixed(2)}`

// The default sort levels: category, then sub-category, then code.
const DEFAULT_SORTS = [{ key: 'category', dir: 'asc' }, { key: 'subcategory', dir: 'asc' }, { key: 'code', dir: 'asc' }]

/**
 * A column heading. It shows an arrow for its direction when it is part of the sort, like a spreadsheet.
 * Clicking it reverses its direction, or adds it as the next level if it is not in the sort yet.
 */
function SortHeader({ label, sortKey, sorts, onSort }) {
  const level = sorts.findIndex((x) => x.key === sortKey)
  const active = level >= 0
  const dir = active ? sorts[level].dir : null
  return (
    <th className="px-4 py-3" aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => onSort(sortKey)} className="flex items-center gap-1 uppercase hover:text-gray-800">
        {label}
        <span aria-hidden="true" className={`text-xs font-bold ${active ? 'text-royal-blue' : 'text-gray-500'}`}>
          {active ? (dir === 'asc' ? '▲' : '▼') : '↕'}
        </span>
      </button>
    </th>
  )
}

export async function loader({ request, params }) {
  await requireUser(request)
  const catalogue = await getPrintCatalogue(params.id)
  if (!catalogue) throw new Response('Not found', { status: 404 })
  const q = new URL(request.url).searchParams.get('q') ?? ''
  const results = await searchProductsForCatalogue(q, PICKER_PAGE)
  const categories = await listCategoryOptions()
  return { catalogue, q, results, hasMore: results.length === PICKER_PAGE, categories }
}

export async function action({ request, params }) {
  const user = await requireUser(request)
  const f = await request.formData()
  const intent = f.get('intent')
  const id = Number(params.id)

  if (intent === 'save') {
    const title = String(f.get('title') ?? '')
    const showPrices = f.get('showPrices') === 'on'
    await updatePrintCatalogue(id, { title, showPrices })
    await log(user, 'print_catalogue.update', { entityType: 'print_catalogue', entityId: id, entityLabel: title.trim() || 'Product Catalogue' })
  }

  if (intent === 'sync-products') {
    const addIds = String(f.get('addIds') ?? '').split(',').map(Number).filter(Boolean)
    const removeIds = String(f.get('removeIds') ?? '').split(',').map(Number).filter(Boolean)
    if (addIds.length) await addProductsToCatalogue(id, addIds)
    if (removeIds.length) await removeProductsFromCatalogue(id, removeIds)
    await log(user, 'print_catalogue.sync_products', { entityType: 'print_catalogue', entityId: id, details: { addIds, removeIds } })
    return null
  }

  if (intent === 'add-many') {
    const productIds = String(f.get('productIds') ?? '').split(',').map(Number).filter(Boolean)
    if (productIds.length) {
      await addProductsToCatalogue(id, productIds)
      await log(user, 'print_catalogue.add_products', { entityType: 'print_catalogue', entityId: id, details: { productIds } })
    }
  }

  if (intent === 'cover') {
    await updateCover(id, { title: String(f.get('title') ?? ''), coverDate: String(f.get('coverDate') ?? '') })
    await log(user, 'print_catalogue.cover', { entityType: 'print_catalogue', entityId: id })
    return null
  }

  if (intent === 'cover-background') {
    const saved = await saveUpload(f.get('file'), { slug: 'print-catalogue-cover' })
    if (saved.error) return { coverError: saved.error }
    await setCoverBackground(id, saved.storageKey)
    await log(user, 'print_catalogue.cover_background', { entityType: 'print_catalogue', entityId: id })
    return null
  }

  if (intent === 'cover-background-remove') {
    await setCoverBackground(id, null)
    return null
  }

  if (intent === 'style') {
    let style = {}
    try { style = JSON.parse(String(f.get('style') ?? '{}')) } catch { style = {} }
    await updateCatalogueStyle(id, style)
    await log(user, 'print_catalogue.style', { entityType: 'print_catalogue', entityId: id })
    return null
  }

  if (intent === 'reorder') {
    await reorderCatalogueItems(id, String(f.get('ids') ?? '').split(','))
  }

  if (intent === 'hide' || intent === 'show') {
    await setItemHidden(id, Number(f.get('itemId')), intent === 'hide')
  }

  if (intent === 'remove') {
    const itemId = Number(f.get('itemId'))
    await removeItemFromCatalogue(id, itemId)
    await log(user, 'print_catalogue.remove_product', { entityType: 'print_catalogue', entityId: id, details: { itemId } })
  }

  return null
}

const input = 'rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 outline-none focus:border-royal-blue'
const card = 'rounded-xl border border-gray-200 bg-white p-6'

export default function CatalogueBuilder() {
  const { catalogue, q: initialQ, results: firstPage, hasMore: firstHasMore, categories } = useLoaderData()
  const actionData = useActionData()
  // Right-hand column: Layout (products to add, preview) or Settings (title, show prices).
  const [rightTab, setRightTab] = useState('layout')
  // Cover title and date, held here so the cover preview updates as you type.
  const [coverTitle, setCoverTitle] = useState(catalogue.title)
  const [coverDateText, setCoverDateText] = useState(catalogue.coverDate ?? '')
  useEffect(() => { setCoverTitle(catalogue.title) }, [catalogue.title])
  useEffect(() => { setCoverDateText(catalogue.coverDate ?? '') }, [catalogue.coverDate])
  const inCatalogue = new Set(catalogue.items.map((i) => i.productId))

  // Picker: batches load as you scroll. A new search or filter starts again from the first batch.
  // Each filter is a list of chosen values; empty means no filter on it.
  const [search, setSearch] = useState({ q: initialQ, category: [], subcategory: [], species: [], availability: [], sorts: DEFAULT_SORTS })
  // The "Sort by" row: sort order and the advanced filters. Closed until tapped.
  const [sortOpen, setSortOpen] = useState(false)
  const [results, setResults] = useState(firstPage)
  const [hasMore, setHasMore] = useState(firstHasMore)
  const [loading, setLoading] = useState(false)
  const latestRef = useRef(search)
  const sentinelRef = useRef(null)
  const skipFirstSearch = useRef(true)
  const sameSearch = (x, y) => JSON.stringify(x) === JSON.stringify(y)
  // The search and filters, as query parameters (paging is added where needed).
  const filterParams = (s) => ({ q: s.q, category: s.category.join(','), subcategory: s.subcategory.join(','), species: s.species.join(','), availability: s.availability.join(','), sorts: s.sorts.map((x) => `${x.key}:${x.dir}`).join(','), catalogue: String(catalogue.id) })

  const loadBatch = async (s, offset, replace) => {
    setLoading(true)
    const sp = new URLSearchParams({ ...filterParams(s), offset: String(offset) })
    const res = await fetch(`/admin/catalogue-products?${sp}`)
    const data = await res.json()
    // Ignore a batch that arrives after the search has changed.
    if (!sameSearch(latestRef.current, s)) return
    setResults((prev) => {
      if (replace) return data.results
      const seen = new Set(prev.map((p) => p.id))
      return [...prev, ...data.results.filter((p) => !seen.has(p.id))]
    })
    setHasMore(data.hasMore)
    setLoading(false)
  }

  const setFilter = (key, value) => setSearch((prev) => {
    const next = { ...prev, [key]: value }
    // Sub-categories stay only while their parent category is still chosen.
    if (key === 'category') next.subcategory = prev.subcategory.filter((id) => categories.some((c) => String(c.id) === id && value.includes(String(c.parentId))))
    return next
  })
  // Sort levels, like a spreadsheet: a heading already in the sort reverses its direction; any other heading
  // is added as the next level. Changing a lower level leaves the levels above it alone.
  const sortByColumn = (key) => setSearch((prev) => {
    const i = prev.sorts.findIndex((x) => x.key === key)
    const sorts = i >= 0
      ? prev.sorts.map((x, j) => (j === i ? { ...x, dir: x.dir === 'asc' ? 'desc' : 'asc' } : x))
      : [...prev.sorts, { key, dir: 'asc' }]
    return { ...prev, sorts }
  })
  const clearFilters = () => setSearch((prev) => ({ ...prev, category: [], subcategory: [], species: [], availability: [] }))
  const hasFilters = Boolean(search.category.length || search.subcategory.length || search.species.length || search.availability.length)
  const topCategories = categories.filter((c) => c.parentId == null)
  // All sub-categories, or only those of the chosen categories. Named with their parent when the list is mixed.
  const subCategories = categories
    .filter((c) => c.parentId != null && (search.category.length === 0 || search.category.includes(String(c.parentId))))
    .map((c) => ({ ...c, label: search.category.length === 0 ? `${categories.find((p) => p.id === c.parentId)?.name ?? ''}: ${c.name}` : c.name }))

  useEffect(() => {
    if (skipFirstSearch.current) { skipFirstSearch.current = false; return }
    latestRef.current = search
    const timer = setTimeout(() => loadBatch(search, 0, true), 250)
    return () => clearTimeout(timer)
    // loadBatch is recreated each render; only the search matters here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  useEffect(() => {
    const el = sentinelRef.current
    if (!el || !hasMore) return
    const io = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !loading) loadBatch(latestRef.current, results.length, false)
    }, { rootMargin: '800px' }) // start the next batch well before the end, so scrolling never stops
    io.observe(el)
    return () => io.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasMore, loading, results.length])

  // Settings: the switch saves at once, the title when the field loses focus.
  const titleRef = useRef(null)
  const submit = useSubmit()
  const [showPrices, setShowPrices] = useState(catalogue.showPrices)
  const saveSettings = (change) => submit({
    intent: 'save',
    title: change.title ?? titleRef.current?.value ?? catalogue.title,
    showPrices: (change.showPrices ?? showPrices) ? 'on' : '',
  }, { method: 'post' })

  // Print style: the working copy shows in the preview as it is changed; Save stores it.
  // The stored style is the catalogue style plus each custom page's own copy (pageStyles, keyed by its first product).
  const savedStyle = useMemo(() => normalizeStoredStyle(catalogue.style), [catalogue.style])
  const [style, setStyle] = useState(savedStyle)
  useEffect(() => { setStyle(savedStyle) }, [savedStyle])
  const globalStyle = useMemo(() => normalizeStyle(style), [style])
  // Catalogue-wide changes keep the custom pages as they are.
  const setGlobalStyle = (next) => setStyle((prev) => ({ ...normalizeStyle(next), pageStyles: prev.pageStyles }))
  // A custom page's own style, or null to make the page use the catalogue style again.
  const setPageStyle = (key, next) => setStyle((prev) => {
    const pageStyles = { ...prev.pageStyles }
    if (next == null) delete pageStyles[key]
    else pageStyles[key] = normalizeStyle(next)
    return { ...prev, pageStyles }
  })
  const resetStyle = () => setStyle({ ...DEFAULT_STYLE, pageStyles: {} })
  const saveStyle = () => submit({ intent: 'style', style: JSON.stringify(style) }, { method: 'post' })
  const styleBar = (
    <StyleSaveBar style={style} saved={savedStyle} onSave={saveStyle} onReset={resetStyle} />
  )

  // Products in the catalogue, drag to reorder. The hook needs an id on each row.
  const rows = useMemo(() => catalogue.items.filter((i) => !i.hidden).map((i) => ({ ...i, id: i.itemId })), [catalogue.items])
  const hiddenItems = useMemo(() => catalogue.items.filter((i) => i.hidden), [catalogue.items])
  const { order, itemProps } = useDragReorder(rows)

  // Ticks in the product table. Starts from the products already in the catalogue;
  // ticking adds, unticking removes. Save changes applies both.
  const fromCatalogue = () => new Map(catalogue.items.map((i) => [i.productId, { id: i.productId, name: i.name, image: i.image, imageWidth: i.imageWidth }]))
  const [selected, setSelected] = useState(fromCatalogue)
  const [view, setView] = useState('all')
  // Saved products that are now archived are not in the picker's list. Show them here as well, so they can be unticked.
  const archivedSaved = catalogue.items
    .filter((i) => i.status === 'archived' && (view === 'all' || selected.has(i.productId)))
    .map((i) => ({ id: i.productId, name: i.name, productCode: i.productCode, image: i.image, imageWidth: i.imageWidth, category: i.category, species: i.species, availability: i.availability, status: 'archived' }))
  // The Selected view lists products in catalogue order, the same order the PDF uses.
  const catalogueRank = new Map(order.map((item, i) => [item.productId, i]))
  const orderedResults = view === 'selected'
    ? [...results].sort((a, b) => (catalogueRank.get(a.id) ?? 1e9) - (catalogueRank.get(b.id) ?? 1e9))
    : results
  const displayRows = [...archivedSaved, ...orderedResults]
  const selectedKey = [...selected.keys()].sort((x, y) => x - y).join(',')
  useEffect(() => {
    if (view !== 'selected') return
    setHasMore(false)
    if (!selectedKey) { setResults([]); return }
    fetch(`/admin/catalogue-products?ids=${selectedKey}`).then((r) => r.json()).then((d) => setResults(d.results))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, selectedKey])
  useEffect(() => {
    if (view === 'all') loadBatch(latestRef.current, 0, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view])

  useEffect(() => { setSelected(fromCatalogue()) }, [catalogue.items])
  const allChecked = results.length > 0 && results.every((p) => selected.has(p.id))
  const toggle = (p) => setSelected((prev) => {
    const next = new Map(prev)
    if (next.has(p.id)) next.delete(p.id)
    else next.set(p.id, p)
    return next
  })
  // Select all takes every product that matches the current search and filters, not just the loaded ones.
  const toggleAll = async () => {
    if (allChecked) { setSelected(new Map()); return }
    const sp = new URLSearchParams({ ids_only: '1', ...filterParams(search) })
    const data = await fetch(`/admin/catalogue-products?${sp}`).then((r) => r.json())
    setSelected(new Map(data.ids.map((id) => [id, { id }])))
  }
  const addIds = [...selected.keys()].filter((id) => !inCatalogue.has(id))
  const removeIds = [...inCatalogue].filter((id) => !selected.has(id))
  const changed = addIds.length + removeIds.length > 0
  // The order the table lists products in (the server's sort and filters). Ticked products follow it,
  // so the preview and the saved order match the table.
  const [tableOrder, setTableOrder] = useState([])
  const tableKey = JSON.stringify(filterParams(search))
  useEffect(() => {
    let live = true
    const sp = new URLSearchParams({ ids_only: '1', ...filterParams(search) })
    fetch(`/admin/catalogue-products?${sp}`).then((r) => r.json()).then((d) => { if (live) setTableOrder(d.ids) })
    return () => { live = false }
    // filterParams is rebuilt each render; the search values are what matter here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tableKey])
  const rankOf = useMemo(() => new Map(tableOrder.map((id, i) => [id, i])), [tableOrder])
  const orderedAddIds = [...addIds].sort((a, b) => (rankOf.get(a) ?? 1e9) - (rankOf.get(b) ?? 1e9))
  // The preview shows ticks as they are made: saved products minus unticked ones, plus ticked ones.
  const [pendingItems, setPendingItems] = useState({})
  const addKey = orderedAddIds.join(",")
  const removeKey = removeIds.join(",")
  useEffect(() => {
    const missing = addIds.filter((id) => !pendingItems[id])
    if (!missing.length) return
    fetch(`/admin/catalogue-items?ids=${missing.join(",")}`).then((r) => r.json()).then((d) => {
      setPendingItems((prev) => ({ ...prev, ...Object.fromEntries(d.items.map((it) => [it.productId, it])) }))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addKey])
  const previewOrder = useMemo(() => {
    const kept = order.filter((item) => !removeIds.includes(item.productId))
    const pending = orderedAddIds.filter((id) => pendingItems[id]).map((id) => pendingItems[id])
    return [...kept, ...pending]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order, addKey, removeKey, pendingItems])

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTabs active="catalogue" />
        <Link to="/admin/catalogue" className="text-sm text-gray-500 hover:text-gray-800">← All catalogues</Link>
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-3">
        {/* Left two-thirds: product table with bulk selection */}
        <div className="lg:col-span-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={search.q}
              onChange={(e) => setFilter('q', e.target.value)}
              placeholder="Search name, product code, Part ID or slug"
              className={`${input} min-w-[12rem] flex-1`}
            />
            <div className="flex gap-1 rounded-lg border border-gray-300 p-0.5 text-sm">
              {[['all', 'All'], ['selected', `Selected (${selected.size})`]].map(([key, label]) => (
                <button key={key} type="button" onClick={() => setView(key)}
                  className={`rounded-md px-3 py-1 ${view === key ? 'bg-royal-blue text-white' : 'text-gray-600 hover:text-gray-900'}`}>
                  {label}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setSortOpen((o) => !o)} aria-expanded={sortOpen}
              className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${sortOpen || hasFilters ? 'border-royal-blue bg-royal-blue text-white' : 'border-gray-300 text-gray-600 hover:border-royal-blue'}`}>
              Sort & filter
              <span aria-hidden="true">{sortOpen ? '▴' : '▾'}</span>
            </button>
          </div>

          {sortOpen && (
            <div className="mt-3 grid gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
                Category
                <MultiSelect label="Categories" allLabel="All categories" selected={search.category} onChange={(v) => setFilter('category', v)}
                  options={topCategories.map((c) => ({ value: String(c.id), label: c.name }))} />
              </div>
              <div className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
                Sub-category
                <MultiSelect label="Sub-categories" allLabel="All sub-categories" selected={search.subcategory}
                  onChange={(v) => setFilter('subcategory', v)} options={subCategories.map((c) => ({ value: String(c.id), label: c.label }))} />
              </div>
              <div className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
                Species
                <MultiSelect label="Species" allLabel="All species" selected={search.species} onChange={(v) => setFilter('species', v)}
                  options={SPECIES.map((sp) => ({ value: sp, label: sp }))} />
              </div>
              <div className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
                Availability
                <MultiSelect label="Availability" allLabel="Any availability" selected={search.availability} onChange={(v) => setFilter('availability', v)}
                  options={AVAILABILITY.map(([key, label]) => ({ value: key, label }))} />
              </div>
              {hasFilters && (
                <div className="sm:col-span-2 lg:col-span-5">
                  <button type="button" onClick={clearFilters} className="text-sm text-gray-500 hover:text-gray-800">Clear filters</button>
                </div>
              )}
            </div>
          )}

          {changed && (
            <Form method="post" className="mt-4 flex flex-wrap items-center gap-3">
              <input type="hidden" name="intent" value="sync-products" />
              <input type="hidden" name="addIds" value={orderedAddIds.join(",")} />
              <input type="hidden" name="removeIds" value={removeIds.join(",")} />
              <button type="submit" className="rounded-lg bg-royal-blue px-4 py-2 text-sm font-medium text-white hover:bg-royal-blue-dark">
                Save changes
              </button>
              <span className="text-xs text-gray-500">{addIds.length} to add, {removeIds.length} to remove</span>
              <button type="button" onClick={() => setSelected(fromCatalogue())} className="px-2 text-sm text-gray-500 hover:text-gray-800">Reset</button>
            </Form>
          )}
          <TableScroll className="mt-4  rounded-xl border border-gray-200 bg-white">
            <table className="min-w-[960px] w-full text-left text-xs">
              <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase text-gray-500">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <input type="checkbox" aria-label="Select all" checked={allChecked} onChange={toggleAll}
                      disabled={results.length === 0} className="h-4 w-4 rounded border-gray-300 accent-royal-blue" />
                  </th>
                  <th className="px-2 py-3"><span className="sr-only">Picture</span></th>
                  <SortHeader label="Category" sortKey="category" sorts={search.sorts} onSort={sortByColumn} />
                  <SortHeader label="Sub-category" sortKey="subcategory" sorts={search.sorts} onSort={sortByColumn} />
                  <SortHeader label="Code" sortKey="code" sorts={search.sorts} onSort={sortByColumn} />
                  <SortHeader label="Name" sortKey="name" sorts={search.sorts} onSort={sortByColumn} />
                  <SortHeader label="Species" sortKey="species" sorts={search.sorts} onSort={sortByColumn} />
                  <SortHeader label="Availability" sortKey="availability" sorts={search.sorts} onSort={sortByColumn} />
                  <SortHeader label="Price" sortKey="price" sorts={search.sorts} onSort={sortByColumn} />
                </tr>
              </thead>
              <tbody>
                {displayRows.length === 0 && (
                  <tr><td colSpan={9} className="px-4 py-10 text-center text-gray-500">No products match.</td></tr>
                )}
                {displayRows.map((p) => {
                  const added = inCatalogue.has(p.id)
                  return (
                    <tr key={p.id} className="border-b border-gray-100 last:border-0 hover:bg-amber-50">
                      <td className="px-4 py-2">
                        <input type="checkbox" aria-label={`Select ${p.name}`}
                          checked={selected.has(p.id)} onChange={() => toggle(p)}
                          className="h-4 w-4 rounded border-gray-300 accent-royal-blue disabled:opacity-40" />
                      </td>
                      <td className="px-2 py-2">
                        {p.image ? (
                          <div className="h-11 w-11 overflow-hidden rounded-lg bg-white ring-1 ring-gray-200">
                            <img src={thumbSrc(p.image, p.imageWidth)} alt="" loading="lazy" className="h-full w-full object-contain p-0.5" />
                          </div>
                        ) : <div className="h-11 w-11 rounded-lg bg-gray-100" />}
                      </td>
                      <td className="px-4 py-2 text-gray-600">{p.category ?? '—'}</td>
                      <td className="px-4 py-2 text-gray-600">{p.subcategory ?? '—'}</td>
                      <td className="px-4 py-2 font-mono text-xs text-gray-600">{p.productCode ?? '—'}</td>
                      <td className="px-4 py-2 text-gray-800">
                        {p.name}
                        {added && <span className="ml-2 rounded-full bg-purple-100 px-2 py-0.5 text-xs text-purple-800">In catalogue</span>}
                        {p.status === 'archived' && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">Archived</span>}
                      </td>
                      <td className="px-4 py-2 text-gray-600">{p.species ?? '—'}</td>
                      <td className="px-4 py-2 text-gray-600">{p.availability ? (AVAILABILITY_LABEL[p.availability] ?? p.availability) : '—'}</td>
                      <td className="px-4 py-2 text-gray-600">
                        {p.price == null ? '—' : p.salePrice != null ? (
                          <span><span className="mr-1.5 text-gray-400 line-through">{money(p.price)}</span><span className="font-semibold text-gray-800">{money(p.salePrice)}</span></span>
                        ) : money(p.price)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </TableScroll>
          <div ref={sentinelRef} className="py-3 text-center text-xs text-gray-500" aria-live="polite">
            {loading ? 'Loading more products…' : hasMore ? 'Keep scrolling for more' : `${results.length} product${results.length === 1 ? '' : 's'} · archived products are not listed`}
          </div>
        </div>

        {/* Right third: settings, add, and the print order */}
        {/* Right column scrolls on its own while the page stays put */}
        <div className="flex flex-col gap-6 lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto lg:pr-1">
          <section className={card}>
            <div className="flex gap-6 border-b border-gray-200">
              {[['layout', 'Layout'], ['settings', 'Settings']].map(([key, label]) => (
                <button key={key} type="button" onClick={() => setRightTab(key)}
                  className={`-mb-px border-b-2 pb-2 font-serif text-2xl font-bold ${rightTab === key ? 'border-royal-blue text-royal-blue' : 'border-transparent text-gray-400 hover:text-tundora'}`}>
                  {label}
                </button>
              ))}
            </div>
            {rightTab === 'settings' ? (
              <div className="mt-5">
            <div className="mt-4 flex flex-col gap-5">
              <label className="flex flex-col gap-1 text-sm text-gray-600">
                Title
                <input
                  ref={titleRef}
                  defaultValue={catalogue.title}
                  onBlur={(e) => { if (e.currentTarget.value !== catalogue.title) saveSettings({ title: e.currentTarget.value }) }}
                  className={input}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm text-gray-600">
                Subtitle
                <input value={globalStyle.subtitle} onChange={(e) => setGlobalStyle({ ...globalStyle, subtitle: e.target.value })}
                  placeholder="e.g. All Products" className={input} />
              </label>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-gray-700">Show prices</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showPrices}
                  onClick={() => { const next = !showPrices; setShowPrices(next); saveSettings({ showPrices: next }) }}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${showPrices ? 'bg-royal-blue' : 'bg-gray-300'}`}
                >
                  <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${showPrices ? 'translate-x-5' : 'translate-x-0.5'}`} />
                </button>
              </div>
            </div>
            <div className="mt-6 flex flex-col gap-4 border-t border-gray-200 pt-5">
              <p className="text-xs font-bold uppercase tracking-wide text-gray-500">Fonts</p>
              <FontFields style={globalStyle} onChange={setGlobalStyle} />
              <p className="text-xs text-gray-500">Colours, sizes and rules are set in the page editor.</p>
              {styleBar}
            </div>
              </div>
            ) : (
              <>
            <p className="mt-1 text-xs text-gray-500">Tap a page to list what is on it below.</p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-xs text-gray-500">The PDF uses the saved products, title and style.</span>
              <span className="flex gap-3">
                <a href={`/admin/catalogue/${catalogue.id}/pdf`} target="_blank" rel="noreferrer" className="text-royal-blue hover:underline">Open PDF</a>
                <a href={`/admin/catalogue/${catalogue.id}/pdf?download=1`} className="text-royal-blue hover:underline">Download PDF</a>
              </span>
            </div>
            {hiddenItems.length > 0 && (
              <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Hidden from the PDF ({hiddenItems.length})</p>
                <ul className="mt-2 flex flex-col gap-2">
                  {hiddenItems.map((item) => (
                    <li key={item.itemId} className="flex items-center justify-between gap-3 text-sm text-gray-700">
                      <span>{item.name} <span className="font-mono text-xs text-gray-500">{item.productCode}</span></span>
                      <Form method="post">
                        <input type="hidden" name="intent" value="show" />
                        <input type="hidden" name="itemId" value={item.itemId} />
                        <button type="submit" className="text-sm font-medium text-royal-blue hover:underline">Show</button>
                      </Form>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="mt-4">
              <CataloguePreview
                title={coverTitle}
                coverDate={coverDateText}
                coverImage={catalogue.coverImageKey}
                coverOptions={
                  <div className="space-y-4">
                    <Form method="post" className="flex flex-col gap-4 rounded-lg border border-gray-200 bg-white p-4">
                      <input type="hidden" name="intent" value="cover" />
                      <label className="flex flex-col gap-1 text-sm text-gray-600">
                        Title
                        <input name="title" value={coverTitle} onChange={(e) => setCoverTitle(e.target.value)} className={input} />
                      </label>
                      <label className="flex flex-col gap-1 text-sm text-gray-600">
                        Subtitle
                        <input value={globalStyle.subtitle} onChange={(e) => setGlobalStyle({ ...globalStyle, subtitle: e.target.value })}
                          placeholder="e.g. All Products" className={input} />
                      </label>
                      <label className="flex flex-col gap-1 text-sm text-gray-600">
                        Date
                        <input name="coverDate" value={coverDateText} onChange={(e) => setCoverDateText(e.target.value)} placeholder="Blank uses the print date" className={input} />
                      </label>
                      <div>
                        <button type="submit" className="rounded-lg bg-royal-blue px-4 py-2 text-sm font-medium text-white hover:bg-royal-blue-dark">Save cover</button>
                      </div>
                    </Form>
                    <div className="flex flex-col gap-4 rounded-lg border border-gray-200 bg-white p-4">
                      <p className="text-sm text-gray-700">Cover style</p>
                      <CoverStyleFields style={globalStyle} onChange={setGlobalStyle} />
                      {styleBar}
                    </div>
                    <div className="flex flex-col gap-3 rounded-lg border border-gray-200 bg-white p-4">
                      <p className="text-sm text-gray-700">Background image</p>
                      <p className="text-xs text-gray-500">
                        {catalogue.coverImageKey ? 'A background is set. It fills the cover behind the logo and title.' : 'No background. The cover is plain white.'}
                      </p>
                      <Form method="post" encType="multipart/form-data" className="flex flex-wrap items-center gap-2">
                        <input type="hidden" name="intent" value="cover-background" />
                        <input type="file" name="file" accept="image/jpeg,image/png,image/webp,image/avif" className="text-sm" />
                        <button type="submit" className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:border-gray-400">Upload</button>
                      </Form>
                      {catalogue.coverImageKey && (
                        <Form method="post">
                          <input type="hidden" name="intent" value="cover-background-remove" />
                          <button type="submit" className="text-sm text-red-600 hover:text-red-800">Remove background</button>
                        </Form>
                      )}
                      {actionData?.coverError && <p className="text-sm text-red-600">{actionData.coverError}</p>}
                    </div>
                  </div>
                }
                order={previewOrder}
                showPrices={showPrices}
                style={style}
                onGlobalStyleChange={setGlobalStyle}
                onPageStyleChange={setPageStyle}
                styleBar={styleBar}
                itemProps={itemProps}
                removeForm={(item) => (
                  <Form method="post">
                    <input type="hidden" name="intent" value="hide" />
                    <input type="hidden" name="itemId" value={item.itemId} />
                    <button type="submit" aria-label="Hide from PDF" title="Hide from the PDF" className="px-1 text-xs font-medium text-gray-600 hover:text-gray-900 underline">Hide</button>
                  </Form>
                )}
              />
            </div>
              </>
            )}
          </section>
        </div>
      </div>

    </div>
  )
}
