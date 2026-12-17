import { and, asc, desc, eq, ilike, inArray, ne, or, sql } from 'drizzle-orm'
import { getDb } from './db.server.js'
import { printCatalogues, printCatalogueItems, products, productPartIds, categories } from '../db/schema.js'
import { normalizeStoredStyle } from './catalogue-style.js'

const DEFAULT_TITLE = 'Product Catalogue'

/** Saved catalogues, newest change first, with how many products each holds. */
export async function listPrintCatalogues() {
  const db = await getDb()
  return db.select({
    id: printCatalogues.id,
    title: printCatalogues.title,
    showPrices: printCatalogues.showPrices,
    updatedAt: printCatalogues.updatedAt,
    productCount: sql`(select count(*)::int from print_catalogue_items i where i.catalogue_id = print_catalogues.id)`,
  }).from(printCatalogues).orderBy(desc(printCatalogues.updatedAt))
}

/** A new, empty catalogue with the default title. Returns its id. */
export async function createPrintCatalogue(createdByEmail) {
  const db = await getDb()
  const [row] = await db.insert(printCatalogues)
    .values({ createdByEmail })
    .returning({ id: printCatalogues.id })
  return row.id
}

/** Deletes a catalogue and its items. Products are not touched. */
export async function deletePrintCatalogue(id) {
  const db = await getDb()
  await db.delete(printCatalogues).where(eq(printCatalogues.id, Number(id)))
}

/** One catalogue with its items in print order, or null when it does not exist.
 *  Each item carries what the print layout needs: picture, description, specs and prices. */
export async function getPrintCatalogue(id) {
  const db = await getDb()
  const [cat] = await db.select().from(printCatalogues).where(eq(printCatalogues.id, Number(id))).limit(1)
  if (!cat) return null
  const rows = await db.select({
    itemId: printCatalogueItems.id,
    hidden: printCatalogueItems.hidden,
    productId: products.id,
    name: products.name,
    productCode: products.productCode,
    status: products.status,
    description: products.description,
    sizeDisplay: products.sizeDisplay,
    availability: products.availability,
    leadTime: products.leadTime,
    price: products.price,
    salePrice: products.salePrice,
    category: sql`(select coalesce(p.name, c.name) from categories c left join categories p on p.id = c.parent_id where c.id = products.primary_category_id)`.as('category'),
    subcategory: sql`coalesce((select c.name from categories c where c.id = products.primary_category_id and c.parent_id is not null), (select string_agg(distinct c.name, ', ' order by c.name) from categories c where c.parent_id is not null and (c.id = products.primary_category_id or exists (select 1 from product_categories pc where pc.product_id = products.id and pc.category_id = c.id))))`.as('subcategory'),
    species: sql`(select string_agg(av.value, ', ' order by av.sort_order) from product_attributes pa join attribute_values av on av.id = pa.attribute_value_id join attributes a on a.id = av.attribute_id where pa.product_id = products.id and a.key = 'species')`.as('species'),
    image: sql`(select pi.storage_key from product_images pi where pi.product_id = products.id order by pi.sort_order, pi.id limit 1)`.as('image'),
    imageWidth: sql`(select pi.width from product_images pi where pi.product_id = products.id order by pi.sort_order, pi.id limit 1)`.as('imageWidth'),
    imageHeight: sql`(select pi.height from product_images pi where pi.product_id = products.id order by pi.sort_order, pi.id limit 1)`.as('imageHeight'),
  }).from(printCatalogueItems)
    .innerJoin(products, eq(products.id, printCatalogueItems.productId))
    .where(eq(printCatalogueItems.catalogueId, cat.id))
    .orderBy(asc(printCatalogueItems.sortOrder), asc(printCatalogueItems.id))

  // Per-species prices, as on the product page (Part ID rows that carry a price).
  const productIds = [...new Set(rows.map((r) => r.productId))]
  const partRows = productIds.length
    ? await db.select({ productId: productPartIds.productId, species: productPartIds.species, price: productPartIds.price, salePrice: productPartIds.salePrice })
      .from(productPartIds)
      .where(and(inArray(productPartIds.productId, productIds), sql`${productPartIds.price} is not null`))
    : []
  const pricesByProduct = new Map()
  for (const p of partRows) {
    if (!pricesByProduct.has(p.productId)) pricesByProduct.set(p.productId, [])
    pricesByProduct.get(p.productId).push({ species: p.species, price: p.price, salePrice: p.salePrice })
  }
  const items = rows.map((r) => ({ ...r, prices: pricesByProduct.get(r.productId) ?? [] }))
  return { ...cat, items }
}

