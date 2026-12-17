import { useEffect, useRef, useState, useCallback } from 'react'
import { Link, Form, useActionData, useLoaderData, useSearchParams, useSubmit, useNavigation, useNavigate } from 'react-router'
import { requireUser } from '../../lib/auth.server'
import { listProducts, listCategoriesWithSubs, bulkArchiveProducts, bulkPublishProducts, bulkDeleteProducts, activateProductsByIds, archiveProductsByIds } from '../../lib/admin-queries.server'
import { deleteUpload } from '../../lib/uploads.server'
import { syncProductsJson } from '../../lib/sync.server'
import { log } from '../../lib/activity.server'
import { AVAILABILITY_LABEL, AVAILABILITY_PILL, SPECIES } from '../../lib/catalogue-constants'
import { thumbSrc } from '../../lib/images'
import Pagination from '../../components/admin/Pagination'
import { ConfirmForm } from '../../components/admin/ConfirmDialog'
import SectionTabs from '../../components/admin/SectionTabs'
import TableScroll from '../../components/TableScroll'


/** Status views besides the default (everything not archived). */
const STATUS_VIEWS = ['archived', 'draft']
export async function loader({ request }) {
  await requireUser(request)
  const url = new URL(request.url)
  const savedId = url.searchParams.get('saved') ? Number(url.searchParams.get('saved')) : null
  const allowed = [25, 50, 100]
  const requested = Number(url.searchParams.get('perPage') ?? 25)
  const idParam = (k) => (Number(url.searchParams.get(k)) > 0 ? Number(url.searchParams.get(k)) : null)
  const [data, categoryOptions] = await Promise.all([
    listProducts({
      q: url.searchParams.get('q') ?? '',
      page: Math.max(1, Number(url.searchParams.get('page') ?? 1)),
      perPage: allowed.includes(requested) ? requested : 25,
      missing: url.searchParams.get('missing') ?? '',
      category: url.searchParams.get('category') ?? '',
      categoryId: idParam('cat'),
      subCategoryId: idParam('sub'),
      species: url.searchParams.get('species') ?? '',
      availability: url.searchParams.get('availability') ?? '',
      sortBy: url.searchParams.get('sortBy') ?? 'updated',
      sortDir: url.searchParams.get('sortDir') === 'asc' ? 'asc' : 'desc',
      status: STATUS_VIEWS.includes(url.searchParams.get('status')) ? url.searchParams.get('status') : 'active',
      // Right after a save, the saved product leads the list whether or not it has a photo.
      photosFirst: !url.searchParams.get('saved'),
    }),
    listCategoriesWithSubs(),
  ])
  return { ...data, categoryOptions, savedId }
}

export async function action({ request }) {
  const user = await requireUser(request)
  const url = new URL(request.url)
  const f = await request.formData()
  const intent = f.get('intent')
  if (intent === 'archive-selected') {
    const ids = f.getAll('productId').map(Number).filter(Boolean)
    if (!ids.length) return null
    const count = await archiveProductsByIds(ids)
    await log(user, 'product.status', {
      entityType: 'product',
      entityLabel: `Archive (${ids.length} products)`,
      details: { from: 'active', to: 'archived', count },
    })
    await syncProductsJson()
    return { archived: count }
  }

  if (intent === 'activate-selected') {
    const ids = f.getAll('productId').map(Number).filter(Boolean)
    if (!ids.length) return null
    const count = await activateProductsByIds(ids)
    await log(user, 'product.status', {
      entityType: 'product',
      entityLabel: `Bulk ${f.get('from') === 'draft' ? 'publish' : 'activate'} (${ids.length} products)`,
      details: { from: f.get('from') === 'draft' ? 'draft' : 'archived', to: 'published', count },
    })
    await syncProductsJson()
    return { activated: count }
  }

  if (intent === 'bulk-delete') {
    const ids = f.getAll('productId').map(Number).filter(Boolean)
    if (!ids.length) return null
    const storageKeys = await bulkDeleteProducts(ids)
    for (const key of storageKeys) await deleteUpload(key)
    await log(user, 'product.deleted', {
      entityType: 'product',
      entityLabel: `Bulk delete (${ids.length} products)`,
      details: { count: ids.length },
    })
    await syncProductsJson()
    return { deleted: ids.length }
  }

  if (intent !== 'bulk-archive' && intent !== 'bulk-publish') return null

  const filterArgs = {
    q: f.get('q') ?? '',
    missing: f.get('missing') ?? '',
    category: f.get('category') ?? '',
    species: f.get('species') ?? '',
    availability: f.get('availability') ?? '',
  }

  if (intent === 'bulk-publish') {
    const count = await bulkPublishProducts(filterArgs)
    await log(user, 'product.status', {
      entityType: 'product',
      entityLabel: `Bulk publish (${f.get('q') || f.get('category') || 'filter'})`,
      details: { from: 'draft', to: 'published', count },
    })
    await syncProductsJson()
    return { published: count }
  }

  const count = await bulkArchiveProducts(filterArgs)
  await log(user, 'product.status', {
    entityType: 'product',
    entityLabel: `Bulk archive (${f.get('q') || 'filter'})`,
    details: { from: 'various', to: 'archived', count },
  })
  await syncProductsJson()
  return { archived: count }
}

