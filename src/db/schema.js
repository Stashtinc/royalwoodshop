import {
  pgTable, pgEnum, serial, integer, text, varchar, boolean, numeric,
  timestamp, primaryKey, uniqueIndex, index, jsonb,
} from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'
import { customType } from 'drizzle-orm/pg-core'

const bytea = customType({ dataType: () => 'bytea' })

/* ------------------------------------------------------------------ enums */

/** How a product ships. Collected from Royal Wood Shop on the Phase 0 audit
 *  sheet, where it is recorded per species rather than per product: the tick
 *  in each wood's column carries the code (X, QS, MTO). */
export const availabilityEnum = pgEnum('availability', [
  'in_stock',
  'quick_ship',
  'made_to_order',
])

export const productStatusEnum = pgEnum('product_status', [
  'draft',
  'published',
  'archived',
])

export const imageRoleEnum = pgEnum('image_role', [
  'profile_drawing',   // the 3D line render, e.g. CAS-2M4-3D.jpg
  'product_photo',     // generated or photographed product image
  'installed_photo',   // in situ
])

export const userRoleEnum = pgEnum('user_role', ['admin', 'editor'])

/* ------------------------------------------------------------- categories */

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  slug: varchar('slug', { length: 120 }).notNull(),
  name: varchar('name', { length: 160 }).notNull(),
  parentId: integer('parent_id'),
  description: text('description'),
  seoTitle: varchar('seo_title', { length: 200 }),
  seoDescription: text('seo_description'),
  ogImageId: integer('og_image_id'),
  sortOrder: integer('sort_order').notNull().default(9999),
  inNav: boolean('in_nav').notNull().default(false),
  /** A curated, indexable facet page rather than a real category —
   *  e.g. /products/trim-mouldings/white-oak/. See spec §2.4. */
  isPromotedFacet: boolean('is_promoted_facet').notNull().default(false),
  facetQuery: text('facet_query'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  slugIdx: uniqueIndex('categories_slug_idx').on(t.slug),
  parentIdx: index('categories_parent_idx').on(t.parentId),
}))

/* --------------------------------------------------------------- products */

export const products = pgTable('products', {
  id: serial('id').primaryKey(),

  /** Original UPCP Item_ID. Kept so redirects and re-imports stay traceable. */
  legacyItemId: integer('legacy_item_id'),

  slug: varchar('slug', { length: 220 }).notNull(),
  productCode: varchar('product_code', { length: 60 }),
  name: varchar('name', { length: 300 }).notNull(),
  summary: text('summary'),
  description: text('description'),

  primaryCategoryId: integer('primary_category_id').references(() => categories.id),

  /** Parsed from the free-text size. Enables range filtering and correct sorting. */
  thicknessIn: numeric('thickness_in', { precision: 8, scale: 4 }),
  widthIn: numeric('width_in', { precision: 8, scale: 4 }),
  /** Height in inches (80 = 80"). Drives the height filter on the catalogue. */
  heightIn: numeric('height_in', { precision: 6, scale: 2 }),
  /** The original string, preserved for display: '3/4 X 2-3/4', '5/8 x 5" face'. */
  sizeDisplay: varchar('size_display', { length: 200 }),

  /** The product as a whole: the best availability across the species it is
   *  milled in, so the catalogue filter and sort have one value to work with.
   *  Derived on import — product_attributes.availability is the truth. It is
   *  still set directly for the products that have no species recorded yet. */
  availability: availabilityEnum('availability'),
  leadTime: varchar('lead_time', { length: 120 }),

  /** How the product is sold — Lft, Ea, SqFt, Kit, Pc. Comes from the Master
   *  Product List; nothing in the legacy data carried it. */
  uom: varchar('uom', { length: 20 }),

  /** Profile is also available as a flexible moulding.
   *  flexAvailability stores the availability code (in_stock / quick_ship /
   *  made_to_order). flexAvailable is kept as the legacy boolean synonym and
   *  stays in sync: true whenever flexAvailability is not null. */
  flexAvailable: boolean('flex_available').notNull().default(false),
  flexAvailability: availabilityEnum('flex_availability'),

  price: numeric('price', { precision: 10, scale: 2 }),
  salePrice: numeric('sale_price', { precision: 10, scale: 2 }),

  status: productStatusEnum('status').notNull().default('draft'),
  /** Hidden from the public site, but still in the admin and in print catalogues. */
  hiddenFromSite: boolean('hidden_from_site').notNull().default(false),

  seoTitle: varchar('seo_title', { length: 200 }),
  seoDescription: text('seo_description'),
  ogImageId: integer('og_image_id'),

  /** Carried across from UPCP so popular products can be prioritised. */
  legacyViews: integer('legacy_views').notNull().default(0),
  /** Product page visits on this site: the popularity count. legacyViews is the old WordPress count, kept but unused. */
  views: integer('views').notNull().default(0),

  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  publishedAt: timestamp('published_at', { withTimezone: true }),
}, (t) => ({
  slugIdx: uniqueIndex('products_slug_idx').on(t.slug),
  codeIdx: index('products_code_idx').on(t.productCode),
  catIdx: index('products_category_idx').on(t.primaryCategoryId),
  availIdx: index('products_availability_idx').on(t.availability),
  statusIdx: index('products_status_idx').on(t.status),
  widthIdx: index('products_width_idx').on(t.widthIn),
}))