/** Title and show-prices switch. An empty title falls back to the default. */
export async function updatePrintCatalogue(id, { title, showPrices }) {
  const db = await getDb()
  await db.update(printCatalogues)
    .set({ title: (title ?? '').trim() || DEFAULT_TITLE, showPrices: Boolean(showPrices), updatedAt: new Date() })
    .where(eq(printCatalogues.id, Number(id)))
}

/** Adds a product at the end of the catalogue. Adding one already there does nothing. */
export async function addProductToCatalogue(catalogueId, productId) {
  const db = await getDb()
  const cid = Number(catalogueId)
  const [{ max }] = await db.select({
    max: sql`coalesce(max(${printCatalogueItems.sortOrder}), 0)`.mapWith(Number),
  }).from(printCatalogueItems).where(eq(printCatalogueItems.catalogueId, cid))
  // Gaps of 10 leave room to reorder without renumbering everything.
  await db.insert(printCatalogueItems)
    .values({ catalogueId: cid, productId: Number(productId), sortOrder: max + 10 })
    .onConflictDoNothing()
  await touchCatalogue(cid)
}

/** Hides a product in a catalogue (it stays listed and ticked, but is left out of the PDF) or shows it again. */
export async function setItemHidden(catalogueId, itemId, hidden) {
  const db = await getDb()
  await db.update(printCatalogueItems).set({ hidden: Boolean(hidden) }).where(and(
    eq(printCatalogueItems.id, Number(itemId)),
    eq(printCatalogueItems.catalogueId, Number(catalogueId)),
  ))
  await touchCatalogue(catalogueId)
}

/** Takes one product out of a catalogue. The product itself is not touched. */
export async function removeItemFromCatalogue(catalogueId, itemId) {
  const db = await getDb()
  await db.delete(printCatalogueItems).where(and(
    eq(printCatalogueItems.id, Number(itemId)),
    eq(printCatalogueItems.catalogueId, Number(catalogueId)),
  ))
  await touchCatalogue(catalogueId)
}

