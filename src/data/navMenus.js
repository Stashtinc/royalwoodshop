// Mirrors the nav structure on royalwoodshop.com.
//
// An item written as a bare string has no destination yet and renders as "#".
// An item with a path is live. Anything built on this site must be given its
// path here, or the nav quietly keeps pointing at nothing — which is what
// happened to the blog: 37 articles published and no way to reach them.
//
// Product entries that correspond to a catalogue category link to
// /products?category=<slug>, which opens the catalogue with that category
// ticked in the sidebar. Slugs come from CATEGORY_SLUGS in data/catalogue.js
// and must match it — there are only four:
//   trim-mouldings · interior-doors · door-hardware · stair-railing
//
// The rest are still "#": they were separate pages or PDFs on WordPress
// (price lists, brochures, panelling, siding, columns, S4S) and have no
// catalogue category behind them. Guessing a category for those would send
// people to the wrong products, which is worse than a dead link.

import navCats from './navCategories.json'

export const productsMenu = {
  categories: navCats.map((c) => ({ label: c.name, path: `/products/${c.slug}` })),
}

// Single source of truth for the top nav. Items with `menu` open a dropdown
// and must NOT have a `to` — the label is non-navigable by design.
export const navLinks = [
  { label: 'Products',    to: { pathname: '/', state: { scrollTo: 'products' } }, menu: 'products' },
  { label: 'Services',   menu: 'services' },
  { label: 'About Royal', menu: 'about' },
  { label: 'Contact Us', to: '/contact' },
  { label: 'Resources',  menu: 'resources' },
]

export const servicesMenu = [
  { label: 'Custom Millwork', path: '/custom-millwork' },
  { label: 'Consultation', path: '/consultation' },
  { label: 'Estimate & Quotation', path: '/material-estimate-and-quotation' },
  { label: 'Delivery Service', path: '/services/delivery' },
  { label: 'Saw Blade Sharpening', path: '/saw-blade-sharpening' },
  { label: 'Pre-Hanging Service', path: '/pre-hanging-service' },
]

export const aboutMenu = [
  { label: 'What Makes Us Different', path: '/the-royal-edge' },
  { label: 'Core Values', path: '/core-values' },
  { label: 'Environmental Commitment', path: '/environmental-commitment' },
]

export const resourcesMenu = [
  { label: 'Blog', path: '/blog' },
  { label: 'Downloads', path: '/resources/downloads' },
  { label: 'Glossary of Terms', path: '/glossary' },
  { label: 'FAQ', path: '/faq' },
  { label: 'Installation Tips', path: '/installation-tips' },
]
