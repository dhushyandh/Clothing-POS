import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { apiRequest, getAuthToken, registerUnauthorizedHandler, setAuthToken } from '../services/api/apiClient'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: 'Admin' | 'Cashier 1' | 'Cashier 2'
  avatar?: string
  authProvider: 'local' | 'google'
}

interface AuthState {
  isAuthenticated: boolean
  serverAuthenticated: boolean
  currentUser: AuthUser | null
  loginWithCredentials: (
    email: string,
    role?: 'Admin' | 'Cashier 1' | 'Cashier 2',
    password?: string
  ) => Promise<{ success: boolean; error?: string; offline?: boolean }>
  loginWithGoogle: () => Promise<{ success: boolean; error?: string }>
  cancelGoogleLogin: () => Promise<void>
  checkUrlForOAuthCode: () => Promise<boolean>
  verifyServerSession: () => Promise<boolean>
  logout: () => void
}

function mapServerRole(role?: string | null): 'Admin' | 'Cashier 1' | 'Cashier 2' {
  const lower = String(role || '').toLowerCase()
  if (lower.includes('admin')) return 'Admin'
  if (lower.includes('cashier 2')) return 'Cashier 2'
  return 'Cashier 1'
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      isAuthenticated: false,
      serverAuthenticated: false,
      currentUser: null,

      loginWithCredentials: async (email, role = 'Admin', password = '') => {
        if (!password || !password.trim()) {
          return { success: false, error: 'Please enter your staff password or PIN.' }
        }

        try {
          const res = await apiRequest<{
            success: boolean
            token?: string
            user?: any
            error?: string
          }>('/api/auth/login', {
            method: 'POST',
            body: { email: email.trim(), password },
            auth: false,
          })

          if (res?.success && res.token && res.user) {
            setAuthToken(res.token)
            const user: AuthUser = {
              id: res.user.id,
              name: res.user.name,
              email: res.user.email,
              role: mapServerRole(res.user.role),
              authProvider: 'local',
            }
            set({ isAuthenticated: true, serverAuthenticated: true, currentUser: user })
            return { success: true }
          }

          return {
            success: false,
            error: res?.error || 'Invalid credentials. Contact Store Admin for your PIN/password.',
          }
        } catch {
          // Only allow offline local billing mode when backend API is genuinely unreachable
          const fallbackName =
            role === 'Cashier 1'
              ? 'Cashier 1 (Offline)'
              : role === 'Cashier 2'
              ? 'Cashier 2 (Offline)'
              : 'Store Admin (Offline)'
          setAuthToken(null)
          set({
            isAuthenticated: true,
            serverAuthenticated: false,
            currentUser: {
              id: `offline-${Date.now()}`,
              name: fallbackName,
              email: email.trim(),
              role,
              authProvider: 'local',
            },
          })
          return {
            success: true,
            offline: true,
          }
        }
      },

      verifyServerSession: async () => {
        const token = getAuthToken()
        if (!token) {
          set({ serverAuthenticated: false })
          return false
        }
        try {
          const res = await apiRequest<{ success: boolean; authenticated?: boolean; user?: any }>(
            '/api/auth/session',
            { method: 'GET' }
          )
          if (res?.success && res.authenticated && res.user) {
            set({
              serverAuthenticated: true,
              currentUser: {
                id: res.user.id,
                name: res.user.name,
                email: res.user.email || get().currentUser?.email || 'staff@alanmenswear.com',
                role: mapServerRole(res.user.role),
                authProvider: get().currentUser?.authProvider || 'local',
              },
            })
            return true
          }
          setAuthToken(null)
          set({ serverAuthenticated: false })
          return false
        } catch {
          set({ serverAuthenticated: false })
          return false
        }
      },

      loginWithGoogle: async (): Promise<{ success: boolean; error?: string }> => {
        // 1. Electron Native Authentication via Loopback / Intercept Modal
        const isElectron =
          typeof window !== 'undefined' &&
          'electronAPI' in window &&
          typeof (window as any).electronAPI.loginWithGoogle === 'function'

        if (isElectron) {
          try {
            const result = await (window as any).electronAPI.loginWithGoogle()
            if (result && result.success && result.user) {
              // If Electron returned a Google accessToken, exchange it with server API for an RBAC session token
              let serverAuthOk = false
              let authoritativeRole = mapServerRole(result.user.role || 'Admin')
              if (result.accessToken) {
                try {
                  const apiRes = await apiRequest<{ success: boolean; token?: string; user?: any }>(
                    '/api/auth/google',
                    {
                      method: 'POST',
                      body: { accessToken: result.accessToken },
                      auth: false,
                    }
                  )
                  if (apiRes?.success && apiRes.token && apiRes.user) {
                    setAuthToken(apiRes.token)
                    serverAuthOk = true
                    authoritativeRole = mapServerRole(apiRes.user.role)
                  }
                } catch {
                  serverAuthOk = false
                }
              }

              const googleUser: AuthUser = {
                id: result.user.id,
                name: result.user.name,
                email: result.user.email,
                avatar: result.user.avatar,
                role: authoritativeRole,
                authProvider: 'google',
              }
              set({
                isAuthenticated: true,
                serverAuthenticated: serverAuthOk,
                currentUser: googleUser,
              })
              return { success: true }
            }
            return {
              success: false,
              error: result?.error || 'Google sign-in was cancelled.',
            }
          } catch (err: any) {
            return {
              success: false,
              error: err?.message || 'Error communicating with Electron Google Auth.',
            }
          }
        }

        // 2. Browser Environment: Google Identity Services (GIS) Token Client
        const googleClientId = (import.meta as any).env?.VITE_GOOGLE_CLIENT_ID || ''

        if (!googleClientId) {
          return {
            success: false,
            error:
              'Google Web Client ID is not configured (VITE_GOOGLE_CLIENT_ID). Use staff email & password login.',
          }
        }

        return new Promise((resolve) => {
          const g = (window as any).google
          if (g?.accounts?.oauth2?.initTokenClient) {
            try {
              const client = g.accounts.oauth2.initTokenClient({
                client_id: googleClientId,
                scope: 'openid email profile',
                callback: async (tokenResponse: any) => {
                  if (tokenResponse.error) {
                    resolve({
                      success: false,
                      error: tokenResponse.error_description || tokenResponse.error,
                    })
                    return
                  }
                  if (tokenResponse.access_token) {
                    try {
                      // Verify token on our backend API and mint signed RBAC session token
                      const apiRes = await apiRequest<{
                        success: boolean
                        token?: string
                        user?: any
                        error?: string
                      }>('/api/auth/google', {
                        method: 'POST',
                        body: { accessToken: tokenResponse.access_token },
                        auth: false,
                      })
                      if (apiRes?.success && apiRes.token && apiRes.user) {
                        setAuthToken(apiRes.token)
                        const user: AuthUser = {
                          id: apiRes.user.id,
                          name: apiRes.user.name,
                          email: apiRes.user.email,
                          avatar: apiRes.user.avatar,
                          role: mapServerRole(apiRes.user.role),
                          authProvider: 'google',
                        }
                        set({
                          isAuthenticated: true,
                          serverAuthenticated: true,
                          currentUser: user,
                        })
                        resolve({ success: true })
                        return
                      }
                      resolve({
                        success: false,
                        error: apiRes?.error || 'Backend Google authentication rejected.',
                      })
                      return
                    } catch (e: any) {
                      resolve({
                        success: false,
                        error: e.message || 'Failed to verify Google login with server',
                      })
                      return
                    }
                  }
                  resolve({
                    success: false,
                    error: 'No authorization received from Google',
                  })
                },
                error_callback: (err: any) => {
                  resolve({
                    success: false,
                    error: err?.message || 'Google OAuth failed to initialize.',
                  })
                },
              })
              client.requestAccessToken({ prompt: 'select_account' })
              return
            } catch (e: any) {
              console.warn('Google Identity Services client initialization error:', e)
            }
          }

          // 3. Fallback: Full page redirect
          const redirectUri = window.location.origin
          const authUrl =
            'https://accounts.google.com/o/oauth2/v2/auth?' +
            new URLSearchParams({
              client_id: googleClientId,
              redirect_uri: redirectUri,
              response_type: 'code',
              scope: 'openid email profile',
              access_type: 'offline',
              prompt: 'select_account',
            }).toString()

          window.location.href = authUrl
        })
      },

      cancelGoogleLogin: async () => {
        const isElectron =
          typeof window !== 'undefined' &&
          'electronAPI' in window &&
          typeof (window as any).electronAPI.cancelGoogleLogin === 'function'

        if (isElectron) {
          try {
            await (window as any).electronAPI.cancelGoogleLogin()
          } catch (_) {}
        }
      },

      checkUrlForOAuthCode: async (): Promise<boolean> => {
        if (typeof window === 'undefined') return false
        const params = new URLSearchParams(window.location.search)
        const code = params.get('code')
        if (!code) return false

        window.history.replaceState({}, document.title, window.location.pathname)

        const isElectron =
          'electronAPI' in window &&
          typeof (window as any).electronAPI.exchangeGoogleCode === 'function'

        if (isElectron) {
          try {
            const result = await (window as any).electronAPI.exchangeGoogleCode(code)
            if (result && result.success && result.user) {
              let serverAuthOk = false
              let authoritativeRole = mapServerRole(result.user.role || 'Admin')
              if (result.accessToken) {
                try {
                  const apiRes = await apiRequest<{ success: boolean; token?: string; user?: any }>(
                    '/api/auth/google',
                    {
                      method: 'POST',
                      body: { accessToken: result.accessToken },
                      auth: false,
                    }
                  )
                  if (apiRes?.success && apiRes.token && apiRes.user) {
                    setAuthToken(apiRes.token)
                    serverAuthOk = true
                    authoritativeRole = mapServerRole(apiRes.user.role)
                  }
                } catch {
                  serverAuthOk = false
                }
              }
              set({
                isAuthenticated: true,
                serverAuthenticated: serverAuthOk,
                currentUser: {
                  id: result.user.id,
                  name: result.user.name,
                  email: result.user.email,
                  avatar: result.user.avatar,
                  role: authoritativeRole,
                  authProvider: 'google',
                },
              })
              return true
            }
          } catch (e) {
            console.error('Failed to exchange Google OAuth code via Electron API:', e)
          }
        }
        return false
      },

      logout: () => {
        setAuthToken(null)
        set({ isAuthenticated: false, serverAuthenticated: false, currentUser: null })
      },
    }),
    {
      name: 'alan-auth-storage-v3',
      onRehydrateStorage: () => (state) => {
        if (state?.currentUser?.email?.includes('sisqube.com')) {
          state.currentUser.email = state.currentUser.email.replace('sisqube.com', 'alanmenswear.com')
        }
        if (state && !getAuthToken()) {
          state.serverAuthenticated = false
        }
      },
    }
  )
)

registerUnauthorizedHandler(() => {
  useAuthStore.setState({ serverAuthenticated: false })
})