/** Products for the picker: not archived. An empty query lists them all, A to Z. */
export async function searchProductsForCatalogue(q, limit = 50, offset = 0, filters = {}) {
  const term = `%${String(q ?? "").trim()}%`
  const hasQuery = String(q ?? "").trim() !== ""
  const { status = "", sorts = "", ids = null } = filters
  const sortLevels = parseSorts(sorts)
  // Each filter takes a list of values; a product matches if it has any of them.
  const categoryIds = toNumberList(filters.category)
  const catalogueId = Number(filters.catalogueId) || 0
  const subcategoryIds = toNumberList(filters.subcategory)
  const speciesValues = toList(filters.species)
  const availabilityValues = toList(filters.availability)
  const db = await getDb()
  return db.select({
    id: products.id,
    name: products.name,
    productCode: products.productCode,
    status: products.status,
    price: products.price,
    salePrice: products.salePrice,
    availability: products.availability,
    // Category is the top-level category; a product filed under a sub-category shows its parent here.
    category: sql`(select coalesce(p.name, c.name) from categories c left join categories p on p.id = c.parent_id where c.id = products.primary_category_id)`.as("category"),
    // The sub-category, when the product is filed under one.
    // Every sub-category the product is filed under, as a list: its main category, if that is a sub-category, and any extra categories.
    subcategory: sql`coalesce((select c.name from categories c where c.id = products.primary_category_id and c.parent_id is not null), (select string_agg(distinct c.name, ', ' order by c.name) from categories c where c.parent_id is not null and (c.id = products.primary_category_id or exists (select 1 from product_categories pc where pc.product_id = products.id and pc.category_id = c.id))))`.as("subcategory"),
    species: sql`(select string_agg(av.value, ', ' order by av.sort_order) from product_attributes pa join attribute_values av on av.id = pa.attribute_value_id join attributes a on a.id = av.attribute_id where pa.product_id = products.id and a.key = 'species')`.as("species"),
    image: sql`(select pi.storage_key from product_images pi where pi.product_id = products.id order by pi.sort_order, pi.id limit 1)`.as("image"),
    imageWidth: sql`(select pi.width from product_images pi where pi.product_id = products.id order by pi.sort_order, pi.id limit 1)`.as("imageWidth"),
  }).from(products)
    .where(and(
      ne(products.status, "archived"),
      status ? eq(products.status, status) : undefined,
      availabilityValues.length ? inArray(products.availability, availabilityValues) : undefined,
      ids ? inArray(products.id, ids) : undefined,
      // A top-level category includes its sub-categories.
      categoryIds.length ? sql`(products.primary_category_id in (select c.id from categories c where c.id in (${inList(categoryIds)}) or c.parent_id in (${inList(categoryIds)})) or exists (select 1 from product_categories pc join categories c on c.id = pc.category_id where pc.product_id = products.id and (c.id in (${inList(categoryIds)}) or c.parent_id in (${inList(categoryIds)}))))` : undefined,
      subcategoryIds.length ? sql`(products.primary_category_id in (${inList(subcategoryIds)}) or exists (select 1 from product_categories pc where pc.product_id = products.id and pc.category_id in (${inList(subcategoryIds)})))` : undefined,
      speciesValues.length ? sql`exists (select 1 from product_attributes pa join attribute_values av on av.id = pa.attribute_value_id join attributes a on a.id = av.attribute_id where pa.product_id = products.id and a.key = 'species' and av.value in (${inList(speciesValues)}))` : undefined,
      hasQuery ? or(
        ilike(products.name, term),
        ilike(products.productCode, term),
        ilike(products.slug, term),
        sql`exists (select 1 from product_part_ids pp where pp.product_id = products.id and pp.part_id ilike ${term})`,
      ) : undefined,
    ))
    .orderBy(
      // With a catalogue given, its products come first, in the order the PDF uses. Others follow.
      ...(catalogueId
        ? [sql`(select ${printCatalogueItems.sortOrder} from ${printCatalogueItems} where ${printCatalogueItems.catalogueId} = ${catalogueId} and ${printCatalogueItems.productId} = ${products.id}) asc nulls last`]
        : []),
      // Each level sorts within the one before it, like sorting in a spreadsheet. Empty values go last.
      ...sortLevels.flatMap(({ key, dir }) => key === "code"
        // CAS- and BAS- codes sort as one group, so they stay together; the code orders within the group.
        ? [
          sql`(case when upper(${products.productCode}) ~ '^(CAS|BAS)-' then 'CAS-BAS' else upper(${products.productCode}) end) ${sql.raw(dir)} nulls last`,
          sql`upper(${products.productCode}) ${sql.raw(dir)} nulls last`,
        ]
        : [sql`${SORT_KEYS[key]} ${sql.raw(dir)} nulls last`]),
      asc(products.name),
      asc(products.id),
    )
    .limit(limit)
    .offset(offset)
}

