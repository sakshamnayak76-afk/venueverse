import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { getJSON, getToken, postJSON, setToken, type User } from './api'

type Auth = {
  user: User | null
  ready: boolean // false until we've checked a saved token
  signIn: (name: string, email: string) => Promise<User>
  signOut: () => void
}

const AuthContext = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(() => getToken() === null)

  // A token saved from last time: check it's still valid.
  useEffect(() => {
    if (getToken() === null) return
    getJSON<User>('/auth/me')
      .then(setUser)
      .catch(() => setToken(null))
      .finally(() => setReady(true))
  }, [])

  const signIn = useCallback(async (name: string, email: string) => {
    const res = await postJSON<{ token: string; user: User }>('/auth/dev-login', { name, email })
    setToken(res.token)
    setUser(res.user)
    return res.user
  }, [])

  const signOut = useCallback(() => {
    setToken(null)
    setUser(null)
  }, [])

  return <AuthContext.Provider value={{ user, ready, signIn, signOut }}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): Auth {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
