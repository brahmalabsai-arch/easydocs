import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../hooks/useAuth'
import { flushAllSavers } from '../hooks/useDocSaver'

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 rounded-md text-slate-900" title="All documents">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-600 text-white">
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
          <path d="M14 3v5h5M9 13h6M9 17h4" />
        </svg>
      </span>
      <span className="text-lg font-semibold tracking-tight">EasyDocs</span>
    </Link>
  )
}

export function UserMenu() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  if (!user) return null

  const switchUser = async () => {
    await flushAllSavers() // save open edits while the session cookie is still valid
    await logout()
    navigate('/login')
  }

  return (
    <div className="flex items-center gap-3">
      <span className="hidden text-xs text-slate-400 sm:inline">Demo login</span>
      <span className="flex items-center gap-2 text-sm font-medium text-slate-700">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-slate-200 text-slate-700" aria-hidden>
          {user.name.charAt(0)}
        </span>
        <span className="hidden sm:inline">{user.name}</span>
      </span>
      <button
        type="button"
        onClick={switchUser}
        className="rounded-md px-2.5 py-1.5 text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      >
        Switch user
      </button>
    </div>
  )
}

export default function TopBar({ children }: { children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4">
        <Logo />
        <div className="flex items-center gap-3">
          {children}
          <UserMenu />
        </div>
      </div>
    </header>
  )
}
