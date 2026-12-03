import { eq, sql, asc, desc, and, inArray } from 'drizzle-orm'
import {
  products, categories, attributes, attributeValues, attributeCategories, productAttributes, productImages, productPartIds,
  productCategories,
} from './schema.js'

/** Fallback names only — used when a product has no primary category. */
const CATEGORY_NAMES = {
  'trim-mouldings':          'Trim & Moulding',
  'flat-stock-lumber':       'Flat Stock Lumber',
  'interior-doors':          'Interior Doors',
  'door-hardware':           'Door Hardware',
  'wall-ceiling-panelling':  'Wall & Ceiling Panelling',
  'stair-railing':           'Stair & Railing',
  'stair-components':        'Stair Components',
  'sheet-stock':             'Sheet Stock',
  'siding':                  'Exterior Siding',
  'aria-fittes-floor-vents': 'Aria Fittes Floor Vents',
}

const SIZE_BAND = (w) => {
  if (w == null) return 'Made to order'
  if (w < 2) return 'Under 2"'
  if (w < 4) return '2" – 4"'
  if (w < 7) return '4" – 7"'
  return 'Over 7"'
}

const AVAILABILITY_LABEL = {
  in_stock: 'Stock Item',
  quick_ship: 'Quick Ship',
  made_to_order: 'Made-to-Order',
}

/**
 * Every published product, shaped for the UI.
 *
 * Species arrives from `product_attributes`, which is populated by the
 * species sheet Royal Wood Shop are completing. Products with no species yet
 * simply come back with an empty array — the filters hide values that have no
 * products behind them, so a partially completed sheet degrades gracefully.
 */
