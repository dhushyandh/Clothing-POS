import { create } from 'zustand'
import { persist } from 'zustand/middleware'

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
  currentUser: AuthUser | null
  loginWithCredentials: (email: string, role?: 'Admin' | 'Cashier 1' | 'Cashier 2') => boolean
  loginWithGoogle: () => Promise<{ success: boolean; error?: string }>
  cancelGoogleLogin: () => Promise<void>
  checkUrlForOAuthCode: () => Promise<boolean>
  switchRole: (role: 'Admin' | 'Cashier 1' | 'Cashier 2') => void
  logout: () => void
}

const defaultAdmin: AuthUser = {
  id: 'usr-admin',
  name: 'Store Admin',
  email: 'admin@alanmenswear.com',
  role: 'Admin',
  authProvider: 'local',
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      isAuthenticated: false, // Application opens after user logs in
      currentUser: null,

      loginWithCredentials: (email, role = 'Admin') => {
        let name = 'Store Admin'
        if (role === 'Cashier 1') name = 'Cashier 1 (Terminal A)'
        if (role === 'Cashier 2') name = 'Cashier 2 (Terminal B)'

        // Derive friendly display name if customized email
        if (email && !email.includes('admin@') && !email.includes('cashier')) {
          name = email.split('@')[0].replace(/[._-]/g, ' ')
          name = name.charAt(0).toUpperCase() + name.slice(1)
        }

        const user: AuthUser = {
          id: `usr-${Date.now()}`,
          name,
          email,
          role,
          authProvider: 'local',
        }

        set({ isAuthenticated: true, currentUser: user })
        return true
      },

      switchRole: (role) => {
        const current = get().currentUser
        let email = current?.email || 'staff@alanmenswear.com'
        let name = current?.name || 'Staff'

        if (current?.authProvider === 'local') {
          if (role === 'Admin') {
            name = 'Store Admin'
            email = 'admin@alanmenswear.com'
          } else if (role === 'Cashier 1') {
            name = 'Cashier 1 (Terminal A)'
            email = 'cashier1@alanmenswear.com'
          } else if (role === 'Cashier 2') {
            name = 'Cashier 2 (Terminal B)'
            email = 'cashier2@alanmenswear.com'
          }
        }

        set({
          currentUser: {
            id: current?.id || `usr-${Date.now()}`,
            name,
            email,
            avatar: current?.avatar,
            role,
            authProvider: current?.authProvider || 'local',
          },
        })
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
              const googleUser: AuthUser = {
                id: result.user.id,
                name: result.user.name,
                email: result.user.email,
                avatar: result.user.avatar,
                role: result.user.role || 'Admin',
                authProvider: 'google',
              }
              set({ isAuthenticated: true, currentUser: googleUser })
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
            error: 'Google Web Client ID is not configured (VITE_GOOGLE_CLIENT_ID). Use role login or configure .env.',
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
                      const userRes = await fetch(
                        'https://www.googleapis.com/oauth2/v3/userinfo',
                        {
                          headers: {
                            Authorization: `Bearer ${tokenResponse.access_token}`,
                          },
                        }
                      )
                      const profile = await userRes.json()
                      if (profile.email) {
                        const user: AuthUser = {
                          id: profile.sub,
                          name: profile.name || profile.email.split('@')[0],
                          email: profile.email,
                          avatar: profile.picture,
                          role: 'Admin',
                          authProvider: 'google',
                        }
                        set({ isAuthenticated: true, currentUser: user })
                        resolve({ success: true })
                        return
                      }
                    } catch (e: any) {
                      resolve({
                        success: false,
                        error: e.message || 'Failed to fetch Google profile',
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

          // 3. Fallback: Full page redirect to Google OAuth URL (matching registered http://localhost:5173)
          const redirectUri = 'http://localhost:5173'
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

        // Clear query parameters from address bar to prevent repeated exchanges
        window.history.replaceState({}, document.title, window.location.pathname)

        const isElectron =
          'electronAPI' in window &&
          typeof (window as any).electronAPI.exchangeGoogleCode === 'function'

        if (isElectron) {
          try {
            const result = await (window as any).electronAPI.exchangeGoogleCode(code)
            if (result && result.success && result.user) {
              set({
                isAuthenticated: true,
                currentUser: {
                  id: result.user.id,
                  name: result.user.name,
                  email: result.user.email,
                  avatar: result.user.avatar,
                  role: result.user.role || 'Admin',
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
        set({ isAuthenticated: false, currentUser: null })
      },
    }),
    {
      name: 'sis-qube-auth-storage-v2',
      onRehydrateStorage: () => (state) => {
        if (state?.currentUser?.email?.includes('sisqube.com')) {
          state.currentUser.email = state.currentUser.email.replace('sisqube.com', 'alanmenswear.com')
        }
      },
    }
  )
)
