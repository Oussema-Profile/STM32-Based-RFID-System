import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { apiRequest, clearToken, getToken, setToken } from '../services/api'

export type Role = 'admin' | 'supervisor' | 'operator'

export interface AuthUser {
  id: number
  username: string
  full_name: string
  employee_id: string
  role: Role
  is_active: boolean
  created_at: string
  last_login: string | null
}

interface AuthContextValue {
  user: AuthUser | null
  loading: boolean
  login: (username: string, password: string) => Promise<void>
  logout: () => void
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshUser = useCallback(async () => {
    if (!getToken()) {
      setUser(null)
      setLoading(false)
      return
    }
    try {
      const profile = await apiRequest<AuthUser>('/api/auth/me')
      setUser(profile)
    } catch {
      clearToken()
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshUser()
    const onUnauthorized = () => setUser(null)
    window.addEventListener('maintainiq:unauthorized', onUnauthorized)
    return () => window.removeEventListener('maintainiq:unauthorized', onUnauthorized)
  }, [refreshUser])

  const login = useCallback(async (username: string, password: string) => {
    const result = await apiRequest<{ access_token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    })
    setToken(result.access_token)
    const profile = await apiRequest<AuthUser>('/api/auth/me')
    setUser(profile)
  }, [])

  const logout = useCallback(() => {
    clearToken()
    setUser(null)
  }, [])

  const value = useMemo(() => ({ user, loading, login, logout, refreshUser }), [
    user, loading, login, logout, refreshUser,
  ])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