export async function getAllProducts(db) {
  const rows = await db
    .select({
      id: products.id,
      slug: products.slug,
      productCode: products.productCode,
      name: products.name,
      description: products.description,
      sizeDisplay: products.sizeDisplay,
      thicknessIn: products.thicknessIn,
      widthIn: products.widthIn,
      heightIn: products.heightIn,
      availability: products.availability,
      uom: products.uom,
      flexAvailable: products.flexAvailable,
      flexAvailability: products.flexAvailability,
      leadTime: products.leadTime,
      price: products.price,
      salePrice: products.salePrice,
      seoTitle: products.seoTitle,
      seoDescription: products.seoDescription,
      legacyViews: products.legacyViews,
      siteViews: products.views,
      // The primary category, lifted to its top-level parent when the
      // primary is a sub-category — the address uses the top level.
      categorySlug: sql`coalesce(
        (select c5.slug from ${categories} c5 where c5.id = ${categories.parentId}),
        ${categories.slug})`.as('categorySlug'),
      categoryName: sql`coalesce(
        (select c5.name from ${categories} c5 where c5.id = ${categories.parentId}),
        ${categories.name})`.as('categoryName'),
      species: sql`coalesce(
        (select array_agg(av.value order by av.sort_order)
         from ${productAttributes} pa
         join ${attributeValues} av on av.id = pa.attribute_value_id
         join ${attributes} a on a.id = av.attribute_id and a.key = 'species'
         where pa.product_id = ${products.id}), '{}')`.as('species'),
      /** Species with the availability recorded against each one, so the
       *  product page can say "poplar in stock, walnut made to order"
       *  instead of flattening it to a single value. */
      speciesAvailability: sql`coalesce(
        (select json_agg(json_build_object('name', av.value, 'availability', pa.availability)
                         order by av.sort_order)
         from ${productAttributes} pa
         join ${attributeValues} av on av.id = pa.attribute_value_id
         join ${attributes} a on a.id = av.attribute_id and a.key = 'species'
         where pa.product_id = ${products.id}), '[]')`.as('speciesAvailability'),
      /**
       * Every sub-category the product sits under, each with the top-level
       * category it belongs to.
       *
       * The parent matters: a backer strip can be Decorative under Trim and
       * Mouldings AND Sheet Panels under Sheet Goods. Pairing a sub with the
       * product's primary category instead of its own parent puts it under a
       * heading it does not belong to, and the filter key never matches.
       */
      placements: sql`coalesce(
        (select json_agg(json_build_object('category', parent.name, 'sub', c2.name)
                         order by parent.sort_order, c2.sort_order, c2.name)
         from ${categories} c2
         join ${categories} parent on parent.id = c2.parent_id
         join product_categories pc on pc.category_id = c2.id
         where pc.product_id = ${products.id} and c2.parent_id is not null), '[]')`
        .as('placements'),
      /** Top-level categories the product is linked to, primary first. */
      categoryNames: sql`coalesce(
        (select array_agg(c3.name order by (c3.id = ${products.primaryCategoryId}) desc, c3.sort_order, c3.name)
         from ${categories} c3
         join product_categories pc on pc.category_id = c3.id
         where pc.product_id = ${products.id} and c3.parent_id is null), '{}')`
        .as('categoryNames'),
      image: sql`(select pi.storage_key from ${productImages} pi
                  where pi.product_id = ${products.id}
                  order by pi.sort_order, pi.id limit 1)`.as('image'),
      imageWidth: sql`(select pi.width from ${productImages} pi
                  where pi.product_id = ${products.id}
                  order by pi.sort_order, pi.id limit 1)`.as('imageWidth'),
      imageRole: sql`(select pi.role from ${productImages} pi
                  where pi.product_id = ${products.id}
                  order by pi.sort_order, pi.id limit 1)`.as('imageRole'),
      images: sql`coalesce((select json_agg(json_build_object(
                    'url', pi.storage_key,
                    'width', pi.width,
                    'role', pi.role,
                    'alt', pi.alt_text
                  ) order by pi.sort_order, pi.id)
                  from ${productImages} pi
                  where pi.product_id = ${products.id}), '[]')`.as('images'),
    })
    .from(products)
    .leftJoin(categories, eq(categories.id, products.primaryCategoryId))
    .where(and(eq(products.status, 'published'), eq(products.hiddenFromSite, false)))
    .orderBy(asc(products.productCode), asc(products.name))

  // Lowest per-material price and its sale price, for the catalogue card.
  const priced = await db.select({
    productId: productPartIds.productId, price: productPartIds.price, salePrice: productPartIds.salePrice,
  }).from(productPartIds).where(sql`${productPartIds.price} ~ '^[0-9]+(\\.[0-9]+)?$'`)
  const from = new Map()
  for (const p of priced) {
    const now = from.get(p.productId)
    if (!now || Number(p.price) < Number(now.price)) from.set(p.productId, p)
  }
  // Part IDs per product, for the catalogue search box.
  const partRows = await db.select({ productId: productPartIds.productId, partId: productPartIds.partId })
    .from(productPartIds)
  const partNumbersBy = new Map()
  for (const row of partRows) {
    if (!row.partId) continue
    if (!partNumbersBy.has(row.productId)) partNumbersBy.set(row.productId, [])
    partNumbersBy.get(row.productId).push(row.partId)
  }
  // Height is the Height attribute's tick (its value is the number of inches).
  // The products.height_in column is only a fallback for a product without a tick.
  // A product can be ticked with more than one height (a kit fits 80" and 84"),
  // so every tick is kept: heights is the list, heightIn the smallest of them.
  const heightTicks = new Map()
  const ticks = await db.select({ productId: productAttributes.productId, slug: attributeValues.slug })
    .from(productAttributes)
    .innerJoin(attributeValues, eq(attributeValues.id, productAttributes.attributeValueId))
    .innerJoin(attributes, and(eq(attributes.id, attributeValues.attributeId), eq(attributes.key, 'height')))
  // A height only counts for a product in a category the Height attribute applies to (the
  // same rule as the product editor). Stray ticks outside that scope are ignored.
  const heightScope = new Set((await db.select({ categoryId: attributeCategories.categoryId })
    .from(attributeCategories)
    .innerJoin(attributes, eq(attributes.id, attributeCategories.attributeId))
    .where(eq(attributes.key, 'height'))).map((r) => r.categoryId))
  const reach = new Map()
  const heightKeysOf = new Map()
  if (heightScope.size) {
    const links = await db.select({ productId: productCategories.productId, categoryId: productCategories.categoryId, name: categories.name, parentId: categories.parentId })
      .from(productCategories)
      .innerJoin(categories, eq(categories.id, productCategories.categoryId))
    const nameOf = new Map((await db.select({ id: categories.id, name: categories.name }).from(categories)).map((c) => [c.id, c.name]))
    for (const l of links) {
      if (!reach.has(l.productId)) reach.set(l.productId, new Set())
      const set = reach.get(l.productId)
      set.add(l.categoryId)
      if (l.parentId) set.add(l.parentId)
      // The sub-categories this product is in, where the Height attribute applies (a sub, or under a scoped top).
      if (l.parentId && (heightScope.has(l.categoryId) || heightScope.has(l.parentId))) {
        if (!heightKeysOf.has(l.productId)) heightKeysOf.set(l.productId, new Set())
        heightKeysOf.get(l.productId).add(`${nameOf.get(l.parentId)}::${l.name}`)
      }
    }
  }
  const inHeightScope = (productId) => !heightScope.size || [...(reach.get(productId) ?? [])].some((id) => heightScope.has(id))
  for (const t of ticks) {
    if (!inHeightScope(t.productId)) continue
    const h = Number(t.slug)
    if (!heightTicks.has(t.productId)) heightTicks.set(t.productId, [])
    heightTicks.get(t.productId).push(h)
  }
  for (const list of heightTicks.values()) list.sort((a, b) => a - b)
  // Every other attribute a product is ticked with, as a card on its page.
  // Species (the Available-in table) and Height (its own card) have their own
  // places, so they are left out here.
  const attributeCards = new Map()
  const cardTicks = await db.select({
    productId: productAttributes.productId,
    attrId: attributes.id,
    attrName: attributes.name,
    attrSort: attributes.sortOrder,
    value: attributeValues.value,
    valueSort: attributeValues.sortOrder,
  }).from(productAttributes)
    .innerJoin(attributeValues, eq(attributeValues.id, productAttributes.attributeValueId))
    .innerJoin(attributes, eq(attributes.id, attributeValues.attributeId))
    .where(sql`${attributes.key} not in ('species', 'height')`)
    .orderBy(asc(attributes.sortOrder), asc(attributes.id), asc(attributeValues.sortOrder), asc(attributeValues.value))
  for (const t of cardTicks) {
    const cards = attributeCards.get(t.productId) ?? new Map()
    if (!cards.has(t.attrId)) cards.set(t.attrId, { name: t.attrName, values: [] })
    cards.get(t.attrId).values.push(t.value)
    attributeCards.set(t.productId, cards)
  }
  return rows.map((r) => {
    const ticked = heightTicks.get(r.id)
    // Out of the Height scope, the old height column is ignored too.
    const out = shape(ticked ? { ...r, heightIn: ticked[0] } : inHeightScope(r.id) ? r : { ...r, heightIn: null })
    out.heights = ticked ?? (out.heightIn != null ? [out.heightIn] : [])
    out.attributeCards = [...(attributeCards.get(r.id)?.values() ?? [])]
    out.heightKeys = [...(heightKeysOf.get(r.id) ?? [])]
    const f = from.get(r.id)
    out.priceFrom = f ? Number(f.price) : null
    out.salePriceFrom = f?.salePrice && Number.isFinite(Number(f.salePrice)) ? Number(f.salePrice) : null
    out.partNumbers = partNumbersBy.get(r.id) ?? []
    return out
  })
}

