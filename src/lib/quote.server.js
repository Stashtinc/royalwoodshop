import { eq, inArray, and } from 'drizzle-orm'
import { getDb } from './db.server.js'
import { products, productPartIds, productAttributes, attributeValues, attributes, quoteRequests, quoteItems, quoteFiles } from '../db/schema.js'
import { isMultiple, formatIncrement } from './purchase-increment.js'
import { contactTo } from './contact.server.js'
import { sendMail } from './mailer.server.js'

/**
 * The Get a Quote form: a serious project enquiry.
 *
 * A request is a contact (name, company, email, phone), a list of product
 * lines picked from the catalogue, optional project notes, and attached files
 * (PDF plans, door schedules and spreadsheets, photos).
 *
 * Everything is written to the database before the email is sent, as with the
 * contact form. Files live in the database rather than public/uploads, because
 * they are customer documents. Email goes to the same inbox as the contact
 * form (CONTACT_TO), with the files attached, so the team can work from it
 * without logging in anywhere.
 */

const LIMITS = { name: 160, company: 160, email: 254, phone: 40, notes: 2000, note: 300 }
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const MAX_ITEMS = 200
const MAX_FILES = 10
const MAX_FILE_BYTES = 10 * 1024 * 1024
/** Kept well under the email provider's attachment limit once base64 encoded. */
const MAX_TOTAL_BYTES = 15 * 1024 * 1024
const MAX_QTY = 9999

const ALLOWED_EXT = new Set(['pdf', 'xls', 'xlsx', 'csv', 'jpg', 'jpeg', 'png', 'webp'])

const extOf = (name) => name.split('.').pop().toLowerCase()

/** Returns { values, items, files, errors }. Items are only what the form sent;
 *  the server looks each product up before anything is saved. */
export function validateQuote(form) {
  const get = (k, max) => String(form.get(k) ?? '').trim().slice(0, max)
  const values = {
    name: get('name', LIMITS.name),
    company: get('company', LIMITS.company),
    email: get('email', LIMITS.email),
    phone: get('phone', LIMITS.phone),
    notes: get('notes', LIMITS.notes),
  }
  const errors = {}

  if (!values.name) errors.name = 'Please enter your name.'
  if (!EMAIL_RE.test(values.email)) errors.email = 'Please enter a valid email address.'
  if (values.phone.replace(/\D/g, '').length < 7) errors.phone = 'Please enter a phone number we can reach you on.'

  let items = []
  try {
    const raw = JSON.parse(String(form.get('items') ?? '[]'))
    if (!Array.isArray(raw) || raw.length > MAX_ITEMS) throw new Error('bad items')
    items = raw.map((r) => ({
      productId: Number.parseInt(r?.productId, 10),
      quantity: Number.parseInt(r?.quantity, 10),
      species: String(r?.species ?? '').trim().slice(0, 60) || null,
      note: String(r?.note ?? '').trim().slice(0, LIMITS.note),
    }))
  } catch {
    errors.items = 'Your product list could not be read. Please remove the products and add them again.'
  }
  if (items.some((i) => !Number.isInteger(i.productId) || !Number.isInteger(i.quantity) || i.quantity < 1 || i.quantity > MAX_QTY)) {
    errors.items = `Quantities must be whole numbers from 1 to ${MAX_QTY}.`
  }

  const files = form.getAll('files').filter((f) => typeof f !== 'string' && f.size > 0)
  if (files.length > MAX_FILES) errors.files = `Attach up to ${MAX_FILES} files.`
  for (const f of files) {
    if (!ALLOWED_EXT.has(extOf(f.name))) {
      errors.files = `${f.name}: we accept PDF, Excel, CSV, and image files (JPG, PNG, WebP).`
      break
    }
    if (f.size > MAX_FILE_BYTES) {
      errors.files = `${f.name} is ${(f.size / 1024 / 1024).toFixed(1)} MB. The limit per file is ${MAX_FILE_BYTES / 1024 / 1024} MB.`
      break
    }
  }
  if (!errors.files && files.reduce((n, f) => n + f.size, 0) > MAX_TOTAL_BYTES) {
    errors.files = `Attachments add up to more than ${MAX_TOTAL_BYTES / 1024 / 1024} MB. Please send the rest separately.`
  }

  if (!errors.items && !items.length && !files.length && values.notes.length < 5) {
    errors.items = 'Add at least one product, attach a file, or tell us about your project.'
  }

  return { values, items, files, errors }
}