export const productCategories = pgTable('product_categories', {
  productId: integer('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  categoryId: integer('category_id').notNull().references(() => categories.id, { onDelete: 'cascade' }),
}, (t) => ({
  pk: primaryKey({ columns: [t.productId, t.categoryId] }),
}))

/* ------------------------------------------------------------- attributes */

export const attributes = pgTable('attributes', {
  id: serial('id').primaryKey(),
  key: varchar('key', { length: 60 }).notNull(),
  name: varchar('name', { length: 120 }).notNull(),
  sortOrder: integer('sort_order').notNull().default(9999),
}, (t) => ({
  keyIdx: uniqueIndex('attributes_key_idx').on(t.key),
}))

export const attributeValues = pgTable('attribute_values', {
  id: serial('id').primaryKey(),
  attributeId: integer('attribute_id').notNull().references(() => attributes.id, { onDelete: 'cascade' }),
  slug: varchar('slug', { length: 120 }).notNull(),
  value: varchar('value', { length: 160 }).notNull(),
  sortOrder: integer('sort_order').notNull().default(9999),
}, (t) => ({
  uniq: uniqueIndex('attribute_values_attr_slug_idx').on(t.attributeId, t.slug),
}))

/** Which categories an attribute applies to (e.g. Height under Interior Doors). */
export const attributeCategories = pgTable('attribute_categories', {
  attributeId: integer('attribute_id').notNull().references(() => attributes.id, { onDelete: 'cascade' }),
  categoryId: integer('category_id').notNull().references(() => categories.id, { onDelete: 'cascade' }),
}, (t) => ({
  pk: primaryKey({ columns: [t.attributeId, t.categoryId] }),
}))

export const productAttributes = pgTable('product_attributes', {
  productId: integer('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  attributeValueId: integer('attribute_value_id').notNull().references(() => attributeValues.id, { onDelete: 'cascade' }),
  /** How the product ships in THIS species. A profile is often in stock in
   *  poplar and made to order in walnut, so availability belongs on the tick
   *  rather than on the product. Null on non-species attributes. */
  availability: availabilityEnum('availability'),
}, (t) => ({
  pk: primaryKey({ columns: [t.productId, t.attributeValueId] }),
  valueIdx: index('product_attributes_value_idx').on(t.attributeValueId),
  availIdx: index('product_attributes_availability_idx').on(t.availability),
}))

/* ------------------------------------------------------------- part IDs */

/** The supplier/ERP code per species, e.g. CAS-302 in poplar → CAS-302-AP-R.
 *  Its own table rather than a column on the species tick: Flex comes in
 *  several lengths, and some species are not on the site's species list. */
export const productPartIds = pgTable('product_part_ids', {
  id: serial('id').primaryKey(),
  productId: integer('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  species: varchar('species', { length: 60 }).notNull(),
  partId: varchar('part_id', { length: 80 }),
  /** Purchase increment in feet for this Part ID: quantities must be whole multiples. Null = any. */
  purchaseIncrement: numeric('purchase_increment', { precision: 8, scale: 2 }),
  price: varchar('price', { length: 20 }),
  salePrice: varchar('sale_price', { length: 20 }),
  name: varchar('name', { length: 200 }),
  uom: varchar('uom', { length: 20 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  partIdIdx: uniqueIndex('product_part_ids_part_id_idx').on(t.partId),
  productIdx: index('product_part_ids_product_idx').on(t.productId),
}))

/* --------------------------------------------------- species import runs */

/** One row per species-sheet import, holding every product code that sheet
 *  carried.
 *
 *  The sheet is not the catalogue — it has never covered every product — so
 *  "absent from the sheet" cannot mean "discontinued" on its own. What it can
 *  mean is "Royal Wood Shop took this row out since last time", and that is
 *  only knowable by comparing against the previous sheet. This table is that
 *  memory. */
export const speciesImportRuns = pgTable('species_import_runs', {
  id: serial('id').primaryKey(),
  fileName: varchar('file_name', { length: 300 }),
  userEmail: varchar('user_email', { length: 254 }),
  rowCount: integer('row_count').notNull().default(0),
  matched: integer('matched').notNull().default(0),
  /** JSON array of the product codes present in the sheet. */
  codes: text('codes').notNull(),
  /** JSON array of the codes this run archived, if any. */
  archived: text('archived'),
  /** A baseline run records the codes without writing any species — used once,
   *  to give the first real import something to compare against. */
  baseline: boolean('baseline').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  createdIdx: index('species_import_runs_created_idx').on(t.createdAt),
}))

/* ----------------------------------------------------------------- images */

export const productImages = pgTable('product_images', {
  id: serial('id').primaryKey(),
  productId: integer('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  storageKey: text('storage_key').notNull(),
  /** Required. The legacy site auto-generated '{title}-image', which is worthless. */
  altText: varchar('alt_text', { length: 300 }).notNull(),
  width: integer('width'),
  height: integer('height'),
  role: imageRoleEnum('role').notNull().default('profile_drawing'),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  productIdx: index('product_images_product_idx').on(t.productId),
}))

export const relatedProducts = pgTable('related_products', {
  productId: integer('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  relatedProductId: integer('related_product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  sortOrder: integer('sort_order').notNull().default(0),
}, (t) => ({
  pk: primaryKey({ columns: [t.productId, t.relatedProductId] }),
}))

/* -------------------------------------------------------------- redirects */

/** Editable in the admin without a deploy. 2,148 product redirects at launch,
 *  across four legacy URL patterns. See spec §3. */
export const redirects = pgTable('redirects', {
  id: serial('id').primaryKey(),
  fromPath: varchar('from_path', { length: 500 }).notNull(),
  toPath: varchar('to_path', { length: 500 }).notNull(),
  statusCode: integer('status_code').notNull().default(301),
  hits: integer('hits').notNull().default(0),
  lastHitAt: timestamp('last_hit_at', { withTimezone: true }),
  note: varchar('note', { length: 300 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  fromIdx: uniqueIndex('redirects_from_idx').on(t.fromPath),
}))

/** Unmatched 404s, so gaps in the redirect map surface instead of hiding. */
export const notFoundLog = pgTable('not_found_log', {
  id: serial('id').primaryKey(),
  path: varchar('path', { length: 500 }).notNull(),
  referrer: varchar('referrer', { length: 500 }),
  hits: integer('hits').notNull().default(1),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  pathIdx: uniqueIndex('not_found_log_path_idx').on(t.path),
}))

/* -------------------------------------------------------- contact messages */

/** Enquiries from the public contact form. Saved first, emailed second, so a
 *  mail outage never loses a customer. `emailedAt` stays null until the
 *  notification actually went out; `emailError` says why it did not. */
export const contactMessages = pgTable('contact_messages', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 160 }).notNull(),
  email: varchar('email', { length: 254 }).notNull(),
  phone: varchar('phone', { length: 40 }),
  message: text('message').notNull(),
  ip: varchar('ip', { length: 64 }),
  emailedAt: timestamp('emailed_at', { withTimezone: true }),
  emailError: text('email_error'),
  /** Set when someone opens the entry in the admin inbox. Null means new. */
  readAt: timestamp('read_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  createdIdx: index('contact_messages_created_idx').on(t.createdAt),
}))

/* ------------------------------------------------------------------ users */

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  email: varchar('email', { length: 254 }).notNull(),
  passwordHash: text('password_hash').notNull(),
  name: varchar('name', { length: 160 }),
  role: userRoleEnum('role').notNull().default('editor'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  emailIdx: uniqueIndex('users_email_idx').on(t.email),
}))