/** Adds several products in one go. Ones already in the catalogue are skipped. */
export async function addProductsToCatalogue(catalogueId, productIds) {
  const ids = [...new Set(productIds.map(Number).filter(Boolean))]
  if (!ids.length) return
  const db = await getDb()
  const cid = Number(catalogueId)
  const [{ max }] = await db.select({
    max: sql`coalesce(max(${printCatalogueItems.sortOrder}), 0)`.mapWith(Number),
  }).from(printCatalogueItems).where(eq(printCatalogueItems.catalogueId, cid))
  // Gaps of 10 leave room to reorder without renumbering everything. Inserted in chunks, so
  // selecting every product at once is a handful of statements, not one per product.
  const rows = ids.map((productId, i) => ({ catalogueId: cid, productId, sortOrder: max + (i + 1) * 10 }))
  for (let i = 0; i < rows.length; i += 200) {
    await db.insert(printCatalogueItems).values(rows.slice(i, i + 200)).onConflictDoNothing()
  }
  await touchCatalogue(cid)
}

async function touchCatalogue(id) {
  const db = await getDb()
  await db.update(printCatalogues).set({ updatedAt: new Date() }).where(eq(printCatalogues.id, Number(id)))
}

/** Saves a new print order. itemIds are in the order they should print; gaps of 10 as before. */
export async function reorderCatalogueItems(catalogueId, itemIds) {
  const db = await getDb()
  const cid = Number(catalogueId)
  const ids = itemIds.map(Number).filter(Boolean)
  await db.transaction(async (tx) => {
    for (const [i, itemId] of ids.entries()) {
      await tx.update(printCatalogueItems)
        .set({ sortOrder: (i + 1) * 10 })
        .where(and(eq(printCatalogueItems.id, itemId), eq(printCatalogueItems.catalogueId, cid)))
    }
  })
  await touchCatalogue(cid)
}

/** Categories for the picker's filter, A to Z. */
/** The column each sort key orders by. Category, subcategory and species are output aliases of the query. */
const SORT_KEYS = {
  name: sql`${products.name}`,
  code: sql`${products.productCode}`,
  category: sql`category`,
  subcategory: sql`subcategory`,
  species: sql`species`,
  availability: sql`${products.availability}`,
  price: sql`${products.price}`,
}

/** The default sort: category, then sub-category, then code. */
export const DEFAULT_SORTS = "category:asc,subcategory:asc,code:asc"

/** "key:dir,key:dir" from the query string, as known keys only. An empty value gives the default. */
export function parseSorts(v) {
  const text = String(v ?? "").trim() ? String(v) : DEFAULT_SORTS
  return text.split(",").map((item) => {
    const [key, dir] = item.split(":").map((x) => x.trim())
    return { key, dir: dir === "desc" ? "desc" : "asc" }
  }).filter((level) => SORT_KEYS[level.key])
}

/** A query-string list ("a,b") or a single value, as trimmed strings without blanks. */
export function toList(v) {
  if (Array.isArray(v)) return v.map(String).map((s) => s.trim()).filter(Boolean)
  return String(v ?? '').split(',').map((s) => s.trim()).filter(Boolean)
}
export const toNumberList = (v) => toList(v).map(Number).filter(Number.isFinite)
/** A comma-separated list of values as SQL, for use inside `in (...)`. */
const inList = (values) => sql.join(values.map((v) => sql`${v}`), sql`, `)

/** Every category, with its parent, so the picker can tell top-level categories from sub-categories. */
export async function listCategoryOptions() {
  const db = await getDb()
  return db.select({ id: categories.id, name: categories.name, parentId: categories.parentId }).from(categories).orderBy(asc(categories.name))
}

/** Cover options: title and date stamp. An empty date means the print date. */
export async function updateCover(id, { title, coverDate }) {
  const db = await getDb()
  await db.update(printCatalogues)
    .set({
      title: (title ?? '').trim() || DEFAULT_TITLE,
      coverDate: (coverDate ?? '').trim() || null,
      updatedAt: new Date(),
    })
    .where(eq(printCatalogues.id, Number(id)))
}

