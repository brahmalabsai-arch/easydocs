import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { api, ApiError, setUnauthorizedHandler } from '../api/client'
import type { User } from '../api/types'
import { AuthContext } from '../hooks/useAuth'

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [signedOut, setSignedOut] = useState(false)

  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null))
    api
      .me()
      .then(setUser)
      .catch((e: unknown) => {
        if (!(e instanceof ApiError && e.status === 401)) console.error(e)
        setUser(null)
      })
      .finally(() => setLoading(false))
    return () => setUnauthorizedHandler(null)
  }, [])

  const login = useCallback(async (userId: number) => {
    const u = await api.login(userId)
    setSignedOut(false)
    setUser(u)
    return u
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.logout()
    } finally {
      setSignedOut(true)
      setUser(null)
    }
  }, [])

  const value = useMemo(
    () => ({ user, loading, signedOut, login, logout }),
    [user, loading, signedOut, login, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
