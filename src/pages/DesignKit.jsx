import { Link } from 'react-router'
import logoBlue from '../assets/images/logo-blue.svg'

// ─── Helpers ────────────────────────────────────────────────────────────────

const SECTIONS = [
  ['logo', 'Logo'],
  ['colours', 'Colours'],
  ['typography', 'Typography'],
  ['spacing', 'Spacing'],
  ['shape', 'Radius & shadow'],
  ['buttons', 'Buttons'],
  ['links', 'Links'],
  ['forms', 'Forms'],
  ['selection', 'Checkboxes & toggles'],
  ['badges', 'Badges & tags'],
  ['cards', 'Cards'],
  ['navigation', 'Navigation'],
  ['search', 'Search & filters'],
  ['pagination', 'Pagination'],
  ['alerts', 'Alerts'],
  ['tables', 'Tables'],
  ['accordion', 'Accordion'],
  ['breadcrumbs', 'Breadcrumbs'],
  ['imagery', 'Imagery & patterns'],
  ['layout', 'Layout'],
  ['motion', 'Motion'],
  ['accessibility', 'Accessibility'],
]

function Section({ id, title, intro, children }) {
  return (
    <section id={id} className="scroll-mt-8 border-t border-gray-100 py-14">
      <h2 className="font-serif text-2xl font-bold text-coffee-bean lg:text-[30px]">{title}</h2>
      {intro && <p className="mt-3 mb-8 max-w-[680px] font-sans text-sm leading-relaxed text-gray-500">{intro}</p>}
      {children}
    </section>
  )
}

function Sub({ children }) {
  return <h3 className="mt-10 mb-4 font-sans text-xs font-semibold tracking-wide text-gray-400 uppercase first:mt-0">{children}</h3>
}

function Code({ children }) {
  return (
    <code className="mt-4 block rounded-lg bg-gray-50 px-4 py-3 font-mono text-xs leading-relaxed text-gray-600 whitespace-pre overflow-x-auto">
      {children}
    </code>
  )
}

function Swatch({ name, token, hex, text = 'text-white', contrast }) {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-gray-100 shadow-sm">
      <div className={`flex h-24 flex-col justify-end gap-1 p-3 ${token}`}>
        <span className={`font-sans text-xs font-semibold ${text}`}>{hex}</span>
        {contrast && <span className={`font-sans text-[11px] ${text} opacity-90`}>{contrast}</span>}
      </div>
      <div className="bg-white px-3 py-2.5">
        <p className="font-sans text-sm font-semibold text-tundora">{name}</p>
        <p className="font-mono text-[11px] text-gray-400">{token.replace('bg-', '')}</p>
      </div>
    </div>
  )
}

// ─── Page ───────────────────────────────────────────────────────────────────