/** Honeypot: a field real visitors never see. Bots fill every input. */
export const isBot = (form) => String(form.get('website_url') ?? '').trim() !== ''

/** The woods each product is sold in, with the purchase increment and Part ID its
 *  rows carry for that wood (null = any quantity):
 *  Map(productId → [{ name, increment, partId }]).
 *  A wood is a species ticked on the product, or one of its Part IDs' species. */
export async function productWoods(productIds) {
  const out = new Map()
  if (!productIds.length) return out
  const db = await getDb()
  const ticks = await db.select({ productId: productAttributes.productId, species: attributeValues.value })
    .from(productAttributes)
    .innerJoin(attributeValues, eq(attributeValues.id, productAttributes.attributeValueId))
    .innerJoin(attributes, and(eq(attributes.id, attributeValues.attributeId), eq(attributes.key, 'species')))
    .where(inArray(productAttributes.productId, productIds))
  const parts = await db.select({
    productId: productPartIds.productId, species: productPartIds.species, increment: productPartIds.purchaseIncrement,
    partId: productPartIds.partId,
  }).from(productPartIds).where(inArray(productPartIds.productId, productIds))

  const woods = new Map()
  const add = (productId, name, increment, partId) => {
    if (!woods.has(productId)) woods.set(productId, new Map())
    const m = woods.get(productId)
    const prev = m.get(name) ?? { increment: null, partId: null }
    m.set(name, {
      increment: prev.increment ?? (increment == null ? null : Number(increment)),
      partId: prev.partId ?? partId ?? null,
    })
  }
  for (const t of ticks) add(t.productId, t.species, null, null)
  for (const p of parts) add(p.productId, p.species, p.increment, p.partId)
  for (const [id, m] of woods) {
    out.set(id, [...m].map(([name, w]) => ({ name, increment: w.increment, partId: w.partId }))
      .sort((a, b) => a.name.localeCompare(b.name)))
  }
  return out
}

/** Looks each requested product up, so the saved line carries the code and
 *  name as they were at the time, and only published products can be quoted. */
export async function resolveItems(items) {
  if (!items.length) return { lines: [], errors: null }
  const db = await getDb()
  const ids = [...new Set(items.map((i) => i.productId))]
  const rows = await db.select({
    id: products.id, name: products.name, productCode: products.productCode, uom: products.uom,
  }).from(products).where(and(inArray(products.id, ids), eq(products.status, 'published')))
  const byId = new Map(rows.map((r) => [r.id, r]))
  if (byId.size !== ids.length) {
    return { lines: null, errors: { items: 'One of the products is no longer available. Please remove it and try again.' } }
  }
  const woods = await productWoods(ids)
  const resolved = []
  for (const [position, i] of items.entries()) {
    const row = byId.get(i.productId)
    const choices = woods.get(i.productId) ?? []
    // A product sold in one wood uses it; a product sold in several needs the customer to choose.
    let wood = null
    if (i.species) {
      wood = choices.find((w) => w.name === i.species) ?? null
      if (!wood) return { lines: null, errors: { items: `${row.name} is not sold in ${i.species}. Please choose a wood from the list.` } }
    } else if (choices.length === 1) {
      wood = choices[0]
    } else if (choices.length > 1) {
      return { lines: null, errors: { items: `Please choose a wood for ${row.name}.` } }
    }
    // A linear-foot product is bought in whole multiples of its wood's purchase increment.
    const increment = wood?.increment ?? null
    if (!isMultiple(i.quantity, increment)) {
      const step = formatIncrement(increment)
      return {
        lines: null,
        errors: { items: `${row.name}${wood ? ` in ${wood.name}` : ''} is bought in multiples of ${step}. Please set its quantity to ${step}, ${Number(step) * 2} or another multiple of ${step}.` },
      }
    }
    resolved.push({
      productId: i.productId,
      // The Part ID of the wood's row is the code the team orders by.
      productCode: wood?.partId ?? row.productCode,
      productName: row.name,
      uom: row.uom,
      species: wood?.name ?? null,
      quantity: i.quantity,
      note: i.note || null,
      position,
    })
  }
  return { lines: resolved, errors: null }
}

