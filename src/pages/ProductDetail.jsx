import { Link, useParams, useNavigate } from 'react-router'
import { useMemo, useState } from 'react'
import { catalogueProducts, productPath, relatedTo, speciesSummary, availabilityKeys, subsOf, isHeightSub } from '../data/catalogue'
import { srcSet, thumbSrc, imageFit } from '../lib/images'
import { askAbout, useStashtAsk } from '../lib/stasht-front-desk'
import TableScroll from '../components/TableScroll'

function ChevronRight() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M4 2l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function DownloadIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <path d="M8 1v9m0 0L4.5 6.5M8 10l3.5-3.5M1.5 11.5v1a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-1"
        stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function PrintIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <path d="M4 6V1.5h8V6M4 12H2.5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h11a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H12M4 9.5h8v5H4v-5Z"
        stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * Stasht Front Desk's "Ask us…" (staging-only demo, src/lib/stasht-front-desk.js):
 * opens the chat about this product. Chris (16 Dec 2026): on the product page, not
 * the catalogue cards, first in the buttons row, before Download Spec Sheet and
 * Print. Same outlined blue button as on the cards, filling blue on hover (Chris:
 * blue, not a solid fill). Nothing renders unless VITE_STASHT_ASK_US=on and Stasht knows
 * the product.
 */
function AskUsButton({ product }) {
  const products = useMemo(() => [product], [product])
  const ask = useStashtAsk(products)
  const id = ask.idFor(product)
  if (!id) return null
  const short = ask.label.replace(/[\s.…]+$/u, '') || 'Ask us'
  return (
    <button
      type="button"
      data-stasht-ask={id}
      aria-label={`${short} about ${product.name}`}
      onClick={() => askAbout(id, product.name)}
      className="flex items-center gap-2 rounded-lg border border-royal-blue bg-white px-6 py-3 font-sans text-sm font-medium text-royal-blue transition-colors hover:bg-royal-blue hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-royal-blue print:hidden"
    >
      {ask.label}
    </button>
  )
}

/**
 * Print-only specification sheet, for the browser's own Ctrl+P. The Download
 * and Print buttons use the PDF built from the same layout in
 * lib/spec-sheet.server.js.
 *
 * A purpose-built one-page layout rather than a restyled web page — the site
 * layout uses min-h-screen and multi-column grids that do not translate to
 * paper. Everything else on the page is hidden when printing.
 */
function SpecSheet({ product }) {
  const rows = [
    ['Category', product.category],
    ['Sub-Category', subsOf(product).join(', ')],
    ['Product code', product.productCode],
    ['Size', product.size],
    ['Species', product.species?.length ? speciesSummary(product) : null],
    ['Availability', product.availabilityLabel],
    ['Lead time', product.leadTime],
  ].filter(([, v]) => v)

  return (
    <div className="hidden print:block">
      <div className="flex items-start justify-between border-b border-gray-400 pb-3">
        <div>
          <p className="font-serif text-xl font-bold text-black">The Royal Wood Shop</p>
          <p className="font-sans text-[11px] text-gray-600">Product specification sheet</p>
        </div>
        <p className="font-sans text-[11px] text-gray-600">Since 1982 · royalwoodshop.com</p>
      </div>

      <h1 className="mt-5 font-serif text-2xl leading-tight font-bold text-black">{product.name}</h1>
      {product.productCode && (
        <p className="mt-1 font-sans text-sm tracking-wide text-gray-700">{product.productCode}</p>
      )}

      {(() => {
        const first = product.images?.[0]?.url ?? product.image
        const second = product.images?.[1]?.url
        if (!first) return null
        if (second) {
          return (
            <div className="my-5 flex justify-center gap-4">
              <img src={first} alt={`${product.name} photo 1`} className="max-h-[75mm] max-w-[45%] object-contain" />
              <img src={second} alt={`${product.name} photo 2`} className="max-h-[75mm] max-w-[45%] object-contain" />
            </div>
          )
        }
        return (
          <img src={first} alt={`${product.name} profile drawing`} className="mx-auto my-5 max-h-[75mm] w-auto object-contain" />
        )
      })()}

      <table className="w-full border-collapse">
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label} className="border-b border-gray-200">
              <th className="w-[38%] py-1.5 text-left align-top font-sans text-[11px] font-bold text-gray-700">
                {label}
              </th>
              <td className="py-1.5 text-left align-top font-sans text-[11px] text-black">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {product.description && (
        <p className="mt-4 font-sans text-[11px] leading-relaxed text-gray-800">{product.description}</p>
      )}

      <div className="mt-6 border-t border-gray-400 pt-3">
        <p className="font-sans text-[10px] text-gray-700">
          18237 Woodbine Ave, East Gwillimbury, ON L0G 1V0 · 905-727-1387 · info@royalwoodshop.com
        </p>
        <p className="font-sans text-[10px] text-gray-500">
          royalwoodshop.com/products/{product.categorySlug}/{product.slug} · Sizes and availability
          subject to change; confirm at time of order.
        </p>
      </div>
    </div>
  )
}