/** A price for the list: "$12.50", or a dash when the product has none. */
const money = (v) => (v == null || v === '' || Number.isNaN(Number(v)) ? '—' : `$${Number(v).toFixed(2)}`)

const MISSING_LABEL = {
  species: 'missing species',
  availability: 'missing availability',
  description: 'missing description',
}

function FilterPill({ label, value, options, onChange, activeClass }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const isActive = !!value

  const close = useCallback(() => setOpen(false), [])

  useEffect(() => {
    if (!open) return
    function onDown(e) { if (ref.current && !ref.current.contains(e.target)) close() }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open, close])

  const activeStyle = activeClass ?? 'border-royal-blue bg-royal-blue text-white'

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors focus:outline-none ${
          isActive ? activeStyle : 'border-gray-300 text-gray-600 hover:border-royal-blue'
        }`}
      >
        {value ? options.find((o) => o.value === value)?.label ?? label : label}
        <svg
          width="10" height="10" viewBox="0 0 10 6" fill="none"
          className={`transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        >
          <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div className="absolute top-full left-0 z-20 mt-1.5 max-h-80 min-w-[11rem] overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-lg">
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => { onChange(opt.value); close() }}
              className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-gray-50 ${
                value === opt.value ? 'font-semibold text-royal-blue' : 'text-gray-700'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${value === opt.value ? 'bg-royal-blue' : 'bg-transparent'}`} />
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function Products() {
  const { rows, total, page, pages, perPage, categoryOptions, sortBy, sortDir, savedId } = useLoaderData()
  const actionData = useActionData()
  const [params] = useSearchParams()
  const q = params.get('q') ?? ''
  const category = params.get('category') ?? ''
  const species = params.get('species') ?? ''
  const cat = params.get('cat') ?? ''
  const sub = params.get('sub') ?? ''
  const subOptions = categoryOptions.find((c) => String(c.id) === cat)?.subcategories ?? []
  const statusFilter = STATUS_VIEWS.includes(params.get('status')) ? params.get('status') : 'active'
  const savedRowRef = useRef(null)

  useEffect(() => {
    if (!savedRowRef.current) return
    savedRowRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
    savedRowRef.current.classList.add('animate-row-flash')
  }, [savedId])
  function sortLink(col) {
    const next = new URLSearchParams(params)
    next.set('sortBy', col)
    next.set('sortDir', sortBy === col && sortDir === 'asc' ? 'desc' : 'asc')
    next.delete('page')
    return `?${next.toString()}`
  }

  function SortIndicator({ col }) {
    if (sortBy !== col) return (
      <span className="ml-1.5 flex flex-col gap-[1px] opacity-30">
        <svg width="8" height="5" viewBox="0 0 8 5" fill="currentColor"><path d="M4 0L8 5H0z"/></svg>
        <svg width="8" height="5" viewBox="0 0 8 5" fill="currentColor"><path d="M4 5L0 0H8z"/></svg>
      </span>
    )
    return (
      <span className="ml-1.5 text-royal-blue">
        {sortDir === 'asc'
          ? <svg width="10" height="10" viewBox="0 0 8 5" fill="currentColor"><path d="M4 0L8 5H0z"/></svg>
          : <svg width="10" height="10" viewBox="0 0 8 5" fill="currentColor"><path d="M4 5L0 0H8z"/></svg>
        }
      </span>
    )
  }

  const [bulkEdit, setBulkEdit] = useState(false)
  const [selectedIds, setSelectedIds] = useState(new Set())

  function toggleSelect(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  function toggleSelectAll() {
    if (rows.every((r) => selectedIds.has(r.id))) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(rows.map((r) => r.id)))
    }
  }

  function exitBulkEdit() {
    setBulkEdit(false)
    setSelectedIds(new Set())
  }

  const submit = useSubmit()
  const navigate = useNavigate()
  const navigation = useNavigation()
  const timer = useRef(null)
  const inputRef = useRef(null)

  // Filters as you type. Debounced so a word is not five round trips, and
  // replace: true so the back button steps out of the list rather than back
  // through every keystroke.
  function onSearchChange(e) {
    const form = e.currentTarget.form
    clearTimeout(timer.current)
    timer.current = setTimeout(() => submit(form, { replace: true }), 250)
  }

  useEffect(() => () => clearTimeout(timer.current), [])

  // Keep the cursor in the box after the results reload.
  const searching = navigation.state !== 'idle' && navigation.location?.search !== undefined
  useEffect(() => {
    if (!searching && inputRef.current && document.activeElement !== inputRef.current) {
      const wasTyping = inputRef.current.dataset.typing === 'true'
      if (wasTyping) inputRef.current.focus()
    }
  }, [searching])

  return (
    <div className="flex flex-col gap-5">
      {actionData?.activated != null && (
        <p className="rounded-lg bg-green-50 px-4 py-2.5 text-sm text-green-800">
          {actionData.activated} product{actionData.activated === 1 ? "" : "s"} published.
        </p>
      )}
      {actionData?.archived != null && (
        <p className="rounded-lg bg-green-50 px-4 py-2.5 text-sm text-green-800">
          {actionData.archived} product{actionData.archived === 1 ? '' : 's'} archived.
        </p>
      )}
      {actionData?.published != null && (
        <p className="rounded-lg bg-green-50 px-4 py-2.5 text-sm text-green-800">
          {actionData.published} product{actionData.published === 1 ? '' : 's'} published.
        </p>
      )}
      {actionData?.deleted != null && (
        <p className="rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {actionData.deleted} product{actionData.deleted === 1 ? '' : 's'} deleted.
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-3">
          <SectionTabs active="products" />
          {statusFilter === 'archived' && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">Archived</span>
          )}
          {statusFilter === 'draft' && (
            <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-medium text-sky-800">Drafts</span>
          )}
        </div>
        <div className="flex items-center gap-4">
          <p className="text-sm text-gray-500">
            {total} total
          </p>
          {bulkEdit ? (
            <>
              {selectedIds.size > 0 && statusFilter !== 'active' && (
                <Form method="post" onSubmit={() => exitBulkEdit()}>
                  <input type="hidden" name="intent" value="activate-selected" />
                  <input type="hidden" name="from" value={statusFilter} />
                  {[...selectedIds].map((id) => (
                    <input key={id} type="hidden" name="productId" value={id} />
                  ))}
                  <button type="submit"
                    className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700">
                    {statusFilter === 'draft' ? 'Publish' : 'Activate'} {selectedIds.size} selected
                  </button>
                </Form>
              )}
              {selectedIds.size > 0 && statusFilter !== 'archived' && (
                <Form method="post" onSubmit={() => exitBulkEdit()}>
                  <input type="hidden" name="intent" value="archive-selected" />
                  {[...selectedIds].map((id) => (
                    <input key={id} type="hidden" name="productId" value={id} />
                  ))}
                  <button type="submit"
                    className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:border-gray-400">
                    Archive {selectedIds.size} selected
                  </button>
                </Form>
              )}
              {selectedIds.size > 0 && (
                <ConfirmForm method="post" onConfirmed={exitBulkEdit}
                  confirm={{ title: `Delete ${selectedIds.size} product${selectedIds.size === 1 ? '' : 's'}?`, message: 'This cannot be undone.', action: 'Delete' }}>
                  <input type="hidden" name="intent" value="bulk-delete" />
                  {[...selectedIds].map((id) => (
                    <input key={id} type="hidden" name="productId" value={id} />
                  ))}
                  <button type="submit"
                    className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700">
                    Delete {selectedIds.size} selected
                  </button>
                </ConfirmForm>
              )}
              <button
                type="button"
                onClick={exitBulkEdit}
                className="rounded-lg border border-red-600 bg-white px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
              >
                Cancel
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setBulkEdit(true)}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:border-gray-400"
              >
                Bulk Edit
              </button>
              <Link
                to="/admin/products/new"
                className="flex items-center gap-1.5 rounded-lg bg-royal-blue px-4 py-2 text-sm font-medium text-white hover:bg-royal-blue-dark"
              >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M7 1v12M1 7h12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
                Add New
              </Link>
            </>
          )}
        </div>
      </div>
      <h1 className="mt-4 font-serif text-2xl font-bold text-tundora">Products</h1>

      <Form id="products-filter" method="get" role="search" className="flex flex-wrap gap-2">
        <div className="relative min-w-64 flex-1">
          <input
            ref={inputRef}
            name="q"
            type="search"
            defaultValue={q}
            onChange={(e) => { e.currentTarget.dataset.typing = 'true'; onSearchChange(e) }}
            placeholder="Search name, product code, Part ID or slug"
            aria-label="Search products"
            className="w-full rounded-lg border border-gray-300 py-2 pr-9 pl-9 text-sm outline-none focus:border-royal-blue"
          />
          <svg viewBox="0 0 18 18" aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400"
            fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <circle cx="8" cy="8" r="5.5" /><path d="M12.2 12.2 16 16" />
          </svg>
          {searching && (
            <svg viewBox="0 0 20 20" aria-hidden="true"
              className="absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 animate-spin text-gray-400"
              fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="10" cy="10" r="7" strokeOpacity="0.25" />
              <path d="M17 10a7 7 0 0 0-7-7" strokeLinecap="round" />
            </svg>
          )}
        </div>
        <FilterPill
          label="All types"
          value={statusFilter === 'active' ? (sortBy === 'views' && !category ? '__popular__' : category) : `__${statusFilter}__`}
          options={[
            { value: '', label: 'All types' },
            { value: '__popular__', label: 'By popularity' },
            { value: '__draft__', label: 'Drafts' },
            { value: '__archived__', label: 'Archived' },
          ]}
          onChange={(val) => {
            const view = val.match(/^__(\w+)__$/)?.[1]
            if (view === 'popular') {
              navigate('?sortBy=views&sortDir=desc', { replace: true })
            } else if (view) {
              navigate(`?status=${view}`, { replace: true })
            } else if (statusFilter !== 'active') {
              const next = new URLSearchParams()
              if (val) next.set('category', val)
              navigate(`?${next.toString()}`, { replace: true })
            } else {
              const next = new URLSearchParams(params)
              val ? next.set('category', val) : next.delete('category')
              next.delete('page')
              navigate(`?${next.toString()}`, { replace: true })
            }
          }}
          activeClass={statusFilter === 'archived' ? 'border-amber-500 bg-amber-500 text-white' : statusFilter === 'draft' ? 'border-sky-600 bg-sky-600 text-white' : 'border-royal-blue bg-royal-blue text-white'}
        />
        {statusFilter !== 'active' && <input type="hidden" name="status" value={statusFilter} />}
        {/* Typing a search keeps the chosen filters. */}
        {cat && <input type="hidden" name="cat" value={cat} />}
        {sub && <input type="hidden" name="sub" value={sub} />}
        {species && <input type="hidden" name="species" value={species} />}
        <FilterPill
          label="All categories"
          value={cat}
          options={[
            { value: '', label: 'All categories' },
            ...categoryOptions.map((c) => ({ value: String(c.id), label: c.name })),
          ]}
          onChange={(val) => {
            const next = new URLSearchParams(params)
            val ? next.set('cat', val) : next.delete('cat')
            next.delete('sub'); next.delete('category'); next.delete('page')
            navigate(`?${next.toString()}`, { replace: true })
          }}
        />
        {subOptions.length > 0 && (
          <FilterPill
            label="All sub-categories"
            value={sub}
            options={[
              { value: '', label: 'All sub-categories' },
              ...subOptions.map((c) => ({ value: String(c.id), label: c.name })),
            ]}
            onChange={(val) => {
              const next = new URLSearchParams(params)
              val ? next.set('sub', val) : next.delete('sub')
              next.delete('page')
              navigate(`?${next.toString()}`, { replace: true })
            }}
          />
        )}
        <FilterPill
          label="All species"
          value={species}
          options={[
            { value: '', label: 'All species' },
            ...SPECIES.map((s) => ({ value: s, label: s })),
          ]}
          onChange={(val) => {
            const next = new URLSearchParams(params)
            val ? next.set('species', val) : next.delete('species')
            next.delete('page')
            navigate(`?${next.toString()}`, { replace: true })
          }}
        />
        <noscript>
          <button className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm hover:border-gray-400">Search</button>
        </noscript>
      </Form>

      <Pagination page={page} pages={pages} total={total} perPage={perPage} />

      <div className={`overflow-hidden rounded-2xl border border-gray-200 bg-white transition-opacity ${searching ? 'opacity-60' : ''}`}>
        <TableScroll>
        <table className="w-full min-w-[68rem] text-left text-sm">
          <thead className="border-b border-gray-200 bg-gray-50">
            <tr className="text-xs font-bold tracking-wide text-gray-500 uppercase">
              {bulkEdit && (
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={rows.length > 0 && rows.every((r) => selectedIds.has(r.id))}
                    onChange={toggleSelectAll}
                    className="h-4 w-4 rounded border-gray-300 accent-royal-blue"
                    title="Select all on this page"
                  />
                </th>
              )}
              <th className="w-14 px-4 py-3" />
              <th className="px-4 py-3">
                <Link to={sortLink('code')} className="inline-flex items-center gap-1 hover:text-royal-blue">Code<SortIndicator col="code" /></Link>
              </th>
              <th className="px-4 py-3">
                <Link to={sortLink('name')} className="inline-flex items-center gap-1 hover:text-royal-blue">Name<SortIndicator col="name" /></Link>
              </th>
              <th className="px-4 py-3">
                <Link to={sortLink('category')} className="inline-flex items-center gap-1 hover:text-royal-blue">Category<SortIndicator col="category" /></Link>
              </th>
              <th className="px-4 py-3">
                <Link to={sortLink('subCategory')} className="inline-flex items-center gap-1 hover:text-royal-blue">Sub-category<SortIndicator col="subCategory" /></Link>
              </th>
              <th className="px-4 py-3">Species</th>
              <th className="px-4 py-3 text-right" title="Lowest price across the product's Part IDs">
                <Link to={sortLink('price')} className="inline-flex items-center gap-1 hover:text-royal-blue">Price<SortIndicator col="price" /></Link>
              </th>
              <th className="px-4 py-3 text-right" title="Lowest sale price across the product's Part IDs">
                <Link to={sortLink('salePrice')} className="inline-flex items-center gap-1 hover:text-royal-blue">Sale price<SortIndicator col="salePrice" /></Link>
              </th>
              <th className="px-4 py-3">
                <Link to={sortLink('availability')} className="inline-flex items-center gap-1 hover:text-royal-blue">Availability<SortIndicator col="availability" /></Link>
              </th>
              <th className="px-4 py-3 text-right" title="Product page views on this site (from Oct 13, 2026)">
                <Link to={sortLink('views')} className="inline-flex items-center gap-1 hover:text-royal-blue">Views<SortIndicator col="views" /></Link>
              </th>
              <th className="sticky right-0 bg-gray-50 px-4 py-3 shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.12)]" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} ref={r.id === savedId ? savedRowRef : null} className={`group border-b border-gray-100 last:border-0 hover:bg-gray-50 ${bulkEdit && selectedIds.has(r.id) ? (statusFilter === 'archived' ? 'bg-amber-50' : 'bg-red-50') : ''}`}>
                {bulkEdit && (
                  <td className="px-4 py-2.5">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(r.id)}
                      onChange={() => toggleSelect(r.id)}
                      className="h-4 w-4 rounded border-gray-300 accent-royal-blue"
                    />
                  </td>
                )}
                <td className="py-2 pl-4">
                  <Link to={`/admin/products/${r.id}`} className="block">
                    {r.image ? (
                      <div className="relative h-11 w-11 overflow-hidden rounded-lg bg-white ring-1 ring-gray-200">
                        <img src={thumbSrc(r.image, r.imageWidth)} alt="" loading="lazy" className="h-full w-full object-contain p-0.5" />
                        {r.imageCount > 1 && (
                          <span className="absolute right-0 bottom-0 rounded-tl bg-gray-900/70 px-1 text-[9px] leading-tight text-white">
                            {r.imageCount}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-amber-50 text-[9px] leading-tight text-amber-700 ring-1 ring-amber-200">
                        no<br />image
                      </div>
                    )}
                  </Link>
                </td>
                <td className="px-4 py-2.5 font-mono text-xs text-gray-600">{r.productCode || '—'}</td>
                <td className="px-4 py-2.5">
                  <Link to={`/admin/products/${r.id}`} className="font-medium text-tundora hover:text-royal-blue">
                    {r.name}
                  </Link>
                  {r.flexAvailable && <span className="ml-2 rounded bg-teal-100 px-1.5 py-0.5 text-[10px] text-teal-800">flex</span>}
                </td>
                <td className="px-4 py-2.5 text-gray-600">{r.category ?? '—'}</td>
                <td className="px-4 py-2.5 text-gray-600">{r.subCategory || '—'}</td>
                <td className="px-4 py-2.5 text-gray-600">
                  {r.species?.length
                    ? r.species.join(', ')
                    : <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800">not set</span>}
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums text-gray-600">{money(r.price)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums text-gray-600">{money(r.salePrice)}</td>
                <td className="px-4 py-2.5">
                  {r.availability
                    ? <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${AVAILABILITY_PILL[r.availability] ?? 'bg-gray-100 text-gray-600'}`}>{AVAILABILITY_LABEL[r.availability] ?? r.availability.replace(/_/g, ' ')}</span>
                    : <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">not set</span>}
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums text-gray-600">{Number(r.views ?? 0).toLocaleString('en-CA')}</td>
                <td className={`sticky right-0 px-4 py-2.5 text-right shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.12)] ${bulkEdit && selectedIds.has(r.id) ? (statusFilter === 'archived' ? 'bg-amber-50' : 'bg-red-50') : 'bg-white group-hover:bg-gray-50'}`}>
                  <div className="flex items-center justify-end gap-3">
                    {statusFilter !== 'active' && !bulkEdit && (
                      <Form method="post">
                        <input type="hidden" name="intent" value="activate-selected" />
                        <input type="hidden" name="from" value={statusFilter} />
                        <input type="hidden" name="productId" value={r.id} />
                        <button type="submit" className="text-sm text-green-700 hover:underline">{statusFilter === 'draft' ? 'Publish' : 'Activate'}</button>
                      </Form>
                    )}
<Link to={`/admin/products/${r.id}`} className="text-sm text-royal-blue hover:underline">Edit</Link>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={bulkEdit ? 12 : 11} className="px-4 py-10 text-center text-gray-500">No products match.</td></tr>
            )}
          </tbody>
        </table>
        </TableScroll>
      </div>

      <Pagination page={page} pages={pages} total={total} perPage={perPage} compact />
    </div>
  )
}