/* ------------------------------------------------------------------ blog */

export const postStatusEnum = pgEnum('post_status', ['draft', 'published'])

/** Articles. Their web addresses are kept exactly as the WordPress site used
 *  them — these are the best-ranking pages on the site and changing them would
 *  cost hard-won position for no benefit. */
export const posts = pgTable('posts', {
  id: serial('id').primaryKey(),
  legacyId: integer('legacy_id'),
  slug: varchar('slug', { length: 220 }).notNull(),
  title: varchar('title', { length: 300 }).notNull(),
  excerpt: text('excerpt'),
  contentHtml: text('content_html'),
  featuredImage: text('featured_image'),
  featuredImageAlt: varchar('featured_image_alt', { length: 300 }),
  status: postStatusEnum('status').notNull().default('draft'),
  seoTitle: varchar('seo_title', { length: 200 }),
  seoDescription: text('seo_description'),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  slugIdx: uniqueIndex('posts_slug_idx').on(t.slug),
  publishedIdx: index('posts_published_idx').on(t.publishedAt),
  statusIdx: index('posts_status_idx').on(t.status),
}))

export const postCategories = pgTable('post_categories', {
  id: serial('id').primaryKey(),
  slug: varchar('slug', { length: 120 }).notNull(),
  name: varchar('name', { length: 160 }).notNull(),
}, (t) => ({ slugIdx: uniqueIndex('post_categories_slug_idx').on(t.slug) }))

