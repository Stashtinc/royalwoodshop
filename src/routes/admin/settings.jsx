import { useState } from 'react'
import { useLoaderData, useSubmit } from 'react-router'
import { requireUser } from '../../lib/auth.server'
import { log } from '../../lib/activity.server'
import { getSetting, setSetting, SHOW_WEB_PRICES } from '../../lib/site-settings.server'

export async function loader({ request }) {
  await requireUser(request)
  return { showWebPrices: (await getSetting(SHOW_WEB_PRICES, 'false')) === 'true' }
}

export async function action({ request }) {
  const user = await requireUser(request)
  const f = await request.formData()
  if (f.get('intent') === 'web-prices') {
    const on = f.get('on') === 'true'
    await setSetting(SHOW_WEB_PRICES, on ? 'true' : 'false')
    await log(user, 'settings.web_prices', {
      entityType: 'site_setting', entityId: SHOW_WEB_PRICES,
      entityLabel: 'Show prices on website', details: { on },
    })
  }
  return null
}

export default function Settings() {
  const { showWebPrices } = useLoaderData()
  const [on, setOn] = useState(showWebPrices)
  const submit = useSubmit()

  const toggle = () => {
    const next = !on
    setOn(next)
    submit({ intent: 'web-prices', on: String(next) }, { method: 'post' })
  }

  return (
    <div className="mx-auto max-w-2xl p-6">
      <h1 className="font-sans text-2xl font-semibold text-gray-900">Settings</h1>
      <div className="mt-6 flex items-start justify-between gap-6 rounded-lg border border-gray-200 bg-white p-5">
        <div>
          <p className="font-sans text-sm font-medium text-gray-900">Show prices on website</p>
          <p className="mt-1 font-sans text-sm text-gray-500">
            When off, no price appears on the public site: not on catalogue cards, product pages or in the page source.
            Prices still print in print catalogues, and stay in the admin.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Show prices on website"
          onClick={toggle}
          className={`relative mt-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${on ? 'bg-royal-blue' : 'bg-gray-300'}`}
        >
          <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : 'translate-x-0.5'}`} />
        </button>
      </div>
    </div>
  )
}
