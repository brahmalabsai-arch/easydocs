import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { api, ApiError } from '../api/client'
import type { User } from '../api/types'
import { useAuth } from '../hooks/useAuth'

const BLURBS: Record<string, string> = {
  'alice@easydocs.test': 'Owns “Welcome to EasyDocs”, shared with Bob and Carol',
  'bob@easydocs.test': 'Owns private meeting notes; can edit Alice’s doc',
  'carol@easydocs.test': 'Owns nothing yet; can only view Alice’s doc',
}

export default function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const [users, setUsers] = useState<User[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pendingId, setPendingId] = useState<number | null>(null)

  useEffect(() => {
    api
      .seededUsers()
      .then(setUsers)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.detail : 'Could not load users'))
  }, [])

  if (user) return <Navigate to={from} replace />

  const pick = async (u: User) => {
    setPendingId(u.id)
    setError(null)
    try {
      await login(u.id)
      navigate(from, { replace: true })
    } catch (e: unknown) {
      setError(e instanceof ApiError ? e.detail : 'Sign-in failed')
      setPendingId(null)
    }
  }

  return (
    <main className="flex min-h-full items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-blue-600 text-white">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
              <path d="M14 3v5h5M9 13h6M9 17h4" />
            </svg>
          </span>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">Sign in to EasyDocs</h1>
          <p className="mt-1 text-sm text-slate-500">Choose a demo account to continue.</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
          {users === null && !error && (
            <ul aria-busy="true">
              {[0, 1, 2].map((i) => (
                <li key={i} className="m-1 h-[68px] animate-pulse rounded-xl bg-slate-100" />
              ))}
            </ul>
          )}
          {users && (
            <ul>
              {users.map((u) => (
                <li key={u.id}>
                  <button
                    type="button"
                    disabled={pendingId !== null}
                    onClick={() => void pick(u)}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-60"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-slate-200 font-medium text-slate-700">
                      {u.name.charAt(0)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-slate-900">{u.name}</span>
                      <span className="block truncate text-sm text-slate-500">
                        {BLURBS[u.email] ?? u.email}
                      </span>
                    </span>
                    <span className="text-sm text-slate-400">{pendingId === u.id ? 'Signing in…' : '→'}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {error && <p className="p-3 text-sm text-rose-700" role="alert">{error}</p>}
        </div>

        <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-center text-xs text-amber-900 ring-1 ring-amber-200">
          <strong>Demo login</strong> — no passwords. This mock sign-in exists to demonstrate ownership and
          sharing; it is not real authentication.
        </p>
      </div>
    </main>
  )
}
