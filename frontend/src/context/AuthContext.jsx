import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { Navigate } from 'react-router-dom'
import {
  getStoredToken,
  storeToken,
  clearStoredToken,
  apiGetMe,
  apiLogin as _apiLogin,
  apiRegister as _apiRegister,
} from '../api/auth'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser]               = useState(null)
  const [token, setToken]             = useState(null)
  const [isInitializing, setIsInitializing] = useState(true)
  // null | 'retryable' | 'inactive_account'
  const [initError, setInitError]     = useState(null)

  const verifyStoredToken = useCallback(async () => {
    const stored = getStoredToken()
    if (!stored) {
      setUser(null)
      setToken(null)
      setInitError(null)
      setIsInitializing(false)
      return
    }
    try {
      const { status, body } = await apiGetMe(stored)
      if (status === 200 && body) {
        setToken(stored)
        setUser(body)
        setInitError(null)
      } else if (status === 401) {
        clearStoredToken()
        setToken(null)
        setUser(null)
        setInitError(null)
      } else if (status === 403) {
        clearStoredToken()
        setToken(null)
        setUser(null)
        setInitError('inactive_account')
      } else {
        // 5xx or unexpected — do NOT clear the stored token; allow retry
        setInitError('retryable')
      }
    } catch {
      // Network failure — do NOT clear the stored token; allow retry
      setInitError('retryable')
    } finally {
      setIsInitializing(false)
    }
  }, [])

  useEffect(() => {
    verifyStoredToken()
  }, [verifyStoredToken])

  const isAuthenticated = Boolean(user)

  const handleUnauthorized = useCallback(() => {
    clearStoredToken()
    setToken(null)
    setUser(null)
  }, [])

  const logout = useCallback(() => {
    clearStoredToken()
    setToken(null)
    setUser(null)
    setInitError(null)
  }, [])

  const retryVerification = useCallback(async () => {
    setIsInitializing(true)
    setInitError(null)
    await verifyStoredToken()
  }, [verifyStoredToken])

  async function login(email, password) {
    const { status, body } = await _apiLogin({ email, password })
    if (status === 200 && body?.access_token) {
      storeToken(body.access_token)
      try {
        const { status: meStatus, body: meBody } = await apiGetMe(body.access_token)
        if (meStatus === 200 && meBody) {
          setToken(body.access_token)
          setUser(meBody)
          setInitError(null)
          return { ok: true }
        }
        // /auth/me failed immediately after a valid login — clear the stored token
        clearStoredToken()
        return { ok: false, status: meStatus, body: meBody }
      } catch {
        clearStoredToken()
        return { ok: false, status: 0, body: null }
      }
    }
    return { ok: false, status, body }
  }

  async function register(email, password) {
    return _apiRegister({ email, password })
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isInitializing,
        isAuthenticated,
        initError,
        login,
        register,
        logout,
        handleUnauthorized,
        retryVerification,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

export function RequireAuth({ children }) {
  const { isAuthenticated, isInitializing, initError, retryVerification } = useAuth()

  if (isInitializing) {
    return (
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: '40vh',
          fontFamily: 'var(--font-ui)',
          fontSize: 'var(--text-sm)',
          color: 'var(--color-text-secondary)',
        }}
      >
        Verifying your session…
      </div>
    )
  }

  if (initError === 'retryable') {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 'var(--space-4)',
          padding: 'var(--space-16) var(--page-padding-sm)',
          fontFamily: 'var(--font-ui)',
          textAlign: 'center',
        }}
      >
        <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)', margin: 0 }}>
          Could not verify your session. Please check your connection.
        </p>
        <button
          onClick={retryVerification}
          style={{
            fontFamily: 'var(--font-ui)',
            fontSize: 'var(--text-sm)',
            fontWeight: 600,
            color: 'var(--color-primary)',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            padding: 0,
            textDecoration: 'underline',
          }}
        >
          Try again
        </button>
      </div>
    )
  }

  if (initError === 'inactive_account') {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 'var(--space-4)',
          padding: 'var(--space-16) var(--page-padding-sm)',
          fontFamily: 'var(--font-ui)',
          textAlign: 'center',
        }}
      >
        <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)', margin: 0 }}>
          Your account is inactive. Please contact support.
        </p>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return children
}
