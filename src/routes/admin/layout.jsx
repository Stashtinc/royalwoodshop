import { useState } from 'react'
import { Outlet, Link, NavLink, Form, useLoaderData, useLocation } from 'react-router'
import { requireUser } from '../../lib/auth.server'
import logoBlue from '../../assets/images/logo-blue.svg'

export async function loader({ request }) {
  const user = await requireUser(request)
  const { countUnread } = await import('../../lib/inbox.server.js')
  return { user, unreadCount: await countUnread() }
}

export const meta = () => [
  { title: 'Admin | The Royal Wood Shop' },
  { name: 'robots', content: 'noindex, nofollow' },
]

/* ------------------------------------------------------------------ icons */

const icon = 'h-[18px] w-[18px] shrink-0'
const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }

const DashboardIcon = () => (
  <svg viewBox="0 0 20 20" className={icon} aria-hidden="true" {...stroke}>
    <rect x="2.5" y="2.5" width="6" height="6" rx="1.5" />
    <rect x="11.5" y="2.5" width="6" height="6" rx="1.5" />
    <rect x="2.5" y="11.5" width="6" height="6" rx="1.5" />
    <rect x="11.5" y="11.5" width="6" height="6" rx="1.5" />
  </svg>
)

const LogsIcon = () => (
  <svg viewBox="0 0 20 20" className={icon} aria-hidden="true" {...stroke}>
    <path d="M4.5 2.5h8l3 3v12h-11z" />
    <path d="M7 8.5h6M7 11.5h6M7 14.5h4" />
  </svg>
)

const SettingsIcon = () => (
  <svg viewBox="0 0 20 20" className={icon} aria-hidden="true" {...stroke}>
    <circle cx="10" cy="10" r="2.5" />
    <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" />
  </svg>
)

const BlogIcon = () => (
  <svg viewBox="0 0 20 20" className={icon} aria-hidden="true" {...stroke}>
    <path d="M4 3.5h9a2 2 0 0 1 2 2v11l-3-1.6-3 1.6-3-1.6-2 1.1z" />
    <path d="M6.5 7h6M6.5 10h4" />
  </svg>
)

const InboxIcon = () => (
  <svg viewBox="0 0 20 20" className={icon} aria-hidden="true" {...stroke}>
    <path d="M3 10.5l2-6.5h10l2 6.5v4.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />
    <path d="M3 10.5h4l1 2h4l1-2h4" />
  </svg>
)

const CategoriesIcon = () => (
  <svg viewBox="0 0 20 20" className={icon} aria-hidden="true" {...stroke}>
    <path d="M2.5 5.5h6v6h-6zM11.5 5.5h6v6h-6zM2.5 14h6M11.5 14h6" />
  </svg>
)

const ImportIcon = () => (
  <svg viewBox="0 0 20 20" className={icon} aria-hidden="true" {...stroke}>
    <path d="M10 12.5V3m0 9.5L6.5 9M10 12.5 13.5 9" />
    <path d="M3 13v2.5A1.5 1.5 0 0 0 4.5 17h11a1.5 1.5 0 0 0 1.5-1.5V13" />
  </svg>
)

const MediaIcon = () => (
  <svg viewBox="0 0 20 20" className={icon} aria-hidden="true" {...stroke}>
    <rect x="2.5" y="4.5" width="15" height="11" rx="1.5" />
    <circle cx="7" cy="8.5" r="1.5" />
    <path d="M2.5 14l4-4 3 3 2.5-2.5 5.5 5.5" />
  </svg>
)

const ProductsIcon = () => (
  <svg viewBox="0 0 20 20" className={icon} aria-hidden="true" {...stroke}>
    <path d="M10 2.2 17.3 6v8L10 17.8 2.7 14V6z" />
    <path d="M2.9 6 10 9.8 17.1 6M10 9.8v8" />
  </svg>
)

const SiteIcon = () => (
  <svg viewBox="0 0 20 20" className={icon} aria-hidden="true" {...stroke}>
    <circle cx="10" cy="10" r="7.5" />
    <path d="M2.6 10h14.8M10 2.5c1.9 2 3 4.7 3 7.5s-1.1 5.5-3 7.5c-1.9-2-3-4.7-3-7.5s1.1-5.5 3-7.5z" />
  </svg>
)