export const postsToCategories = pgTable('posts_to_categories', {
  postId: integer('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
  categoryId: integer('category_id').notNull().references(() => postCategories.id, { onDelete: 'cascade' }),
}, (t) => ({ pk: primaryKey({ columns: [t.postId, t.categoryId] }) }))

/* --------------------------------------------------------- activity log */

/** Who changed what, and when.
 *
 *  The actor's email is copied in rather than joined, so the history survives
 *  a user being removed — an audit trail that disappears with the account is
 *  not much of an audit trail. */
export const activityLog = pgTable('activity_log', {
  id: serial('id').primaryKey(),
  userId: integer('user_id'),
  userEmail: varchar('user_email', { length: 254 }),
  action: varchar('action', { length: 60 }).notNull(),
  /** 'milestone' — changed many things at once, or changed what the public
   *  sees. 'detail' — a single field, an image, a sign-in. Milestones are the
   *  default view and are kept indefinitely; detail is pruned after 90 days. */
  level: varchar('level', { length: 12 }).notNull().default('detail'),
  entityType: varchar('entity_type', { length: 40 }),
  entityId: integer('entity_id'),
  entityLabel: varchar('entity_label', { length: 300 }),
  details: text('details'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  createdIdx: index('activity_log_created_idx').on(t.createdAt),
  entityIdx: index('activity_log_entity_idx').on(t.entityType, t.entityId),
}))

/* ------------------------------------------- search console (Google) cache */

/** Google's Search Analytics API is slow (1–3s) and rate limited, and its data
 *  only settles after ~2 days. So we never call it from a page load: a cached
 *  row is served immediately and refreshed in the background once it is older
 *  than the TTL. One row per (property, report) pair; payload is the raw JSON
 *  we shaped for the dashboard. */
export const searchConsoleCache = pgTable('search_console_cache', {
  id: serial('id').primaryKey(),
  /** The GSC property, exactly as Google names it, e.g.
   *  'http://www.cbeckermann.com/' or 'sc-domain:royalwoodshop.com'. */
  siteUrl: varchar('site_url', { length: 300 }).notNull(),
  /** 'summary' | 'trend' | 'queries' | 'pages' | 'coverage' */
  report: varchar('report', { length: 40 }).notNull(),
  payload: text('payload').notNull(),
  /** Null when the last refresh succeeded. Holds the message when it did not,
   *  so the dashboard can say what is wrong instead of showing nothing. */
  error: text('error'),
  fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  uniq: uniqueIndex('search_console_cache_key_idx').on(t.siteUrl, t.report),
}))

/** Cached Google Analytics reports. Same shape and same reasoning as the
 *  Search Console cache above: the dashboard must render from the database
 *  without waiting on Google, and must be able to say what went wrong rather
 *  than show an empty panel. One row per (property, report) pair. */
export const analyticsCache = pgTable('analytics_cache', {
  id: serial('id').primaryKey(),
  /** The GA4 numeric property id, e.g. '312678442'. Not the measurement id
   *  (G-XXXXXXX) and not the account id — the Data API wants the property. */
  propertyId: varchar('property_id', { length: 40 }).notNull(),
  /** 'summary' | 'trend' | 'pages' | 'channels' */
  report: varchar('report', { length: 40 }).notNull(),
  payload: text('payload').notNull(),
  error: text('error'),
  fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  uniq: uniqueIndex('analytics_cache_key_idx').on(t.propertyId, t.report),
}))

/* -------------------------------------------------------------- relations */

export const categoriesRelations = relations(categories, ({ one, many }) => ({
  parent: one(categories, { fields: [categories.parentId], references: [categories.id], relationName: 'parent' }),
  products: many(productCategories),
}))