function shape(r) {
  const width = r.widthIn == null ? null : Number(r.widthIn)
  // The category comes from the database, so one created in the admin works
  // like the original ten. The fixed list only covers a product with no
  // primary category, which still needs an address.
  // 'UNASSIGNED' is the import's placeholder for "no category yet".
  const real = r.categorySlug && r.categorySlug !== 'UNASSIGNED'
  const catSlug = real ? r.categorySlug : 'trim-mouldings'
  const catName = (real && r.categoryName) || CATEGORY_NAMES[catSlug] || CATEGORY_NAMES['trim-mouldings']
  const species = Array.isArray(r.species) ? r.species : []
  const placements = (Array.isArray(r.placements) ? r.placements : JSON.parse(r.placements ?? '[]'))
    .filter((x) => x && x.sub)
  const subcategories = [...new Set(placements.map((x) => x.sub))]
  const categoryNames = (Array.isArray(r.categoryNames) ? r.categoryNames : []).filter(Boolean)
  const detail = Array.isArray(r.speciesAvailability)
    ? r.speciesAvailability
    : JSON.parse(r.speciesAvailability ?? '[]')
  return {
    id: r.slug,
    dbId: r.id,
    slug: r.slug,
    productCode: r.productCode ?? '',
    name: r.name,
    description: r.description ?? '',
    // `category` and `categorySlug` are the canonical one — the address the
    // product lives at. `categories` is every heading it browses under.
    category: catName,
    categorySlug: catSlug,
    categories: categoryNames.length ? categoryNames : [catName],
    /** {category, sub} pairs — a sub always carries its own parent. */
    placements,
    // `subcategory` stays as the single label for a breadcrumb or a card;
    // `subcategories` is the full set, kept for anything reading the old shape.
    subcategories,
    subcategory: subcategories[0] ?? null,
    size: r.sizeDisplay ?? '',
    sizeCategory: SIZE_BAND(width),
    thicknessIn: r.thicknessIn == null ? null : Number(r.thicknessIn),
    widthIn: width,
    heightIn: r.heightIn == null ? null : Number(r.heightIn),
    species,
    // The old free-text Material column is superseded by species. Until the
    // sheet is complete, fall back so the filter is never empty for a product.
    material: species.length ? species.join(', ') : 'Unspecified',
    uom: r.uom ?? null,
    availability: r.availability ?? null,
    availabilityLabel: r.availability ? AVAILABILITY_LABEL[r.availability] : null,
    speciesAvailability: [
      ...detail.map((d) => ({
        name: d.name,
        availability: d.availability ?? null,
        label: d.availability ? AVAILABILITY_LABEL[d.availability] : null,
      })),
      // Flex is shown as a species in the "Available In" section when set
      ...(r.flexAvailability ? [{
        name: 'Flex',
        availability: r.flexAvailability,
        label: AVAILABILITY_LABEL[r.flexAvailability],
      }] : []),
    ],
    flexAvailable: !!r.flexAvailable,
    flexAvailability: r.flexAvailability ?? null,
    leadTime: r.leadTime ?? null,
    price: r.price != null ? Number(r.price) : null,
    salePrice: r.salePrice != null ? Number(r.salePrice) : null,
    image: r.image ?? '',
    imageWidth: r.imageWidth ?? null,
    imageRole: r.imageRole ?? 'profile_drawing',
    images: Array.isArray(r.images) ? r.images : JSON.parse(r.images ?? '[]'),
    seoTitle: r.seoTitle ?? '',
    seoDescription: r.seoDescription ?? '',
    // Visits on this site only. legacyViews (the WordPress count) is kept but not used.
    views: r.siteViews ?? 0,
  }
}

export async function getProductBySlug(db, slug) {
  const all = await getAllProducts(db)
  return all.find((p) => p.slug === slug) ?? null
}

/** All top-level categories with their sub-category names, ordered for the sidebar. */
export async function listCategoryTree(db) {
  const rows = await db
    .select({ id: categories.id, name: categories.name, slug: categories.slug, parentId: categories.parentId, inNav: categories.inNav })
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.name))

  const subsByParent = new Map()
  for (const c of rows.filter((c) => c.parentId)) {
    if (!subsByParent.has(c.parentId)) subsByParent.set(c.parentId, [])
    subsByParent.get(c.parentId).push(c.name)
  }
  return rows
    .filter((c) => !c.parentId)
    // in_nav is the admin's Show/Hide switch: a hidden category is left out of
    // the top menu, the catalogue sidebar and the sitemap, and its page 404s.
    .map((c) => ({ name: c.name, slug: c.slug, hidden: !c.inNav, subcategories: subsByParent.get(c.id) ?? [] }))
}