const MenuIcon = () => (
  <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden="true" {...stroke}>
    <path d="M3 5.5h14M3 10h14M3 14.5h14" />
  </svg>
)

const CloseIcon = () => (
  <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden="true" {...stroke}>
    <path d="M5 5l10 10M15 5L5 15" />
  </svg>
)

/* ---------------------------------------------------------------- sidebar */

const NAV = [
  { to: '/admin', end: true, label: 'Dashboard', Icon: DashboardIcon },
  { to: '/admin/products', label: 'Products', Icon: ProductsIcon },
  { to: '/admin/categories', label: 'Categories', Icon: CategoriesIcon },
  { to: '/admin/posts', label: 'Blog', Icon: BlogIcon },
  { to: '/admin/inbox', label: 'Inbox', Icon: InboxIcon },
  { to: '/admin/media', label: 'Media', Icon: MediaIcon },
  { to: '/admin/import', label: 'Import', Icon: ImportIcon },
  { to: '/admin/logs', label: 'Logs', Icon: LogsIcon },
  { to: '/admin/settings', label: 'Settings', Icon: SettingsIcon },
]

function SidebarContent({ user, unreadCount, onNavigate }) {
  const link = ({ isActive }) =>
    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
      isActive
        ? 'bg-royal-blue text-white'
        : 'text-gray-700 hover:bg-gray-100 hover:text-tundora'
    }`

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 py-6">
        <Link to="/admin" onClick={onNavigate} className="flex flex-col items-center">
          <img
            src={logoBlue}
            alt="The Royal Wood Shop"
            className="h-auto w-[124px]"
          />
          <span className="mt-2.5 font-sans text-[11px] tracking-wide text-gray-400 uppercase">
            Backend admin
          </span>
        </Link>
      </div>

      <nav className="flex flex-1 flex-col gap-1 px-3">
        {NAV.map(({ to, end, label, Icon }) => (
          <NavLink key={to} to={to} end={end} className={link} onClick={onNavigate}>
            <Icon />
            {label}
            {to === '/admin/inbox' && unreadCount > 0 && (
              <span className="ml-auto rounded-full bg-amber-400 px-2 py-0.5 text-xs font-semibold text-gray-900" aria-label={`${unreadCount} new`}>
                {unreadCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto px-4 pb-2">
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 rounded-lg px-2 py-2 text-xs text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
        >
          <SiteIcon />
          View site
          <span className="ml-auto text-[11px]">↗</span>
        </a>
      </div>
      <div className="border-t border-gray-200 px-4 py-4">
        <p className="truncate text-sm font-medium text-gray-700">{user.name || user.email}</p>
        <p className="truncate text-xs text-gray-400">{user.email}</p>
        <Form method="post" action="/admin/logout" className="mt-3">
          <button className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:border-gray-400 hover:bg-gray-50">
            Sign out
          </button>
        </Form>
      </div>
    </div>
  )
}

export default function AdminLayout() {
  const { user, unreadCount } = useLoaderData()
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-gray-200 bg-white lg:block">
        <SidebarContent user={user} unreadCount={unreadCount} />
      </aside>

      {/* Mobile bar */}
      <div className="sticky top-0 z-30 flex items-center gap-3 border-b border-gray-200 bg-white px-4 py-3 lg:hidden">
        <button
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          className="rounded-lg border border-gray-300 p-1.5 text-gray-700 hover:border-gray-400"
        >
          <MenuIcon />
        </button>
        <img src={logoBlue} alt="The Royal Wood Shop" className="h-auto w-[92px]" />
        <span className="font-sans text-[10px] tracking-wide text-gray-400 uppercase">Backend admin</span>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-white shadow-xl">
            <button
              onClick={() => setOpen(false)}
              aria-label="Close menu"
              className="absolute top-4 right-3 rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
            >
              <CloseIcon />
            </button>
            <SidebarContent user={user} unreadCount={unreadCount} onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <main key={pathname} className="px-5 py-6 lg:ml-60 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-5xl">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
