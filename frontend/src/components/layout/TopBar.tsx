import { NavLink } from 'react-router'
import { SettingsMenu } from './SettingsMenu'

const SECTIONS = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/organizations', label: 'Organizations' },
  { to: '/contacts', label: 'Contacts' },
  { to: '/deals', label: 'Deals' },
  { to: '/pipeline', label: 'Pipeline' },
]

/** A full-width Midnight band, 56 pixels tall: wordmark, the five sections, and Settings. */
export function TopBar() {
  return (
    <header className="flex h-14 shrink-0 items-center gap-8 bg-midnight px-6">
      <span className="text-[17px] font-semibold tracking-tight text-white">Accountable</span>
      <nav aria-label="Sections" className="flex items-center gap-1">
        {SECTIONS.map((section) => (
          <NavLink
            key={section.to}
            to={section.to}
            end={section.end}
            className={({ isActive }) =>
              `rounded-full px-3.5 py-1.5 text-[13.5px] font-medium transition-colors duration-150 ${
                isActive ? 'bg-sea-green text-midnight' : 'text-sea-mist hover:text-white'
              }`
            }
          >
            {section.label}
          </NavLink>
        ))}
      </nav>
      <div className="ml-auto">
        <SettingsMenu />
      </div>
    </header>
  )
}