export async function saveAndNotify(values, lines, files, { ip } = {}) {
  let id = null
  try {
    const db = await getDb()
    id = await db.transaction(async (tx) => {
      const [row] = await tx.insert(quoteRequests)
        .values({ ...values, company: values.company || null, notes: values.notes || null, ip: ip?.slice(0, 64) || null })
        .returning({ id: quoteRequests.id })
      if (lines.length) await tx.insert(quoteItems).values(lines.map((l) => ({ ...l, requestId: row.id })))
      if (files.length) {
        await tx.insert(quoteFiles).values(files.map((f) => ({
          requestId: row.id, filename: f.filename, contentType: f.contentType, sizeBytes: f.data.length, data: f.data,
        })))
      }
      return row.id
    })
  } catch (e) {
    // Still try to email. Losing the copy is bad; losing the enquiry is worse.
    console.error('[quote] could not save request:', e.message)
  }

  const sent = await sendEmail(values, lines, files)
  if (id) {
    try {
      const db = await getDb()
      await db.update(quoteRequests)
        .set(sent.ok ? { emailedAt: new Date() } : { emailError: sent.error })
        .where(eq(quoteRequests.id, id))
    } catch { /* the request itself is saved; the status is secondary */ }
  }

  return { ok: Boolean(id) || sent.ok }
}

function sendEmail(values, lines, files) {
  const itemLines = lines.length
    ? lines.map((l) => `- ${l.quantity} × ${l.productName}${l.productCode ? ` (${l.productCode})` : ''}${l.species ? ` in ${l.species}` : ''}${l.uom ? ` [${l.uom}]` : ''}${l.note ? ` — ${l.note}` : ''}`)
    : ['(none selected)']

  return sendMail({
    to: contactTo(),
    replyTo: `"${values.name.replace(/"/g, '')}" <${values.email}>`,
    subject: `Quote request from ${values.name}${values.company ? ` (${values.company})` : ''}`,
    text: [
      `Name: ${values.name}`,
      `Company: ${values.company || '—'}`,
      `Email: ${values.email}`,
      `Phone: ${values.phone}`,
      '',
      'Products:',
      ...itemLines,
      '',
      'Project notes:',
      values.notes || '—',
      '',
      `Attachments: ${files.length ? files.map((f) => f.filename).join(', ') : 'none'}`,
      '',
      '— Sent from the Get a Quote form on royalwoodshop.com',
    ].join('\n'),
    html: quoteHtml(values, lines, files),
    attachments: files.map((f) => ({ filename: f.filename, content: f.data, contentType: f.contentType })),
  }, 'quote')
}

