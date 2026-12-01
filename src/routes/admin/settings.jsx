import { useState } from 'react'
import { useLoaderData, useSubmit } from 'react-router'
import { requireUser } from '../../lib/auth.server'
import { log } from '../../lib/activity.server'
import { getSetting, setSetting } from '../../lib/site-settings.server'
import { SHOW_WEB_PRICES, SHOW_SALE_PRICES } from '../../lib/site-setting-keys'

// One switch per setting. `intent` is the form value the action reads.
const SWITCHES = {
  [SHOW_WEB_PRICES]: {
    intent: 'web-prices',
    label: 'Show prices on website',
    text: 'When off, no price appears on the public site: not on catalogue cards, product pages or in the page source. Prices still print in print catalogues, and stay in the admin.',
  },
  [SHOW_SALE_PRICES]: {
    intent: 'sale-prices',
    label: 'Show sale prices on website',
    text: 'When off, sale prices and the On Sale badge are hidden. Regular prices are not affected. Needs "Show prices on website" to be on.',
  },
}

export async function loader({ request }) {
  await requireUser(request)
  return {
    showWebPrices: (await getSetting(SHOW_WEB_PRICES, 'false')) === 'true',
    showSalePrices: (await getSetting(SHOW_SALE_PRICES, 'false')) === 'true',
  }
}

export async function action({ request }) {
  const user = await requireUser(request)
  const f = await request.formData()
  const key = Object.keys(SWITCHES).find((k) => SWITCHES[k].intent === f.get('intent'))
  if (key) {
    const on = f.get('on') === 'true'
    await setSetting(key, on ? 'true' : 'false')
    await log(user, 'settings.web_prices', {
      entityType: 'site_setting', entityId: key,
      entityLabel: SWITCHES[key].label, details: { on },
    })
  }
  return null
}

function Switch({ settingKey, on }) {
  const { label, text, intent } = SWITCHES[settingKey]
  const [checked, setChecked] = useState(on)
  const submit = useSubmit()

  const toggle = () => {
    const next = !checked
    setChecked(next)
    submit({ intent, on: String(next) }, { method: 'post' })
  }

  return (
    <div className="flex items-start justify-between gap-6 rounded-lg border border-gray-200 bg-white p-5">
      <div>
        <p className="font-sans text-sm font-medium text-gray-900">{label}</p>
        <p className="mt-1 font-sans text-sm text-gray-500">{text}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={toggle}
        className={`relative mt-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${checked ? 'bg-royal-blue' : 'bg-gray-300'}`}
      >
        <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : 'translate-x-0.5'}`} />
      </button>
    </div>
  )
}

export default function Settings() {
  const { showWebPrices, showSalePrices } = useLoaderData()
  return (
    <div className="mx-auto max-w-2xl p-6">
      <h1 className="font-sans text-2xl font-semibold text-gray-900">Settings</h1>
      <div className="mt-6 flex flex-col gap-4">
        <Switch settingKey={SHOW_WEB_PRICES} on={showWebPrices} />
        <Switch settingKey={SHOW_SALE_PRICES} on={showSalePrices} />
      </div>
    </div>
  )
}