export const productsRelations = relations(products, ({ one, many }) => ({
  primaryCategory: one(categories, { fields: [products.primaryCategoryId], references: [categories.id] }),
  categories: many(productCategories),
  attributes: many(productAttributes),
  images: many(productImages),
}))

export const productCategoriesRelations = relations(productCategories, ({ one }) => ({
  product: one(products, { fields: [productCategories.productId], references: [products.id] }),
  category: one(categories, { fields: [productCategories.categoryId], references: [categories.id] }),
}))

export const attributeValuesRelations = relations(attributeValues, ({ one, many }) => ({
  attribute: one(attributes, { fields: [attributeValues.attributeId], references: [attributes.id] }),
  products: many(productAttributes),
}))

export const productAttributesRelations = relations(productAttributes, ({ one }) => ({
  product: one(products, { fields: [productAttributes.productId], references: [products.id] }),
  value: one(attributeValues, { fields: [productAttributes.attributeValueId], references: [attributeValues.id] }),
}))

export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, { fields: [productImages.productId], references: [products.id] }),
}))

/* ------------------------------------------------------------ quote requests */

/** Get a Quote: a project enquiry with product lines and attached files. */
export const quoteRequests = pgTable('quote_requests', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 160 }).notNull(),
  company: varchar('company', { length: 160 }),
  email: varchar('email', { length: 254 }).notNull(),
  phone: varchar('phone', { length: 40 }).notNull(),
  notes: text('notes'),
  ip: varchar('ip', { length: 64 }),
  emailedAt: timestamp('emailed_at', { withTimezone: true }),
  emailError: text('email_error'),
  /** Set when someone opens the request in the admin inbox. Null means new. */
  readAt: timestamp('read_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  createdIdx: index('quote_requests_created_idx').on(t.createdAt),
}))

export const quoteItems = pgTable('quote_items', {
  id: serial('id').primaryKey(),
  requestId: integer('request_id').notNull().references(() => quoteRequests.id, { onDelete: 'cascade' }),
  productId: integer('product_id'),
  productCode: varchar('product_code', { length: 120 }),
  productName: varchar('product_name', { length: 300 }).notNull(),
  quantity: integer('quantity').notNull(),
  uom: varchar('uom', { length: 40 }),
  /** The wood the line is quoted in, when the product is sold in more than one. */
  species: varchar('species', { length: 60 }),
  note: varchar('note', { length: 500 }),
  position: integer('position').notNull().default(0),
}, (t) => ({
  requestIdx: index('quote_items_request_idx').on(t.requestId),
}))

/** Attachments are kept in the database, not in public/uploads: plans and
 *  door schedules are customer documents and must not be publicly reachable. */
export const quoteFiles = pgTable('quote_files', {
  id: serial('id').primaryKey(),
  requestId: integer('request_id').notNull().references(() => quoteRequests.id, { onDelete: 'cascade' }),
  filename: varchar('filename', { length: 255 }).notNull(),
  contentType: varchar('content_type', { length: 120 }).notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  data: bytea('data').notNull(),
}, (t) => ({
  requestIdx: index('quote_files_request_idx').on(t.requestId),
}))

/* ------------------------------------------------------ print catalogues */

/** A saved selection of products, printed as one PDF. Items hold product IDs
 *  only, so a reprint shows the current product details. */
export const printCatalogues = pgTable('print_catalogues', {
  id: serial('id').primaryKey(),
  title: varchar('title', { length: 200 }).notNull().default('Product Catalogue'),
  showPrices: boolean('show_prices').notNull().default(false),
  coverImageKey: text('cover_image_key'),
  coverDate: varchar('cover_date', { length: 60 }),
  style: jsonb('style'),
  createdByEmail: varchar('created_by_email', { length: 255 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const printCatalogueItems = pgTable('print_catalogue_items', {
  id: serial('id').primaryKey(),
  catalogueId: integer('catalogue_id').notNull().references(() => printCatalogues.id, { onDelete: 'cascade' }),
  productId: integer('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  sortOrder: integer('sort_order').notNull().default(0),
  hidden: boolean('hidden').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  uniq: uniqueIndex('print_catalogue_items_unique').on(t.catalogueId, t.productId),
  orderIdx: index('print_catalogue_items_order_idx').on(t.catalogueId, t.sortOrder),
}))

/* ------------------------------------------------------------ site settings */

/** Site-wide switches, one row per key. A missing key takes its default in code. */
export const siteSettings = pgTable('site_settings', {
  key: varchar('key', { length: 60 }).primaryKey(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})