export default function DesignKit() {
  return (
    <>
      <div className="border-b border-gray-100 bg-[#fbfbfb] py-12 lg:py-16">
        <div className="mx-auto max-w-[1280px] px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="mb-4 font-sans text-sm text-gray-500">
            <span className="text-gray-700">Design Kit</span>
          </nav>
          <h1 className="font-serif text-3xl font-bold text-royal-blue lg:text-[44px]">Royal Wood Shop Design Kit</h1>
          <p className="mt-3 max-w-[680px] font-sans text-lg leading-relaxed text-gray-600">
            The colours, type, components and patterns used across royalwoodshop.com. Use these
            values and classes so new pages match the rest of the site.
          </p>
          <div className="mt-6 flex flex-wrap gap-3 font-sans text-sm">
            <span className="rounded-full border border-royal-blue/20 px-3 py-1 text-royal-blue">Tailwind CSS v4</span>
            <span className="rounded-full border border-royal-blue/20 px-3 py-1 text-royal-blue">Libre Baskerville · Poppins · Lato</span>
            <span className="rounded-full border border-royal-blue/20 px-3 py-1 text-royal-blue">Tokens in src/index.css</span>
          </div>
        </div>
      </div>

      <div className="mx-auto flex max-w-[1280px] gap-12 px-6 py-12 lg:px-8 xl:gap-20">
        <aside className="hidden shrink-0 lg:block" style={{ width: 200 }}>
          <nav className="sticky top-8 flex max-h-[calc(100vh-4rem)] flex-col gap-0.5 overflow-y-auto" aria-label="Design kit sections">
            {SECTIONS.map(([id, label]) => (
              <a
                key={id}
                href={`#${id}`}
                className="rounded-md px-3 py-1.5 font-sans text-sm text-gray-500 transition-colors hover:bg-parchment hover:text-royal-blue"
              >
                {label}
              </a>
            ))}
          </nav>
        </aside>

        <div className="min-w-0 flex-1">

          {/* ── Logo ── */}
          <Section id="logo" title="Logo" intro="The logo is supplied as an SVG in royal blue. Use it as is: do not recolour it, stretch it, or add effects.">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="flex h-44 items-center justify-center rounded-xl border border-gray-100 bg-white">
                <img src={logoBlue} alt="The Royal Wood Shop logo" className="h-auto w-[180px]" />
              </div>
              <div className="flex h-44 items-center justify-center rounded-xl bg-parchment">
                <img src={logoBlue} alt="The Royal Wood Shop logo on parchment" className="h-auto w-[180px]" />
              </div>
            </div>
            <Sub>Usage</Sub>
            <ul className="list-disc space-y-1.5 pl-5 font-sans text-sm text-gray-600">
              <li>Keep clear space around the logo equal to the height of the &ldquo;R&rdquo; in the wordmark.</li>
              <li>Header logo width: 100px on the site (<code className="font-mono text-xs">w-[100px]</code>).</li>
              <li>Use the blue version on white or parchment backgrounds.</li>
            </ul>
          </Section>

          {/* ── Colours ── */}
          <Section id="colours" title="Colours" intro="Brand colours are CSS variables in the @theme block of src/index.css, so they are available as Tailwind utilities such as bg-royal-blue and text-royal-blue.">
            <Sub>Brand</Sub>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
              <Swatch name="Royal Blue" token="bg-royal-blue" hex="#0065AB" contrast="6.09 : 1 on white" />
              <Swatch name="Royal Blue Dark" token="bg-royal-blue-dark" hex="#004F87" contrast="8.51 : 1 on white" />
              <Swatch name="Coffee Bean" token="bg-coffee-bean" hex="#24140D" contrast="17.8 : 1 on white" />
              <Swatch name="Tundora" token="bg-tundora" hex="#343333" contrast="12.6 : 1 on white" />
              <Swatch name="Cream" token="bg-cream" hex="#F0EDE5" text="text-tundora" contrast="Highlight panels" />
            </div>

            <Sub>Neutrals</Sub>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
              <Swatch name="Parchment" token="bg-parchment" hex="#F1EFEA" text="text-tundora" contrast="CTA and callouts" />
              <Swatch name="Page zebra" token="bg-[#fbfbfb]" hex="#FBFBFB" text="text-tundora" contrast="Page and row background" />
              <Swatch name="White" token="bg-white" hex="#FFFFFF" text="text-gray-500" contrast="Content sections" />
              <Swatch name="Gray 500" token="bg-gray-500" hex="#6B7280" contrast="4.83 : 1 on white" />
              <Swatch name="Gray 900" token="bg-gray-900" hex="#111827" contrast="Primary text" />
            </div>

            <Sub>Status</Sub>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Swatch name="Success" token="bg-green-100" hex="#DCFCE7" text="text-green-800" contrast="In Stock" />
              <Swatch name="Warning" token="bg-amber-100" hex="#FEF3C7" text="text-amber-800" contrast="Quick Ship" />
              <Swatch name="Error" token="bg-red-500" hex="#EF4444" contrast="On Sale / errors" />
              <Swatch name="Paid" token="bg-emerald-100" hex="#D1FAE5" text="text-emerald-800" contrast="Paid" />
            </div>

            <Sub>Approved text pairings</Sub>
            <div className="overflow-hidden rounded-xl border border-gray-100">
              <table className="w-full text-left font-sans text-sm">
                <thead className="bg-[#fbfbfb] text-xs tracking-wide text-gray-500 uppercase">
                  <tr><th className="px-4 py-3 font-semibold">Text</th><th className="px-4 py-3 font-semibold">Background</th><th className="px-4 py-3 font-semibold">Ratio</th><th className="px-4 py-3 font-semibold">Use</th></tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  <tr><td className="px-4 py-3"><span className="text-white bg-royal-blue rounded px-2 py-0.5">White</span></td><td className="px-4 py-3">Royal Blue</td><td className="px-4 py-3">6.09 : 1</td><td className="px-4 py-3">Buttons, hover overlays</td></tr>
                  <tr><td className="px-4 py-3"><span className="text-royal-blue">Royal Blue</span></td><td className="px-4 py-3">White</td><td className="px-4 py-3">6.09 : 1</td><td className="px-4 py-3">Headings, links</td></tr>
                  <tr><td className="px-4 py-3"><span className="text-coffee-bean">Coffee Bean</span></td><td className="px-4 py-3">Parchment</td><td className="px-4 py-3">15.5 : 1</td><td className="px-4 py-3">Card titles on light backgrounds</td></tr>
                  <tr><td className="px-4 py-3"><span className="text-gray-600">Gray 600</span></td><td className="px-4 py-3">White</td><td className="px-4 py-3">7.56 : 1</td><td className="px-4 py-3">Body copy</td></tr>
                  <tr><td className="px-4 py-3"><span className="text-gray-500">Gray 500</span></td><td className="px-4 py-3">White</td><td className="px-4 py-3">4.83 : 1</td><td className="px-4 py-3">Meta text (minimum for small text)</td></tr>
                </tbody>
              </table>
            </div>
            <Code>{`// Brand tokens (src/index.css)
--color-royal-blue:       #0065ab;
--color-royal-blue-dark:  #004f87;
--color-coffee-bean:      #24140d;
--color-tundora:          #343333;
--color-cream:            #f0ede5;
--color-parchment:        #f1efea;`}</Code>
          </Section>

          {/* ── Typography ── */}
          <Section id="typography" title="Typography" intro="Three families. Headings use the serif (Libre Baskerville). Interface labels and body copy use Poppins (font-sans). Lato (font-body) is used for the main navigation.">
            <Sub>Type scale</Sub>
            <div className="divide-y divide-gray-100 rounded-xl border border-gray-100 bg-white px-6">
              {[
                ['Display / hero', 'font-serif text-4xl font-bold leading-tight text-coffee-bean lg:text-[44px]', 'Built for Professionals.', 'Serif bold · 36–44px'],
                ['Page H1', 'font-serif text-3xl font-bold leading-tight text-royal-blue lg:text-[44px]', 'Products Catalogue', 'Serif bold · 30–44px'],
                ['Section H2', 'font-serif text-2xl font-bold text-coffee-bean lg:text-[30px]', 'Explore our Products Range', 'Serif bold · 24–30px'],
                ['Card title H3', 'font-serif text-xl font-bold text-coffee-bean lg:text-[24px]', 'Royal Woodworking Product Catalogue', 'Serif bold · 20–24px'],
                ['Panel name', 'font-serif text-lg font-bold text-[#24140d]', 'V-Groove', 'Serif bold · 18px'],
                ['Intro lead', 'font-sans text-lg leading-relaxed text-gray-600', 'Product catalogues and brochures, free to download.', 'Poppins · 18px'],
                ['Body', 'font-sans text-base leading-relaxed text-gray-600', 'Royal Woodworking has been a manufacturer and distributor of solid wood products since 1976.', 'Poppins · 16px'],
                ['UI label', 'font-sans text-sm font-medium text-tundora', 'First Name', 'Poppins medium · 14px'],
                ['Small / meta', 'font-sans text-xs text-gray-500', 'Part No. CRO-400 · 8 ft', 'Poppins · 12px'],
                ['Caps eyebrow', 'font-sans text-xs font-bold tracking-wide text-royal-blue uppercase', 'Wall & Ceiling', 'Poppins bold caps · 12px'],
                ['Nav item', 'font-body text-xs font-bold tracking-wide text-gray-500 uppercase', 'Interior Doors', 'Lato bold caps · 12px'],
              ].map(([label, cls, sample, spec]) => (
                <div key={label} className="grid gap-2 py-5 md:grid-cols-[180px_1fr] md:items-baseline">
                  <div>
                    <p className="font-sans text-sm font-semibold text-tundora">{label}</p>
                    <p className="font-sans text-xs text-gray-400">{spec}</p>
                  </div>
                  <p className={cls}>{sample}</p>
                </div>
              ))}
            </div>
            <Code>{`// Heading
className="font-serif text-2xl font-bold text-coffee-bean lg:text-[30px]"
// Body
className="font-sans text-base leading-relaxed text-gray-600"`}</Code>
          </Section>

          {/* ── Spacing ── */}
          <Section id="spacing" title="Spacing" intro="Spacing follows Tailwind's 4px scale. Use these steps for gaps, padding and margins.">
            <div className="flex flex-col gap-3 rounded-xl border border-gray-100 bg-white p-6">
              {[
                ['1', '4px', 'Icon to text gap'],
                ['2', '8px', 'Tight stacks, chip gaps'],
                ['3', '12px', 'Label to input'],
                ['4', '16px', 'Card inner gap (small)'],
                ['6', '24px', 'Card padding, grid gap'],
                ['8', '32px', 'Between related blocks'],
                ['12', '48px', 'Section padding (mobile)'],
                ['16', '64px', 'Section padding (desktop)'],
              ].map(([step, px, use]) => (
                <div key={step} className="flex items-center gap-4">
                  <code className="w-16 font-mono text-xs text-gray-500">p-{step}</code>
                  <div className="h-3 rounded bg-royal-blue/70" style={{ width: px }} />
                  <span className="font-sans text-xs text-gray-500">{px} · {use}</span>
                </div>
              ))}
            </div>
            <Code>{`// Section padding
className="py-16 lg:py-20"     // content section
className="py-14 lg:py-16"     // CTA / callout
className="py-12 lg:py-16"     // page header strip`}</Code>
          </Section>

          {/* ── Radius & shadow ── */}
          <Section id="shape" title="Radius & shadow" intro="Corners get rounder as the element gets larger. Shadows are used sparingly: on hover and for floating panels.">
            <Sub>Radius</Sub>
            <div className="flex flex-wrap gap-6">
              {[
                ['rounded-lg', '8px', 'Buttons, inputs'],
                ['rounded-xl', '12px', 'Swatches, popovers'],
                ['rounded-2xl', '16px', 'Form cards, panels'],
                ['rounded-[36px]', '36px', 'Product cards (desktop)'],
                ['rounded-full', 'pill', 'Badges, chips'],
              ].map(([cls, px, use]) => (
                <div key={cls} className="flex flex-col items-center gap-2">
                  <div className={`h-16 w-16 bg-royal-blue/15 ring-1 ring-royal-blue/30 ${cls}`} />
                  <p className="font-mono text-xs text-gray-500">{cls}</p>
                  <p className="font-sans text-[11px] text-gray-400">{px} · {use}</p>
                </div>
              ))}
            </div>
            <Sub>Shadow</Sub>
            <div className="flex flex-wrap gap-8 rounded-xl bg-[#fbfbfb] p-8">
              {[
                ['shadow-sm', 'Form cards, swatches'],
                ['shadow-lg', 'Card hover'],
                ['shadow-xl', 'Product card hover'],
              ].map(([cls, use]) => (
                <div key={cls} className="flex flex-col gap-3">
                  <div className={`h-20 w-40 rounded-2xl bg-white ${cls}`} />
                  <p className="font-mono text-xs text-gray-500">{cls}</p>
                  <p className="font-sans text-[11px] text-gray-400">{use}</p>
                </div>
              ))}
            </div>
          </Section>

          {/* ── Buttons ── */}
          <Section id="buttons" title="Buttons" intro="Use one primary button per view. Secondary and ghost buttons are for supporting actions.">
            <Sub>Variants</Sub>
            <div className="flex flex-wrap items-center gap-4">
              <button type="button" className="rounded-lg border border-royal-blue bg-royal-blue px-6 py-3 font-sans text-base font-medium text-white transition-colors hover:border-royal-blue-dark hover:bg-royal-blue-dark focus-visible:ring-2 focus-visible:ring-royal-blue focus-visible:ring-offset-2 focus-visible:outline-none">Primary</button>
              <button type="button" className="rounded-lg border border-royal-blue px-6 py-3 font-sans text-base font-medium text-royal-blue transition-colors hover:bg-royal-blue hover:text-white focus-visible:ring-2 focus-visible:ring-royal-blue focus-visible:ring-offset-2 focus-visible:outline-none">Secondary</button>
              <Link to="/get-a-quote" className="rounded-lg border border-royal-blue bg-white px-6 py-3 font-sans text-base text-royal-blue transition-colors hover:bg-royal-blue hover:text-white">Get a Quote</Link>
              <button type="button" className="group inline-flex items-center gap-2 rounded-lg border border-white bg-royal-blue px-4 py-4 font-sans text-base text-white transition-colors hover:bg-white hover:text-royal-blue">
                Learn more
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="transition-transform duration-300 group-hover:translate-x-1">
                  <path d="M1 8h14M9 2l6 6-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>

            <Sub>Sizes</Sub>
            <div className="flex flex-wrap items-center gap-4">
              <button type="button" className="rounded-lg border border-royal-blue bg-royal-blue px-6 py-4 font-sans text-base text-white hover:bg-royal-blue-dark">Large</button>
              <button type="button" className="rounded-lg border border-royal-blue bg-royal-blue px-6 py-3 font-sans text-base text-white hover:bg-royal-blue-dark">Default</button>
              <button type="button" className="rounded-md border border-royal-blue px-3 py-1.5 font-sans text-xs text-royal-blue hover:bg-royal-blue hover:text-white">Small</button>
            </div>

            <Sub>States</Sub>
            <div className="flex flex-wrap items-center gap-4">
              <button type="button" className="rounded-lg border border-royal-blue bg-royal-blue px-6 py-3 font-sans text-base text-white hover:bg-royal-blue-dark active:scale-[0.98]">Hover / press</button>
              <button type="button" disabled className="cursor-not-allowed rounded-lg border border-gray-300 bg-gray-100 px-6 py-3 font-sans text-base text-gray-400">Disabled</button>
              <button type="button" className="rounded-lg border border-royal-blue bg-royal-blue px-6 py-3 font-sans text-base text-white ring-2 ring-royal-blue ring-offset-2">Focus (keyboard)</button>
            </div>

            <Sub>With icon</Sub>
            <div className="flex flex-wrap items-center gap-4">
              <a href="#buttons" className="inline-flex items-center gap-2 rounded-lg border border-royal-blue bg-royal-blue px-6 py-3 font-sans text-base font-medium text-white transition-colors hover:bg-royal-blue-dark">
                Download
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 4v12" /><path d="m6.8 11.2 5.2 5.2 5.2-5.2" /><path d="M4.5 20h15" />
                </svg>
              </a>
              <button type="button" className="group inline-flex items-center gap-2 rounded-lg border border-tundora bg-white px-4 py-2.5 font-sans text-sm text-gray-900 transition-colors hover:border-royal-blue hover:bg-royal-blue hover:text-white">
                Print spec sheet
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 9V3h12v6" /><rect x="3" y="9" width="18" height="10" rx="1" /><path d="M6 14h12M6 18h8" />
                </svg>
              </button>
            </div>
            <Code>{`// Primary
className="rounded-lg border border-royal-blue bg-royal-blue px-6 py-3 font-sans text-base font-medium text-white transition-colors hover:border-royal-blue-dark hover:bg-royal-blue-dark focus-visible:ring-2 focus-visible:ring-royal-blue focus-visible:ring-offset-2"
// Secondary
className="rounded-lg border border-royal-blue px-6 py-3 font-sans text-base font-medium text-royal-blue transition-colors hover:bg-royal-blue hover:text-white"`}</Code>
          </Section>

          {/* ── Links ── */}
          <Section id="links" title="Links" intro="Links in body copy are underlined and royal blue. Standalone links use an arrow.">
            <div className="flex flex-col gap-5 rounded-xl border border-gray-100 bg-white p-6 font-sans text-base text-gray-600">
              <p>Read the <a href="#links" className="font-medium text-royal-blue underline underline-offset-2 hover:text-royal-blue-dark">installation tips</a> before you start.</p>
              <a href="#links" className="inline-flex items-center gap-2 text-sm font-medium text-royal-blue transition-colors hover:text-royal-blue-dark">View Profiles <span aria-hidden>→</span></a>
              <a href="#links" className="text-sm text-gray-500 transition-colors hover:text-royal-blue">Small footer or meta link</a>
            </div>
          </Section>

          {/* ── Forms ── */}
          <Section id="forms" title="Forms" intro="All inputs share one border and focus style. Labels sit above the field. Show errors under the field, not in a popup.">
            <div className="grid gap-8 lg:grid-cols-2">
              <div className="rounded-2xl border border-royal-blue/20 bg-white p-8 shadow-sm">
                <div className="flex flex-col gap-5">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="dk-name" className="font-sans text-sm font-medium text-tundora">Name</label>
                    <input id="dk-name" type="text" placeholder="e.g. Sarah Chen" className="rounded-lg border border-gray-300 px-4 py-3 font-sans text-sm focus:border-royal-blue focus:outline-none" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="dk-email" className="font-sans text-sm font-medium text-tundora">Email</label>
                    <input id="dk-email" type="email" defaultValue="sarah@example" aria-invalid="true" aria-describedby="dk-email-err" className="rounded-lg border border-red-500 px-4 py-3 font-sans text-sm focus:outline-none" />
                    <p id="dk-email-err" className="font-sans text-xs text-red-600">Enter a full email address, such as name@example.com.</p>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="dk-select" className="font-sans text-sm font-medium text-tundora">Product type</label>
                    <select id="dk-select" className="rounded-lg border border-gray-300 bg-white px-4 py-3 font-sans text-sm focus:border-royal-blue focus:outline-none">
                      <option>Trim &amp; Moulding</option>
                      <option>Interior Door</option>
                      <option>Custom Millwork</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="dk-msg" className="font-sans text-sm font-medium text-tundora">Message</label>
                    <textarea id="dk-msg" rows={3} placeholder="Your message…" className="rounded-lg border border-gray-300 px-4 py-3 font-sans text-sm focus:border-royal-blue focus:outline-none" />
                  </div>
                  <button type="button" className="w-fit rounded-lg border border-royal-blue bg-royal-blue px-6 py-3 font-sans text-base text-white transition-colors hover:bg-royal-blue-dark">Send message</button>
                </div>
              </div>
              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="dk-dis" className="font-sans text-sm font-medium text-tundora">Disabled field</label>
                  <input id="dk-dis" type="text" disabled defaultValue="Not editable" className="rounded-lg border border-gray-200 bg-gray-100 px-4 py-3 font-sans text-sm text-gray-400" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="dk-help" className="font-sans text-sm font-medium text-tundora">Field with help text</label>
                  <input id="dk-help" type="text" placeholder="Width in inches" className="rounded-lg border border-gray-300 px-4 py-3 font-sans text-sm focus:border-royal-blue focus:outline-none" />
                  <p className="font-sans text-xs text-gray-500">Measure the opening, not the door.</p>
                </div>
              </div>
            </div>
            <Code>{`// Input
className="rounded-lg border border-gray-300 px-4 py-3 font-sans text-sm focus:border-royal-blue focus:outline-none"
// Error state
className="rounded-lg border border-red-500 px-4 py-3 font-sans text-sm focus:outline-none"`}</Code>
          </Section>

          {/* ── Selection controls ── */}
          <Section id="selection" title="Checkboxes & toggles" intro="Checkboxes filter the catalogue. Use royal blue for the checked state.">
            <div className="flex flex-col gap-4 font-sans text-sm text-tundora">
              <label className="flex items-center gap-3"><input type="checkbox" defaultChecked className="h-4 w-4 accent-royal-blue" /> Trim &amp; Moulding (189)</label>
              <label className="flex items-center gap-3"><input type="checkbox" className="h-4 w-4 accent-royal-blue" /> Interior Door</label>
              <label className="flex items-center gap-3">
                <span className="relative inline-flex h-6 w-11 rounded-full bg-royal-blue"><span className="absolute top-0.5 right-0.5 h-5 w-5 rounded-full bg-white" /></span>
                Email me new product news (on)
              </label>
              <label className="flex items-center gap-3">
                <span className="relative inline-flex h-6 w-11 rounded-full bg-gray-300"><span className="absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white" /></span>
                Email me new product news (off)
              </label>
            </div>
          </Section>

          {/* ── Badges ── */}
          <Section id="badges" title="Badges & tags" intro="Badges show availability, status or file type. Keep the same colour for the same meaning everywhere.">
            <Sub>Availability</Sub>
            <div className="flex flex-wrap gap-3">
              <span className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-0.5 font-sans text-xs font-medium text-green-800">In Stock</span>
              <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 font-sans text-xs font-medium text-amber-800">Quick Ship</span>
              <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 font-sans text-xs font-medium text-gray-600">Made-to-Order</span>
              <span className="inline-flex items-center rounded-full bg-red-500 px-2 py-0.5 font-sans text-xs font-medium text-white">On Sale</span>
            </div>
            <Sub>Status</Sub>
            <div className="flex flex-wrap gap-3">
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-sans text-xs font-semibold text-emerald-700">Paid</span>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 font-sans text-xs font-semibold text-amber-700">Due</span>
              <span className="rounded-full bg-red-100 px-2 py-0.5 font-sans text-xs font-semibold text-red-600">Overdue</span>
            </div>
            <Sub>File type</Sub>
            <div className="flex flex-wrap gap-3">
              <span className="rounded-full border border-royal-blue/20 px-2.5 py-0.5 font-sans text-xs font-bold tracking-wide text-royal-blue uppercase">PDF</span>
              <span className="rounded-full border border-royal-blue/20 px-2.5 py-0.5 font-sans text-xs font-bold tracking-wide text-royal-blue uppercase">XLSX</span>
            </div>
            <Code>{`// In Stock
className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-0.5 font-sans text-xs font-medium text-green-800"
// File type
className="rounded-full border border-royal-blue/20 px-2.5 py-0.5 font-sans text-xs font-bold tracking-wide text-royal-blue uppercase"`}</Code>
          </Section>

          {/* ── Cards ── */}
          <Section id="cards" title="Cards" intro="Cards hold one product, article or document. The blue base border is the signature of the site: keep it on product cards.">
            <Sub>Product card (category tile)</Sub>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <div className="group relative flex aspect-[2/3] items-end overflow-hidden rounded-2xl border-b-[8px] border-royal-blue p-4 transition-all duration-150 hover:shadow-xl active:scale-[0.96] sm:rounded-[36px] sm:border-b-[15px] sm:p-7" style={{ backgroundImage: 'linear-gradient(135deg,#e5e7eb 0%,#d1d5db 100%)' }}>
                <div className="absolute inset-0 flex flex-col justify-between bg-royal-blue px-4 pt-4 pb-3 opacity-0 transition-opacity duration-300 group-hover:opacity-100 sm:px-7 sm:pt-7 sm:pb-4">
                  <p className="font-sans text-xs leading-relaxed text-white/80">Crown mouldings, baseboards, casings, and more.</p>
                  <p className="font-sans text-xs font-semibold text-white/60 uppercase">View all →</p>
                </div>
                <p className="relative font-serif text-xl font-bold leading-tight text-white drop-shadow sm:text-2xl">Trim &amp; Moulding</p>
              </div>
            </div>

            <Sub>Panel card (text and button)</Sub>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="flex flex-col overflow-hidden rounded-2xl border border-gray-100 bg-[#fbfbfb] transition-shadow duration-300 hover:shadow-lg">
                <div className="h-44 bg-gradient-to-br from-gray-300 to-gray-400" />
                <div className="flex flex-1 flex-col gap-3 p-6">
                  <p className="font-serif text-lg font-bold text-[#24140d]">Shiplap</p>
                  <p className="font-sans text-sm leading-relaxed text-gray-600">Installed horizontally or vertically, shiplap creates clean, even lines.</p>
                  <div className="mt-auto pt-4"><a href="#cards" className="font-sans text-sm font-medium text-royal-blue transition-colors hover:text-royal-blue-dark">View Profiles &rarr;</a></div>
                </div>
              </div>
              <div className="flex flex-col gap-4 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
                <span className="w-fit rounded-full border border-royal-blue/20 px-2.5 py-0.5 font-sans text-xs font-bold tracking-wide text-royal-blue uppercase">PDF</span>
                <h4 className="font-serif text-xl font-bold text-coffee-bean">Royal Woodworking Product Catalogue</h4>
                <p className="font-sans text-sm leading-relaxed text-gray-600">Product catalogues and brochures, free to download.</p>
                <a href="#cards" className="mt-auto inline-flex w-fit items-center gap-2 rounded-lg border border-royal-blue bg-royal-blue px-5 py-2.5 font-sans text-sm font-medium text-white transition-colors hover:bg-royal-blue-dark">Download</a>
              </div>
            </div>

            <Sub>Callout / CTA panel</Sub>
            <div className="rounded-2xl bg-parchment px-8 py-10 text-center">
              <h3 className="font-serif text-2xl font-bold text-royal-blue lg:text-[30px]">Looking for something that isn&rsquo;t here?</h3>
              <p className="mx-auto mt-3 max-w-[480px] font-sans text-base text-gray-600">Call us at <a href="tel:9057271387" className="font-medium text-royal-blue underline">905-727-1387</a> or come into the showroom.</p>
              <Link to="/contact" className="mt-5 inline-block rounded-lg border border-royal-blue px-6 py-3 font-sans text-base font-medium text-royal-blue transition-colors hover:bg-royal-blue hover:text-white">Contact us</Link>
            </div>

            <Sub>Quote / highlight</Sub>
            <blockquote className="border-l-4 border-royal-blue bg-white px-6 py-5 font-serif text-lg italic text-coffee-bean">
              &ldquo;Solid wood, cut to your profile, and in stock when you need it.&rdquo;
            </blockquote>
          </Section>

          {/* ── Navigation ── */}
          <Section id="navigation" title="Navigation" intro="The header is a white bar with the logo on the left and uppercase nav links. Products, Services, About Royal and Resources open dropdown panels. Below 1280px the nav becomes a menu button.">
            <Sub>Desktop header</Sub>
            <div className="flex h-20 items-center justify-between gap-6 rounded-xl border border-gray-100 bg-white px-6 shadow-sm">
              <img src={logoBlue} alt="" className="h-auto w-[100px]" />
              <nav className="flex items-center gap-8 font-body text-xs font-bold tracking-wide text-gray-500 uppercase">
                <span className="border-b-4 border-royal-blue py-7 text-royal-blue">Products</span>
                <span>Services</span>
                <span>About Royal</span>
                <span>Contact Us</span>
                <span>Resources</span>
              </nav>
              <span className="rounded-lg border border-royal-blue px-4 py-2.5 font-sans text-sm text-royal-blue">Get a Quote</span>
            </div>
            <Code>{`// Nav link
className="flex h-full items-center border-b-4 border-transparent px-4 font-body text-xs font-bold tracking-wide text-gray-500 uppercase transition-colors hover:border-royal-blue hover:bg-parchment hover:text-royal-blue"`}</Code>

            <Sub>Dropdown panel</Sub>
            <div className="max-w-[360px] rounded-xl border border-gray-100 bg-white p-4 shadow-lg">
              {['Trim & Moulding', 'Interior Door', 'Custom Millwork', 'Wall & Ceiling Panelling'].map((item) => (
                <p key={item} className="rounded-md px-3 py-2 font-sans text-sm text-gray-600 hover:bg-parchment hover:text-royal-blue">{item}</p>
              ))}
            </div>

            <Sub>Footer</Sub>
            <div className="rounded-xl bg-coffee-bean p-8 font-sans text-sm text-white/70">
              <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
                <div><p className="mb-3 font-serif text-base font-bold text-white">Products</p><p>Trim &amp; Moulding</p><p>Interior Doors</p></div>
                <div><p className="mb-3 font-serif text-base font-bold text-white">Services</p><p>Custom Millwork</p><p>Delivery</p></div>
                <div><p className="mb-3 font-serif text-base font-bold text-white">About</p><p>Our Story</p><p>Showroom</p></div>
                <div><p className="mb-3 font-serif text-base font-bold text-white">Contact</p><p>905-727-1387</p></div>
              </div>
            </div>
          </Section>

          {/* ── Search & filters ── */}
          <Section id="search" title="Search & filters" intro="Search is the first thing in the catalogue sidebar. Filters are pill chips. The selected chip is filled royal blue.">
            <Sub>Search field</Sub>
            <div className="flex max-w-[420px] items-center gap-3 rounded-lg border border-gray-300 bg-white px-4 py-3">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="text-gray-400" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
              <span className="font-sans text-sm text-gray-400">Search…</span>
            </div>

            <Sub>Filter chips</Sub>
            <div className="flex flex-wrap gap-3 font-sans text-sm">
              <span className="rounded-full bg-royal-blue px-4 py-1.5 text-white">All</span>
              <span className="rounded-full border border-gray-300 bg-white px-4 py-1.5 text-gray-700 hover:border-royal-blue hover:text-royal-blue">Stock Item</span>
              <span className="rounded-full border border-gray-300 bg-white px-4 py-1.5 text-gray-700 hover:border-royal-blue hover:text-royal-blue">Quick Ship</span>
              <span className="rounded-full border border-gray-300 bg-white px-4 py-1.5 text-gray-700 hover:border-royal-blue hover:text-royal-blue">Made to Order</span>
            </div>

            <Sub>Sort and view</Sub>
            <div className="flex flex-wrap items-center gap-3 font-sans text-sm">
              <span className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-gray-800">Sort: Most popular ▾</span>
              <span className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-gray-800">Specifications ▾</span>
              <span className="flex overflow-hidden rounded-lg border border-gray-300 bg-white">
                <span className="bg-royal-blue px-3 py-2.5 text-white">Grid</span>
                <span className="px-3 py-2.5 text-gray-500">List</span>
              </span>
            </div>
          </Section>

          {/* ── Pagination ── */}
          <Section id="pagination" title="Pagination" intro="Show the current page filled in royal blue. Keep the previous and next buttons visible even when they are disabled.">
            <div className="flex items-center gap-2 font-sans text-sm">
              <span className="rounded-md border border-gray-300 px-3 py-2 text-gray-400">← Previous</span>
              <span className="rounded-md bg-royal-blue px-3 py-2 text-white">1</span>
              <span className="rounded-md border border-gray-300 px-3 py-2 text-gray-700">2</span>
              <span className="rounded-md border border-gray-300 px-3 py-2 text-gray-700">3</span>
              <span className="px-2 text-gray-400">…</span>
              <span className="rounded-md border border-gray-300 px-3 py-2 text-gray-700">Next →</span>
            </div>
          </Section>

          {/* ── Alerts ── */}
          <Section id="alerts" title="Alerts" intro="Alerts use a light background, a dark text colour and a one-line heading. Use them for confirmations, warnings and errors on forms.">
            <div className="flex flex-col gap-3 font-sans text-sm">
              <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-green-800"><strong className="font-semibold">Thanks, we&rsquo;ve got your message.</strong> We reply within one business day.</div>
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-800"><strong className="font-semibold">Made-to-order.</strong> Lead times are 3–4 weeks.</div>
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-700"><strong className="font-semibold">Please fix the highlighted fields.</strong> Email is required.</div>
              <div className="rounded-lg border border-royal-blue/20 bg-royal-blue/5 px-4 py-3 text-royal-blue"><strong className="font-semibold">Showroom open.</strong> Visit us in Toronto &amp; GTA.</div>
            </div>
          </Section>

          {/* ── Tables ── */}
          <Section id="tables" title="Tables" intro="Used for specifications and price lists. Header row is caps and grey; rows are divided by a light rule.">
            <div className="overflow-hidden rounded-xl border border-gray-100">
              <table className="w-full text-left font-sans text-sm">
                <thead className="bg-[#fbfbfb] text-xs tracking-wide text-gray-500 uppercase">
                  <tr><th className="px-4 py-3 font-semibold">Part no.</th><th className="px-4 py-3 font-semibold">Profile</th><th className="px-4 py-3 font-semibold">Size</th><th className="px-4 py-3 font-semibold">Availability</th></tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-gray-700">
                  <tr className="bg-white"><td className="px-4 py-3 font-mono text-xs">CRO-400</td><td className="px-4 py-3">Crown</td><td className="px-4 py-3">8 ft</td><td className="px-4 py-3"><span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs text-green-800">In Stock</span></td></tr>
                  <tr className="bg-[#fbfbfb]"><td className="px-4 py-3 font-mono text-xs">BAS-7K2</td><td className="px-4 py-3">Baseboard</td><td className="px-4 py-3">8 ft</td><td className="px-4 py-3"><span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs text-amber-800">Quick Ship</span></td></tr>
                </tbody>
              </table>
            </div>
          </Section>

          {/* ── Accordion ── */}
          <Section id="accordion" title="Accordion" intro="Use for FAQs and long specifications. The plus sign turns into a minus when open.">
            <div className="divide-y divide-gray-100 rounded-xl border border-gray-100 bg-white font-sans">
              <details open className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between font-medium text-tundora">What size baseboard should I use? <span className="text-royal-blue group-open:rotate-45 transition-transform">+</span></summary>
                <p className="mt-3 text-sm leading-relaxed text-gray-600">For standard 8-foot ceilings, 5&quot; to 8&quot; baseboard is recommended.</p>
              </details>
              <details className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between font-medium text-tundora">Do you deliver? <span className="text-royal-blue transition-transform group-open:rotate-45">+</span></summary>
                <p className="mt-3 text-sm leading-relaxed text-gray-600">Yes, across the GTA. Ask about delivery when you request a quote.</p>
              </details>
            </div>
          </Section>

          {/* ── Breadcrumbs ── */}
          <Section id="breadcrumbs" title="Breadcrumbs" intro="Show the path above the page H1. The current page is not a link.">
            <nav aria-label="Breadcrumb" className="font-sans text-sm text-gray-500">
              <Link to="/products" className="transition-colors hover:text-royal-blue">Products</Link>
              <span className="mx-2 text-gray-300">/</span>
              <Link to="/products/trim-mouldings" className="transition-colors hover:text-royal-blue">Trim &amp; Moulding</Link>
              <span className="mx-2 text-gray-300">/</span>
              <span className="text-gray-700">Crown Moulding</span>
            </nav>
          </Section>

          {/* ── Imagery & patterns ── */}
          <Section id="imagery" title="Imagery & patterns" intro="Photography is warm, natural wood and finished rooms. Photos sit inside rounded cards. Text on photos needs a dark gradient so it stays readable.">
            <Sub>Text on photo</Sub>
            <div className="relative h-56 overflow-hidden rounded-2xl bg-gradient-to-br from-amber-200 via-amber-600 to-amber-900">
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
              <p className="absolute bottom-5 left-6 font-serif text-2xl font-bold text-white">Wall &amp; Ceiling Panelling</p>
            </div>

            <Sub>Signature blue base</Sub>
            <div className="flex flex-wrap gap-6">
              <div className="h-28 w-48 rounded-2xl border-b-[10px] border-royal-blue bg-gray-200" />
              <p className="max-w-[360px] font-sans text-sm text-gray-600">Product and category tiles end in a royal blue base. The base is 8px on mobile and 15px on desktop.</p>
            </div>

            <Sub>Section backgrounds</Sub>
            <div className="flex flex-col gap-3 font-sans text-sm">
              {[
                ['Page header / zebra row', 'bg-[#fbfbfb]'],
                ['Content section', 'bg-white'],
                ['CTA / callout', 'bg-parchment'],
                ['Highlight', 'bg-cream'],
              ].map(([label, cls]) => (
                <div key={cls} className={`flex items-center justify-between rounded-lg border border-gray-100 px-4 py-3 ${cls}`}>
                  <span className="text-gray-700">{label}</span>
                  <code className="font-mono text-xs text-gray-400">{cls}</code>
                </div>
              ))}
            </div>
          </Section>

          {/* ── Layout ── */}
          <Section id="layout" title="Layout" intro="Every page uses the same container and grid so the site lines up.">
            <Sub>Containers</Sub>
            <Code>{`// Standard page container
className="mx-auto max-w-[1280px] px-6 lg:px-8"

// Content with sidebar
className="mx-auto flex max-w-[1280px] gap-12 px-6 py-12 lg:px-8 xl:gap-20"

// Narrow reading column
className="mx-auto max-w-[680px]"`}</Code>
            <Sub>Card grids</Sub>
            <Code>{`// 1 column on mobile, 2 on tablet, 3 on desktop
className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3"`}</Code>
          </Section>

          {/* ── Motion ── */}
          <Section id="motion" title="Motion" intro="Motion is short and subtle. Press feedback is quick; hover overlays and images are slower.">
            <div className="grid gap-4 md:grid-cols-3 font-sans text-sm">
              {[
                ['Press / active', 'duration-150 · scale 0.96', 'Product tiles, buttons'],
                ['Overlay / fade', 'duration-300', 'Hover overlays'],
                ['Image zoom', 'duration-500 · scale 1.05', 'Card photos on hover'],
              ].map(([name, spec, use]) => (
                <div key={name} className="rounded-xl border border-gray-100 bg-white p-5">
                  <p className="font-semibold text-tundora">{name}</p>
                  <p className="mt-1 font-mono text-xs text-royal-blue">{spec}</p>
                  <p className="mt-2 text-xs text-gray-500">{use}</p>
                </div>
              ))}
            </div>
          </Section>

          {/* ── Accessibility ── */}
          <Section id="accessibility" title="Accessibility" intro="The site targets WCAG 2.1 AA. These rules apply to all new components.">
            <ul className="list-disc space-y-2 pl-5 font-sans text-sm text-gray-600">
              <li>Body text needs at least 4.5 : 1 contrast. Large headings need at least 3 : 1. Use the approved pairings above.</li>
              <li>Every interactive element shows a visible focus ring (<code className="font-mono text-xs">focus-visible:ring-2 focus-visible:ring-royal-blue</code>).</li>
              <li>Touch targets are at least 44px high on mobile.</li>
              <li>Form fields always have a visible label. Errors are linked with <code className="font-mono text-xs">aria-describedby</code>.</li>
              <li>Images need alt text. Decorative images use <code className="font-mono text-xs">alt=&quot;&quot;</code>.</li>
            </ul>
          </Section>

        </div>
      </div>
    </>
  )
}