/** Saves the print style. The values are cleaned first, so only known fonts, colours and sizes are kept. */
export async function updateCatalogueStyle(id, style) {
  const db = await getDb()
  await db.update(printCatalogues)
    .set({ style: normalizeStoredStyle(style), updatedAt: new Date() })
    .where(eq(printCatalogues.id, Number(id)))
}

/** Sets the cover background to a stored image path, or clears it with null. */
export async function setCoverBackground(id, storageKey) {
  const db = await getDb()
  await db.update(printCatalogues)
    .set({ coverImageKey: storageKey, updatedAt: new Date() })
    .where(eq(printCatalogues.id, Number(id)))
}

/** Takes products out of a catalogue by product id. The products themselves are not touched. */
export async function removeProductsFromCatalogue(catalogueId, productIds) {
  const db = await getDb()
  const ids = productIds.map(Number).filter(Boolean)
  if (ids.length) {
    await db.delete(printCatalogueItems).where(and(
      eq(printCatalogueItems.catalogueId, Number(catalogueId)),
      inArray(printCatalogueItems.productId, ids),
    ))
  }
  await touchCatalogue(catalogueId)
}

/** Products in the same shape as catalogue items, for showing ticks in the preview before they are saved. */
export async function productsForPreview(productIds) {
  const ids = productIds.map(Number).filter(Boolean)
  if (!ids.length) return []
  const db = await getDb()
  const rows = await db.select({
    productId: products.id,
    name: products.name,
    productCode: products.productCode,
    status: products.status,
    description: products.description,
    sizeDisplay: products.sizeDisplay,
    availability: products.availability,
    leadTime: products.leadTime,
    price: products.price,
    salePrice: products.salePrice,
    category: sql`(select coalesce(p.name, c.name) from categories c left join categories p on p.id = c.parent_id where c.id = products.primary_category_id)`.as('category'),
    subcategory: sql`coalesce((select c.name from categories c where c.id = products.primary_category_id and c.parent_id is not null), (select string_agg(distinct c.name, ', ' order by c.name) from categories c where c.parent_id is not null and (c.id = products.primary_category_id or exists (select 1 from product_categories pc where pc.product_id = products.id and pc.category_id = c.id))))`.as('subcategory'),
    species: sql`(select string_agg(av.value, ', ' order by av.sort_order) from product_attributes pa join attribute_values av on av.id = pa.attribute_value_id join attributes a on a.id = av.attribute_id where pa.product_id = products.id and a.key = 'species')`.as('species'),
    image: sql`(select pi.storage_key from product_images pi where pi.product_id = products.id order by pi.sort_order, pi.id limit 1)`.as('image'),
    imageWidth: sql`(select pi.width from product_images pi where pi.product_id = products.id order by pi.sort_order, pi.id limit 1)`.as('imageWidth'),
    imageHeight: sql`(select pi.height from product_images pi where pi.product_id = products.id order by pi.sort_order, pi.id limit 1)`.as('imageHeight'),
  }).from(products).where(inArray(products.id, ids))
  const partRows = await db.select({ productId: productPartIds.productId, species: productPartIds.species, price: productPartIds.price, salePrice: productPartIds.salePrice })
    .from(productPartIds)
    .where(and(inArray(productPartIds.productId, ids), sql`${productPartIds.price} is not null`))
  const pricesByProduct = new Map()
  for (const p of partRows) {
    if (!pricesByProduct.has(p.productId)) pricesByProduct.set(p.productId, [])
    pricesByProduct.get(p.productId).push({ species: p.species, price: p.price, salePrice: p.salePrice })
  }
  return rows.map((r) => ({
    ...r,
    itemId: `p${r.productId}`,
    id: `p${r.productId}`,
    prices: pricesByProduct.get(r.productId) ?? [],
  }))
}
