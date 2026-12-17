import { index, route } from '@react-router/dev/routes'

export default [
  index('routes/home.jsx'),
  route('api/search', 'routes/api.search.js'),

  // Catalogue. Sub-category is deliberately not in the path — it is the
  // volatile part of the taxonomy and belongs in a facet. See spec §2.2.
  route('products', 'routes/catalogue.jsx'),
  route('products/:category', 'routes/category.jsx'),
  route('products/:category/:slug', 'routes/product.jsx'),
  route('products/:category/:slug/spec-sheet.pdf', 'routes/spec-sheet.js'),

  route('contact', 'routes/contact.jsx'),
  route('get-a-quote', 'routes/get-a-quote.jsx'),
  route('the-royal-edge', 'routes/royal-edge.jsx'),
  route('core-values', 'routes/core-values.jsx'),
  route('environmental-commitment', 'routes/environmental.jsx'),
  route('panelling-surfaces', 'routes/panelling-surfaces.jsx'),
  route('custom-millwork', 'routes/custom-millwork.jsx'),
  route('wood-siding', 'routes/wood-siding.jsx'),
  route('pre-hanging-service', 'routes/pre-hanging-service.jsx'),
  // Service pages keep the addresses WordPress used, so the pages that already
  // rank keep ranking. These must be declared before the ':slug' article
  // catch-all at the bottom, or an article route would swallow them.
  route('consultation', 'routes/service-consultation.jsx'),
  route('material-estimate-and-quotation', 'routes/service-material-estimate-and-quotation.jsx'),
  route('services/delivery', 'routes/service-delivery.jsx'),
  route('saw-blade-sharpening', 'routes/service-saw-blade-sharpening.jsx'),
  route('workorder', 'routes/quotation.jsx'),

  // Admin. Never prerendered — it runs on the server that holds the database.
  route('admin/login', 'routes/admin/login.jsx'),
  route('admin/preview', 'routes/admin/preview.jsx'),
  route('admin/editor-images', 'routes/admin/editor-images.js'),
  route('admin/editor-ai', 'routes/admin/editor-ai.js'),
  route('admin/logout', 'routes/admin/logout.js'),
  route('admin', 'routes/admin/layout.jsx', [
    index('routes/admin/dashboard.jsx'),
    route('products', 'routes/admin/products.jsx'),
    route('products/new', 'routes/admin/product-new.jsx'),
    route('products/:id', 'routes/admin/product-edit.jsx'),
    route('catalogue', 'routes/admin/catalogue.jsx'),
    route('catalogue/:id', 'routes/admin/catalogue-builder.jsx'),
    route('catalogue/:id/pdf', 'routes/admin/catalogue-pdf.js'),
    route('catalogue-products', 'routes/admin/catalogue-products.js'),
    route('catalogue-items', 'routes/admin/catalogue-items.js'),
    route('logs', 'routes/admin/logs.jsx'),
    route('settings', 'routes/admin/settings.jsx'),
    route('posts', 'routes/admin/posts.jsx'),
    route('inbox', 'routes/admin/inbox.jsx'),
    route('inbox/file/:id', 'routes/admin/inbox-file.js'),
    route('inbox/:kind/:id', 'routes/admin/inbox-item.jsx'),
    route('post-categories', 'routes/admin/post-category.js'),
    route('posts/:id', 'routes/admin/post-edit.jsx'),
    route('categories', 'routes/admin/categories.jsx'),
    route('attributes', 'routes/admin/attributes.jsx'),
    route('attributes/:id', 'routes/admin/attribute-edit.jsx'),
    route('category-products', 'routes/admin/category-products.js'),
    route('attribute-value-products', 'routes/admin/attribute-value-products.js'),
    route('product-code', 'routes/admin/product-code.js'),
    route('import', 'routes/admin/import.jsx'),
    route('media', 'routes/admin/media.jsx'),
    route('export-master', 'routes/admin/export-master.js'),
    route('export-products-json', 'routes/admin/export-products-json.js'),
    route('export-images', 'routes/admin/export-images.js'),
  ]),

  route('blog', 'routes/journal.jsx'),
  route('resources', 'routes/resources.jsx'),
  route('resources/downloads', 'routes/downloads.jsx'),
  route('glossary', 'routes/glossary.jsx'),
  route('faq', 'routes/faq.jsx'),
  route('installation-tips', 'routes/installation-tips.jsx'),
  route('design-system', 'routes/design-system.jsx'),
  route('design-kit', 'routes/design-kit.jsx'),
  route('terms-and-conditions', 'routes/terms-and-conditions.jsx'),
  route('privacy-policy', 'routes/privacy-policy.jsx'),

  route('404', 'routes/not-found.jsx'),

  route('sitemap.xml', 'routes/sitemap.js'),
  route('robots.txt', 'routes/robots.js'),

  // Articles keep the addresses WordPress used — royalwoodshop.com/what-is-
  // wainscoting — because they are the best-ranking pages on the site.
  // Declared last so every real route is matched first.
  route(':slug', 'routes/article.jsx'),
]
