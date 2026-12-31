import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  fetchCurrentUser,
  loginUser as loginRequest,
  registerUser as registerRequest,
} from '../services/authService'
import { AUTH_UNAUTHORIZED_EVENT } from '../utils/apiError'
import {
  getStoredToken,
  setStoredToken,
} from '../utils/tokenStorage'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(() => getStoredToken())
  const [initializing, setInitializing] = useState(true)

  const clearSession = useCallback(() => {
    setStoredToken(null)
    setToken(null)
    setUser(null)
  }, [])

  // Restore the session on refresh by validating the stored token with /auth/me.
  useEffect(() => {
    let cancelled = false

    async function restoreSession() {
      const storedToken = getStoredToken()

      if (!storedToken) {
        if (!cancelled) setInitializing(false)
        return
      }

      try {
        const data = await fetchCurrentUser()
        if (!cancelled) setUser(data.user ?? null)
      } catch {
        if (!cancelled) {
          setStoredToken(null)
          setToken(null)
          setUser(null)
        }
      } finally {
        if (!cancelled) setInitializing(false)
      }
    }

    restoreSession()

    return () => {
      cancelled = true
    }
  }, [])

  // React to centralized 401 handling from the Axios interceptor.
  useEffect(() => {
    function handleUnauthorized() {
      setToken(null)
      setUser(null)
    }

    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized)
    return () => window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized)
  }, [])

  const login = useCallback(async (credentials) => {
    const data = await loginRequest(credentials)

    if (!data?.token || !data?.user) {
      throw new Error('Unexpected login response from the server.')
    }

    setStoredToken(data.token)
    setToken(data.token)
    setUser(data.user)
    return data.user
  }, [])

  const completeOAuthLogin = useCallback((session) => {
    if (!session?.token || !session?.user) {
      throw new Error('Unexpected login response from the server.')
    }

    setStoredToken(session.token)
    setToken(session.token)
    setUser(session.user)
    return session.user
  }, [])

  const register = useCallback(async (payload) => {
    // Registration only creates the account; the user still has to sign in.
    return registerRequest(payload)
  }, [])

  const logout = useCallback(() => {
    clearSession()
  }, [clearSession])

  const refreshUser = useCallback(async () => {
    if (!getStoredToken()) return null
    const data = await fetchCurrentUser()
    setUser(data.user ?? null)
    return data.user ?? null
  }, [])

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token && user),
      loading: initializing,
      login,
      completeOAuthLogin,
      register,
      logout,
      refreshUser,
    }),
    [user, token, initializing, login, completeOAuthLogin, register, logout, refreshUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.')
  }

  return context
}
