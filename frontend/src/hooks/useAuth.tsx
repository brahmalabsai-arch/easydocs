import { createContext, useContext } from 'react'
import type { User } from '../api/types'

export interface AuthState {
  user: User | null
  loading: boolean
  /** True after an explicit sign-out: don't send the next user back to the previous user's page. */
  signedOut: boolean
  login: (userId: number) => Promise<User>
  logout: () => Promise<void>
}

/** Provided by components/AuthProvider.tsx. */
export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