/** Reads uploaded files into memory for storage and the email. */
export async function readFiles(files) {
  return Promise.all(files.map(async (f) => ({
    filename: f.name.slice(0, 255),
    contentType: f.type || 'application/octet-stream',
    data: Buffer.from(await f.arrayBuffer()),
  })))
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

const BLUE = '#0065ab'
const INK = '#24140d'
const MUTED = '#6b6b6b'

/** Label/value row for the customer block. */
const row = (label, value) => `<tr>
  <td style="padding:6px 16px 6px 0;color:${MUTED};font-size:14px;width:110px;vertical-align:top;">${label}</td>
  <td style="padding:6px 0;color:${INK};font-size:15px;font-weight:bold;">${value}</td>
</tr>`

const th = (label) => `<th align="left" style="padding:6px 8px;color:${MUTED};font-size:12px;text-transform:uppercase;letter-spacing:1px;border-bottom:2px solid #e5e5e5;">${label}</th>`

/** The team's copy of a quote request, as a formatted email. */
export function quoteHtml(values, lines, files) {
  const itemRows = lines.length
    ? lines.map((l) => `<tr>
      <td style="padding:10px 8px;border-bottom:1px solid #e5e5e5;font-size:15px;font-weight:bold;color:${INK};vertical-align:top;">${esc(l.quantity)}</td>
      <td style="padding:10px 8px;border-bottom:1px solid #e5e5e5;font-size:15px;color:${INK};vertical-align:top;">
        <strong>${esc(l.productName)}</strong>${l.species ? `<br><span style="color:${MUTED};font-size:13px;">${esc(l.species)}</span>` : ''}${l.note ? `<br><span style="color:${MUTED};font-size:13px;font-style:italic;">${esc(l.note)}</span>` : ''}
      </td>
      <td style="padding:10px 8px;border-bottom:1px solid #e5e5e5;font-size:13px;color:${MUTED};vertical-align:top;font-family:Menlo,Consolas,monospace;">${esc(l.productCode || '')}</td>
      <td style="padding:10px 8px;border-bottom:1px solid #e5e5e5;font-size:13px;color:${MUTED};vertical-align:top;">${esc(l.uom || '')}</td>
    </tr>`).join('')
    : `<tr><td colspan="4" style="padding:10px 8px;color:${MUTED};font-size:14px;font-style:italic;">No products selected</td></tr>`

  const section = (title, body) => `<tr><td style="padding:24px 32px 8px;">
    <h2 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-size:18px;color:${BLUE};border-bottom:2px solid ${BLUE};padding-bottom:6px;">${title}</h2>
    ${body}
  </td></tr>`

  const fileList = files.length
    ? `<ul style="margin:0;padding-left:18px;color:${INK};font-size:15px;">${files.map((f) => `<li>${esc(f.filename)}</li>`).join('')}</ul>`
    : `<p style="margin:0;color:${MUTED};font-size:14px;">No files attached</p>`

  const phoneDigits = values.phone.replace(/[^\d+]/g, '')

  return `<!doctype html>
<html><body style="margin:0;padding:0;background:#f4f4f4;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f4;padding:24px 0;">
<tr><td align="center">
<table role="presentation" width="640" cellpadding="0" cellspacing="0" style="max-width:640px;width:100%;background:#ffffff;border-radius:8px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;">
  <tr><td style="background:${BLUE};padding:24px 32px;">
    <p style="margin:0;color:#dbeafe;font-size:12px;letter-spacing:2px;text-transform:uppercase;">The Royal Wood Shop</p>
    <h1 style="margin:6px 0 0;color:#ffffff;font-family:Georgia,'Times New Roman',serif;font-size:26px;font-weight:bold;">New quote request</h1>
    <p style="margin:6px 0 0;color:#ffffff;font-size:15px;">from <strong>${esc(values.name)}</strong>${values.company ? ` · ${esc(values.company)}` : ''}</p>
  </td></tr>

  ${section('Contact', `<table role="presentation" cellpadding="0" cellspacing="0">
    ${row('Name', esc(values.name))}
    ${values.company ? row('Company', esc(values.company)) : ''}
    ${row('Email', `<a href="mailto:${esc(values.email)}" style="color:${BLUE};text-decoration:none;">${esc(values.email)}</a>`)}
    ${row('Phone', `<a href="tel:${esc(phoneDigits)}" style="color:${BLUE};text-decoration:none;">${esc(values.phone)}</a>`)}
  </table>`)}

  ${section(`Products <span style="color:${MUTED};font-size:14px;font-weight:normal;">(${lines.length})</span>`, `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    <tr>${th('Qty')}${th('Product')}${th('Code')}${th('Unit')}</tr>
    ${itemRows}
  </table>`)}

  ${section('Project notes', `<p style="margin:0;color:${INK};font-size:15px;line-height:1.5;white-space:pre-wrap;">${values.notes ? esc(values.notes) : `<span style="color:${MUTED};">None</span>`}</p>`)}

  ${section('Attachments', fileList)}

  <tr><td style="padding:24px 32px 32px;" align="center">
    <a href="mailto:${esc(values.email)}?subject=${encodeURIComponent('Your quote request from The Royal Wood Shop')}" style="display:inline-block;background:${BLUE};color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:12px 24px;border-radius:6px;">Reply to ${esc(values.name)}</a>
  </td></tr>

  <tr><td style="background:#fafafa;padding:16px 32px;border-top:1px solid #e5e5e5;">
    <p style="margin:0;color:${MUTED};font-size:12px;">Sent from the Get a Quote form on royalwoodshop.com</p>
  </td></tr>
</table>
</td></tr>
</table>
</body></html>`
}
