import { Ticket } from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router'

const links = [
  { to: '/events', label: 'Events' },
  { to: '/venues', label: 'Venues' },
  { to: '/status', label: 'Status' },
]

export default function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-10 border-b border-line bg-ink/80 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
          <Link to="/" className="flex items-center gap-2 text-lg font-bold tracking-wide">
            <Ticket className="size-5 text-accent" aria-hidden /> VenueVerse
          </Link>
          <ul className="flex gap-1 text-sm">
            {links.map((l) => (
              <li key={l.to}>
                <NavLink
                  to={l.to}
                  className={({ isActive }) =>
                    `rounded-md px-3 py-1.5 transition ${isActive ? 'bg-panel text-white' : 'text-muted hover:text-white'}`
                  }
                >
                  {l.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10">
        <Outlet />
      </main>

      <footer className="border-t border-line px-5 py-6 text-center text-xs text-muted">
        VenueVerse is a portfolio demo and does not sell real tickets. Venue facts link to their sources;
        events marked "Demo" and their prices are samples.
      </footer>
    </div>
  )
}