function RelatedCard({ product }) {
  return (
    <Link
      to={productPath(product)}
      className="group flex flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white transition-shadow duration-300 hover:shadow-lg"
    >
      <div className={`aspect-[4/3] w-full overflow-hidden bg-white ${imageFit(product.imageRole).pad ? 'p-4' : ''}`}>
        {/* No picture yet: an <img> with no src shows a broken icon and its alt
            text, so show the same placeholder as the catalogue instead. */}
        {product.image ? (
          <img
            src={thumbSrc(product.image, product.imageWidth)}
            srcSet={srcSet(product.image, product.imageWidth) ?? undefined}
            sizes="(min-width: 1024px) 300px, 45vw"
            alt={`${product.name}${product.productCode ? ` (${product.productCode})` : ''} profile drawing`}
            loading="lazy"
            className={`h-full w-full ${imageFit(product.imageRole).className} transition-transform duration-300 group-hover:scale-105`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gray-50">
            <svg width="48" height="48" viewBox="0 0 48 48" fill="none" className="text-gray-300" aria-hidden="true">
              <rect x="6" y="10" width="36" height="28" rx="3" stroke="currentColor" strokeWidth="2"/>
              <circle cx="17" cy="20" r="4" stroke="currentColor" strokeWidth="2"/>
              <path d="M6 32l10-8 8 6 6-5 12 9" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
            </svg>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="font-serif text-base leading-snug font-medium text-tundora">{product.name}</p>
        <div className="mt-auto flex flex-col gap-0.5 font-sans text-xs text-gray-500">
          <p>
            <span className="font-medium text-gray-700">Product Code </span>
            {product.productCode}
          </p>
          {product.size && (
            <p>
              <span className="font-medium text-gray-700">Size </span>
              {product.size}
            </p>
          )}
        </div>
      </div>
    </Link>
  )
}

function Gallery({ product }) {
  const images = product.images?.length
    ? product.images
    : product.image
      ? [{ url: product.image, role: product.imageRole, width: product.imageWidth, alt: product.name }]
      : []
  const [active, setActive] = useState(0)
  const main = images[active] ?? images[0]

  return (
    <div className="flex flex-col gap-3">
      {images.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {images.map((img, i) => (
            <button
              key={img.url}
              type="button"
              onClick={() => setActive(i)}
              className={`h-16 w-16 overflow-hidden rounded-lg border-2 bg-white transition-colors ${i === active ? 'border-royal-blue' : 'border-gray-200 hover:border-gray-400'}`}
            >
              <img src={thumbSrc(img.url, img.width)} alt="" className="h-full w-full object-contain p-1" />
            </button>
          ))}
        </div>
      )}
      <div className={`w-full overflow-hidden rounded-2xl border border-gray-100 bg-white ${imageFit(main.role).pad ? 'p-4' : 'aspect-[4/3]'}`}>
        <img
          key={main.url}
          src={main.url}
          srcSet={srcSet(main.url, main.width) ?? undefined}
          sizes="(min-width: 1024px) 480px, 92vw"
          alt={main.alt || product.name}
          className={imageFit(main.role).pad ? 'w-full object-contain' : `h-full w-full ${imageFit(main.role).className}`}
        />
      </div>
    </div>
  )
}

export default function ProductDetail({ product: productProp = null, related: relatedProp = null, showPrices = false }) {
  const { slug } = useParams()
  const navigate = useNavigate()
  const product = productProp ?? catalogueProducts.find((p) => p.slug === slug)

  if (!product) {
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-6 py-32 text-center">
        <p className="font-serif text-2xl font-bold text-tundora">Product not found</p>
        <p className="font-sans text-gray-500">The product you're looking for doesn't exist or has been removed.</p>
        <Link
          to="/products"
          className="rounded-lg border border-royal-blue bg-royal-blue px-6 py-3 font-sans text-sm text-white transition-colors hover:border-royal-blue-dark hover:bg-royal-blue-dark"
        >
          Back to Catalogue
        </Link>
      </section>
    )
  }

  const related = relatedProp ?? catalogueProducts.filter(
    (p) => p.id !== product.id && subsOf(p).some((s) => subsOf(product).includes(s)),
  ).slice(0, 4)

  const AVAILABILITY_BADGE = {
    in_stock:      { label: 'Stock Item',      className: 'bg-green-100 text-green-800' },
    quick_ship:    { label: 'Quick Ship',    className: 'bg-amber-100 text-amber-800' },
    made_to_order: { label: 'Made-to-Order', className: 'bg-gray-100 text-gray-600' },
  }

  const partIds = product.partIds ?? []
  const normalizeSpecies = (s) => s === 'White Pine' ? 'Clear Pine' : s
  const listed = new Set((product.speciesAvailability ?? []).map((s) => s.name))
  const partIdsOf = (species) => partIds
    .filter((p) => normalizeSpecies(p.species) === species && p.partId)
    .map((p) => p.partId)
  const priceOf = (species) => {
    const match = partIds.find((p) => normalizeSpecies(p.species) === species && p.price)
    return match?.price ?? null
  }
  const salePriceOf = (species) => {
    const match = partIds.find((p) => normalizeSpecies(p.species) === species && p.salePrice)
    return match?.salePrice ?? null
  }
  const otherPartIds = partIds.filter((p) => !listed.has(normalizeSpecies(p.species)))

  // Merge all species (from availability + those with part IDs only) into a single table
  const allSpecies = [
    ...(product.speciesAvailability ?? []).map((s) => ({
      name: s.name,
      availability: s.availability,
      partIds: partIdsOf(s.name),
      price: priceOf(s.name),
      salePrice: salePriceOf(s.name),
    })),
    ...Object.entries(
      otherPartIds.reduce((acc, p) => {
        const species = normalizeSpecies(p.species)
        if (!acc[species]) acc[species] = { partIds: [], price: null, salePrice: null }
        if (p.partId) acc[species].partIds.push(p.partId)
        if (p.price) acc[species].price = p.price
        if (p.salePrice) acc[species].salePrice = p.salePrice
        return acc
      }, {})
    ).map(([species, data]) => ({
      name: species,
      availability: null,
      partIds: data.partIds,
      price: data.price,
      salePrice: data.salePrice,
    })),
  ]

  // Remove duplicates (species that exist in both availability and otherPartIds)
  const uniqueSpecies = Array.from(
    new Map(allSpecies.map((s) => [s.name, s])).values()
  ).map((s) => ({
    ...s,
    partIds: s.partIds || [],
    price: s.price || null,
    salePrice: s.salePrice || null,
  }))

  const specs = [
    { label: 'Category', value: product.category },
    { label: 'Sub-Category', value: subsOf(product).filter((s) => !isHeightSub(s)).join(', ') },
    { label: 'Product Code', value: product.productCode },
    { label: 'Size', value: product.size },
    // Door height is a product attribute (inches), shown as its own card when set.
    ...(product.heights?.length ? [{ label: 'Height', value: product.heights.map((h) => `${h}"`).join(', ') }] : []),
    // Every other attribute the product is ticked with: one card per attribute.
    ...(product.attributeCards ?? []).map((a) => ({ label: a.name, value: a.values.join(', ') })),
    { label: 'Unit of Measure', value: product.uom ?? null },
    {
      label: 'Available in',
      value: product.species?.length ? speciesSummary(product) : null,
      fullWidth: true,
      render: uniqueSpecies.length
        ? () => (
            <TableScroll>
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="py-2 pr-3 font-sans text-xs font-semibold uppercase text-gray-500">Specifications</th>
                    <th className="py-2 px-3 font-sans text-xs font-semibold uppercase text-gray-500">Part ID</th>
                    {showPrices && <th className="py-2 px-3 font-sans text-xs font-semibold uppercase text-gray-500">Price</th>}
                    <th className="py-2 px-3 font-sans text-xs font-semibold uppercase text-gray-500">Availability</th>
                    <th className="py-2 pl-3" aria-label="Get a quote" />
                  </tr>
                </thead>
                <tbody>
                  {uniqueSpecies.map((row) => {
                    const badge = row.availability ? AVAILABILITY_BADGE[row.availability] : null
                    return (
                      <tr key={row.name} className="border-b border-gray-100">
                        <td className="py-3 pr-3 font-sans text-sm text-tundora">{row.name}</td>
                        <td className="py-3 px-3 font-mono text-xs text-gray-600">{row.partIds.length ? row.partIds.join(', ') : '—'}</td>
                        {showPrices && (
                        <td className="py-3 px-3 font-sans text-sm">
                          {row.salePrice ? (
                            <span className="flex flex-col gap-0.5">
                              <span className="font-semibold text-red-600">${Number(row.salePrice).toFixed(2)}</span>
                              {row.price && <span className="text-xs text-gray-400 line-through">${Number(row.price).toFixed(2)}</span>}
                            </span>
                          ) : row.price ? (
                            <span className="text-tundora">${Number(row.price).toFixed(2)}</span>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>
                        )}
                        <td className="py-3 px-3">
                          {row.salePrice && (
                            <span className="inline-flex items-center rounded-full bg-red-500 px-2 py-0.5 text-xs font-medium text-white mr-2">On Sale</span>
                          )}
                          {badge ? (
                            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}>
                              {badge.label}
                            </span>
                          ) : (
                            <span className="text-xs text-gray-400">—</span>
                          )}
                        </td>
                        <td className="py-3 pl-3 text-right">
                          {product.dbId != null && (
                            <Link
                              to={`/get-a-quote?add=${encodeURIComponent(`${product.dbId}|${row.name}`)}`}
                              className="inline-flex items-center whitespace-nowrap rounded-lg border border-gray-300 bg-white px-3 py-1.5 font-sans text-xs font-medium text-tundora transition-colors hover:border-royal-blue hover:text-royal-blue"
                            >
                              Get a quote
                            </Link>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </TableScroll>
          )
        : null,
    },
    { label: 'Lead time', value: product.leadTime ?? null },
  ].filter((s) => s.value || s.render)

  return (
    <div className="w-full bg-[#fbfbfb]">
      <SpecSheet product={product} />
      <div className="print:hidden">
      {/* Breadcrumb */}
      <div className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-[1280px] items-center gap-2 px-6 py-3 font-sans text-xs text-gray-400 lg:px-8">
          <Link to="/" className="transition-colors hover:text-royal-blue">Home</Link>
          <ChevronRight />
          <Link to="/products" className="transition-colors hover:text-royal-blue">Catalogue</Link>
          <ChevronRight />
          <span className="text-tundora">{product.name}</span>
        </div>
      </div>

      {/* Main product section */}
      <section className="py-12 lg:py-20">
        <div className="mx-auto max-w-[1280px] px-6 lg:px-8">
          <div className="flex flex-col gap-10 lg:flex-row lg:gap-16">
            {/* Image gallery */}
            <div className="w-full shrink-0 lg:w-[480px]">
              {(product.image || product.images?.length > 0)
                ? <Gallery product={product} />
                : (
                  <div className="flex aspect-[4/3] w-full items-center justify-center rounded-2xl border border-gray-100 bg-gray-50">
                    <svg width="64" height="64" viewBox="0 0 48 48" fill="none" className="text-gray-300">
                      <rect x="6" y="10" width="36" height="28" rx="3" stroke="currentColor" strokeWidth="1.5"/>
                      <circle cx="17" cy="20" r="4" stroke="currentColor" strokeWidth="1.5"/>
                      <path d="M6 32l10-8 8 6 6-5 12 9" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
                    </svg>
                  </div>
                )
              }
            </div>

            {/* Details */}
            <div className="flex flex-1 flex-col gap-6">
              <div className="flex flex-col gap-2">
                {/* Back to wherever they browsed from, filters intact; a visitor
                    who landed here directly goes to the product's category. */}
                <Link
                  to={`/products/${product.categorySlug}${product.subcategory ? `?sub=${encodeURIComponent(product.subcategory)}` : ''}`}
                  onClick={(e) => {
                    // idx is React Router's own count of in-app history entries;
                    // 0 means this is the first page of the visit.
                    if (window.history.state?.idx > 0) { e.preventDefault(); navigate(-1) }
                  }}
                  className="mb-2 inline-flex w-fit items-center gap-1.5 font-sans text-sm text-gray-500 transition-colors hover:text-royal-blue print:hidden"
                >
                  <span aria-hidden="true">←</span> Back to catalogue
                </Link>
                <p className="font-sans text-xs font-bold tracking-widest text-royal-blue uppercase">
                  <Link to={`/products/${product.categorySlug}`} className="hover:underline">{product.category}</Link>
                  {product.subcategory && (
                    <>
                      {' · '}
                      <Link to={`/products/${product.categorySlug}?sub=${encodeURIComponent(product.subcategory)}`} className="hover:underline">
                        {product.subcategory}
                      </Link>
                    </>
                  )}
                </p>
                <h1 className="font-serif text-3xl font-bold leading-tight text-tundora lg:text-4xl">
                  {product.name}
                </h1>
                {product.description && (
                  <p className="mt-2 font-sans text-base leading-relaxed text-gray-600">
                    {product.description}
                  </p>
                )}
              </div>

              <div className="h-px w-full bg-gray-200" />

              {/* Specs */}
              <div className="flex flex-col gap-3">
                <p className="font-serif text-sm font-bold text-tundora">Details</p>
                <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {specs.map(({ label, value, render, fullWidth }) => (
                    <div key={label} className={`flex flex-col gap-0.5 rounded-xl bg-white p-3.5 border border-gray-100 ${fullWidth ? 'sm:col-span-2' : ''}`}>
                      <dt className="font-sans text-xs font-semibold tracking-wide text-gray-400 uppercase">{label}</dt>
                      <dd className="font-sans text-sm font-medium text-tundora">{render ? render() : value}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="h-px w-full bg-gray-200" />

              {/* CTAs */}
              <div className="flex flex-wrap gap-3">
                <AskUsButton product={product} />
                {/* Plain <a>, not <Link>: these are PDF files, not app routes */}
                <a
                  href={`${productPath(product)}/spec-sheet.pdf?download=1`}
                  download
                  className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-6 py-3 font-sans text-sm font-medium text-tundora transition-colors hover:border-royal-blue hover:text-royal-blue print:hidden"
                >
                  <DownloadIcon />
                  Download Spec Sheet
                </a>
                <a
                  href={`${productPath(product)}/spec-sheet.pdf`}
                  target="_blank"
                  rel="noopener"
                  className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-6 py-3 font-sans text-sm font-medium text-tundora transition-colors hover:border-royal-blue hover:text-royal-blue print:hidden"
                >
                  <PrintIcon />
                  Print
                </a>
              </div>

              <p className="font-sans text-xs text-gray-400">
                Pricing is available upon request. Contact us for stock availability and delivery options across Toronto and the GTA.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Related products */}
      {related.length > 0 && (
        <section className="border-t border-gray-200 py-12 print:hidden lg:py-16">
          <div className="mx-auto max-w-[1280px] px-6 lg:px-8">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-sans text-xs font-bold tracking-widest text-royal-blue uppercase">More like this</p>
                <h2 className="mt-1 font-serif text-2xl font-bold text-tundora">
                  Other {product.subcategory} Products
                </h2>
              </div>
              <Link
                to="/products"
                className="font-sans text-sm text-royal-blue underline underline-offset-2 hover:text-royal-blue-dark"
              >
                View all products
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((p) => (
                <RelatedCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Quote CTA banner */}
      <section className="bg-royal-blue py-14 lg:py-20">
        <div className="mx-auto flex max-w-[1280px] flex-col items-center gap-6 px-6 text-center lg:px-8">
          <p className="font-sans text-xs font-bold tracking-widest text-white/60 uppercase">Ready to order?</p>
          <h2 className="font-serif text-3xl font-bold text-white lg:text-4xl">
            Talk to us about this product
          </h2>
          <p className="max-w-xl font-sans text-base leading-relaxed text-white/75">
            Our team can confirm stock availability, pricing, and delivery options for your project across Toronto and the GTA.
          </p>
          <Link
            to="/contact"
            className="rounded-lg border border-white bg-white px-8 py-3.5 font-sans text-sm font-medium text-royal-blue transition-colors hover:bg-white/90"
          >
            Contact Us
          </Link>
        </div>
      </section>
      </div>
    </div>
  )
}
