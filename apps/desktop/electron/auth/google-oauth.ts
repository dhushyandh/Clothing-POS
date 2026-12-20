import { BrowserWindow, shell } from 'electron'
import http from 'node:http'
import crypto from 'node:crypto'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Robust .env parser for Node / Electron runtime (ES module compatible)
function loadEnvFiles() {
  const candidates = [
    path.join(process.cwd(), '.env'),
    path.join(process.cwd(), 'apps', 'desktop', '.env'),
    path.resolve(process.cwd(), '..', '.env'),
    path.resolve(__dirname, '../../.env'),
    path.resolve(__dirname, '../../../.env'),
    path.resolve(__dirname, '../.env'),
  ]

  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, 'utf-8')
        for (const line of content.split(/\r?\n/)) {
          const trimmed = line.trim()
          if (!trimmed || trimmed.startsWith('#')) continue
          const eqIdx = trimmed.indexOf('=')
          if (eqIdx > 0) {
            const key = trimmed.slice(0, eqIdx).trim()
            let val = trimmed.slice(eqIdx + 1).trim()
            if (
              (val.startsWith('"') && val.endsWith('"')) ||
              (val.startsWith("'") && val.endsWith("'"))
            ) {
              val = val.slice(1, -1)
            }
            if (key && !process.env[key]) {
              process.env[key] = val
            }
          }
        }
      }
    } catch (_) {}
  }
}

loadEnvFiles()

// Dedicated Google OAuth Desktop App Client ID for Electron POS
// Desktop app clients in Google Cloud Console permit dynamic ephemeral loopback ports on 127.0.0.1
export const DESKTOP_CLIENT_ID =
  process.env.GOOGLE_CLIENT_DESKTOP ||
  process.env.GOOGLE_DESKTOP_CLIENT_ID ||
  process.env.VITE_GOOGLE_CLIENT_DESKTOP ||
  process.env.VITE_GOOGLE_DESKTOP_CLIENT_ID ||
  ''

// Optional desktop client secret (only included if configured in .env; never hardcode secrets)
export const DESKTOP_CLIENT_SECRET =
  process.env.GOOGLE_DESKTOP_CLIENT_SECRET ||
  process.env.GOOGLE_CLIENT_DESKTOP_SECRET ||
  process.env.VITE_GOOGLE_CLIENT_DESKTOP_SECRET ||
  process.env.VITE_GOOGLE_DESKTOP_CLIENT_SECRET ||
  ''

export interface GoogleAuthResult {
  success: boolean
  accessToken?: string
  user?: {
    id: string
    name: string
    email: string
    avatar?: string
    role: 'Admin' | 'Cashier 1' | 'Cashier 2'
    authProvider: 'google'
    emailVerified?: boolean
  }
  error?: string
}

// Active singleton state to prevent duplicate/concurrent server listeners
let activeServer: http.Server | null = null
let activeTimeoutTimer: NodeJS.Timeout | null = null
let activeCancelHandler: (() => void) | null = null

/**
 * Generates an RFC 7636 PKCE code verifier and code challenge (S256)
 */
function generatePKCE() {
  // 32 cryptographically random bytes base64url-encoded produces a 43-character string
  const codeVerifier = crypto.randomBytes(32).toString('base64url')
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url')
  return { codeVerifier, codeChallenge }
}

/**
 * Generates a cryptographically random state parameter for CSRF mitigation
 */
function generateState() {
  return crypto.randomBytes(32).toString('hex')
}

/**
 * Builds the HTML response presented to the user in their default system browser
 */
function renderBrowserHtml(isSuccess: boolean, message: string, title: string): string {
  const accentColor = isSuccess ? '#12833C' : '#E11D48'
  const iconSymbol = isSuccess ? '✓' : '✕'
  const subtitle = isSuccess
    ? 'Your credentials have been securely verified. You may now close this browser tab and return to the POS application.'
    : message || 'The authentication process was cancelled or encountered an error. Please return to the POS application.'

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} — ALAN POS</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background: #0D1117;
      color: #F8FAFC;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      text-align: center;
    }
    .card {
      background: rgba(22, 29, 38, 0.95);
      border: 1px solid rgba(201, 164, 90, 0.35);
      border-radius: 24px;
      padding: 48px 36px;
      max-width: 460px;
      width: 100%;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7);
      backdrop-filter: blur(16px);
    }
    .icon-box {
      width: 68px;
      height: 68px;
      border-radius: 50%;
      background: rgba(201, 164, 90, 0.12);
      border: 2px solid ${accentColor};
      color: ${accentColor};
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 32px;
      font-weight: 800;
      margin-bottom: 20px;
    }
    .brand-pill {
      display: inline-block;
      background: #C9A45A;
      color: #0D1117;
      font-size: 10px;
      font-weight: 900;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      padding: 4px 12px;
      border-radius: 9999px;
      margin-bottom: 16px;
    }
    h1 {
      margin: 0 0 12px;
      font-size: 22px;
      font-weight: 800;
      color: #FFFFFF;
      letter-spacing: -0.3px;
    }
    p {
      margin: 0 0 24px;
      font-size: 13.5px;
      line-height: 1.6;
      color: #A3C2BC;
    }
    .footer-note {
      font-size: 11px;
      color: #6C8E88;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      padding-top: 18px;
      font-family: ui-monospace, monospace;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon-box">${iconSymbol}</div>
    <br>
    <div class="brand-pill">ALAN POS</div>
    <h1>${title}</h1>
    <p>${subtitle}</p>
    <div class="footer-note">Single Store Edition • Windows Terminal 01</div>
  </div>
  <script>
    if (${isSuccess}) {
      setTimeout(function() {
        try { window.close(); } catch(e) {}
      }, 2500);
    }
  </script>
</body>
</html>`
}

/**
 * Securely exchanges the authorization code + PKCE code_verifier for tokens and queries user info.
 * Never logs sensitive credentials, tokens, or codes.
 */
export async function exchangeGoogleCodeWithPKCE(
  code: string,
  codeVerifier: string,
  redirectUri: string
): Promise<GoogleAuthResult> {
  try {
    const postBody = new URLSearchParams({
      code,
      client_id: DESKTOP_CLIENT_ID,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
      code_verifier: codeVerifier,
    })

    // If desktop client secret is explicitly present, include it (otherwise omitted for public desktop PKCE clients)
    if (DESKTOP_CLIENT_SECRET) {
      postBody.append('client_secret', DESKTOP_CLIENT_SECRET)
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: postBody,
    })

    const tokenData = await tokenRes.json()

    if (!tokenRes.ok || tokenData.error) {
      return {
        success: false,
        error: tokenData.error_description || tokenData.error || 'Token exchange failed',
      }
    }

    // Retrieve user profile using the access token
    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
    })

    const userInfo = await userRes.json()

    if (!userRes.ok || !userInfo.email) {
      return {
        success: false,
        error: 'Failed to retrieve profile from Google',
      }
    }

    // Role assignment based on email prefix / store role conventions, defaulting to Admin
    let role: 'Admin' | 'Cashier 1' | 'Cashier 2' = 'Admin'
    const emailLower = (userInfo.email || '').toLowerCase()
    if (emailLower.includes('cashier1') || emailLower.includes('pos1')) {
      role = 'Cashier 1'
    } else if (emailLower.includes('cashier2') || emailLower.includes('pos2')) {
      role = 'Cashier 2'
    } else if (emailLower.includes('cashier')) {
      role = 'Cashier 1'
    } else {
      role = 'Admin'
    }

    return {
      success: true,
      accessToken: tokenData.access_token,
      user: {
        id: userInfo.sub,
        name: userInfo.name || userInfo.email.split('@')[0],
        email: userInfo.email,
        avatar: userInfo.picture,
        role,
        authProvider: 'google',
        emailVerified: userInfo.email_verified,
      },
    }
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Google token exchange error (Network unreachable)',
    }
  }
}

/**
 * Legacy compatibility export for direct code exchange
 */
export async function exchangeGoogleCode(code: string): Promise<GoogleAuthResult> {
  return exchangeGoogleCodeWithPKCE(code, '', 'http://localhost:5173')
}

/**
 * Initiates RFC 8252-compliant Google OAuth 2.0 flow for desktop applications:
 * 1. Generates PKCE code_verifier + code_challenge and cryptographic state.
 * 2. Launches a temporary loopback HTTP listener on 127.0.0.1 on a dynamic ephemeral port.
 * 3. Opens the system default browser (Chrome, Edge) using shell.openExternal().
 * 4. Captures the authorization code from the loopback redirect.
 * 5. Returns a styled confirmation page to the browser and brings the Electron window to front.
 * 6. Exchanges the code with PKCE verifier, establishes session, and safely tears down the listener.
 */
export async function startGoogleOAuthFlow(
  parentWin?: BrowserWindow | null
): Promise<GoogleAuthResult> {
  if (!DESKTOP_CLIENT_ID) {
    return {
      success: false,
      error: 'Google OAuth Desktop Client ID is not configured in .env (GOOGLE_CLIENT_DESKTOP).',
    }
  }

  // 1. Clean up any previous dangling listeners or timeouts
  cancelGoogleOAuthFlow()

  return new Promise<GoogleAuthResult>((resolve) => {
    let isCompleted = false

    const cleanup = () => {
      if (activeTimeoutTimer) {
        clearTimeout(activeTimeoutTimer)
        activeTimeoutTimer = null
      }
      if (activeServer) {
        try {
          activeServer.close()
        } catch (_) {}
        activeServer = null
      }
      activeCancelHandler = null
    }

    activeCancelHandler = () => {
      if (!isCompleted) {
        isCompleted = true
        cleanup()
        resolve({
          success: false,
          error: 'Sign-in was cancelled by the user.',
        })
      }
    }

    // 2. Generate PKCE & State
    const { codeVerifier, codeChallenge } = generatePKCE()
    const state = generateState()

    // Persistent port and redirect URI bound to this specific listener
    let assignedPort = 0
    let assignedRedirectUri = ''

    // 3. Create Loopback HTTP Server on 127.0.0.1 (Dynamic ephemeral port)
    const server = http.createServer(async (req, res) => {
      if (!req.url) {
        res.writeHead(400)
        res.end('Bad Request')
        return
      }

      const reqUrl = new URL(req.url, `http://127.0.0.1`)

      // Only handle the OAuth callback path
      if (reqUrl.pathname !== '/callback') {
        res.writeHead(404, { 'Content-Type': 'text/plain' })
        res.end('Not Found')
        return
      }

      const returnedState = reqUrl.searchParams.get('state')
      const code = reqUrl.searchParams.get('code')
      const error = reqUrl.searchParams.get('error')

      // A. Verify CSRF State Parameter
      if (!returnedState || returnedState !== state) {
        res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end(
          renderBrowserHtml(
            false,
            'Security validation failed (State mismatch / CSRF detected). Please try signing in again.',
            'Security Verification Failed'
          )
        )

        if (!isCompleted) {
          isCompleted = true
          cleanup()
          resolve({
            success: false,
            error: 'Security error: OAuth state verification failed.',
          })
        }
        return
      }

      // B. Handle User Denial / Cancellation in Browser
      if (error) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end(
          renderBrowserHtml(
            false,
            `Sign-in was cancelled or access was denied (${error}).`,
            'Sign-In Cancelled'
          )
        )

        if (!isCompleted) {
          isCompleted = true
          cleanup()
          resolve({
            success: false,
            error: `Google sign-in was denied: ${error}`,
          })
        }
        return
      }

      // C. Process Valid Authorization Code
      if (code) {
        // Send success page to browser immediately so user gets instant visual confirmation
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end(
          renderBrowserHtml(
            true,
            'Credentials verified successfully. You may close this tab.',
            'Authentication Successful'
          )
        )

        // Bring the Electron POS application window back to the foreground
        if (parentWin && !parentWin.isDestroyed()) {
          try {
            if (parentWin.isMinimized()) parentWin.restore()
            parentWin.show()
            parentWin.focus()
            if (process.platform === 'win32') {
              parentWin.flashFrame(true)
            }
          } catch (_) {}
        }

        if (!isCompleted) {
          isCompleted = true
          // Use the exact redirectUri generated upon server listening
          const redirectUri = assignedRedirectUri || `http://127.0.0.1:${assignedPort}/callback`

          cleanup()

          // Exchange authorization code with PKCE verification
          const authResult = await exchangeGoogleCodeWithPKCE(code, codeVerifier, redirectUri)
          resolve(authResult)
        }
        return
      }

      // Fallback for missing parameters
      res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' })
      res.end(renderBrowserHtml(false, 'No authorization code was provided.', 'Invalid Response'))
    })

    // Listen on dynamic ephemeral port on 127.0.0.1
    server.listen(0, '127.0.0.1', () => {
      activeServer = server
      const address = server.address()
      assignedPort = (address as any)?.port

      if (!assignedPort) {
        cleanup()
        resolve({
          success: false,
          error: 'Failed to bind local loopback port for authentication.',
        })
        return
      }

      assignedRedirectUri = `http://127.0.0.1:${assignedPort}/callback`

      // 4. Construct RFC 7636 Authorization URL using the dedicated Desktop client
      const authUrl =
        'https://accounts.google.com/o/oauth2/v2/auth?' +
        new URLSearchParams({
          client_id: DESKTOP_CLIENT_ID,
          redirect_uri: assignedRedirectUri,
          response_type: 'code',
          scope: 'openid email profile',
          code_challenge: codeChallenge,
          code_challenge_method: 'S256',
          state: state,
          access_type: 'offline',
          prompt: 'select_account',
        }).toString()

      // 5. Open the Windows Default Browser (Chrome, Edge, etc.)
      shell
        .openExternal(authUrl)
        .then(() => {
          // Set a 120-second timeout to prevent dangling servers if user closes browser
          activeTimeoutTimer = setTimeout(() => {
            if (!isCompleted) {
              isCompleted = true
              cleanup()
              resolve({
                success: false,
                error: 'Authentication timed out. Please try signing in again.',
              })
            }
          }, 120000)
        })
        .catch((openErr) => {
          cleanup()
          resolve({
            success: false,
            error: openErr.message || 'Failed to open system browser for authentication.',
          })
        })
    })

    server.on('error', (serverErr) => {
      cleanup()
      resolve({
        success: false,
        error: `Local loopback error: ${serverErr.message}`,
      })
    })
  })
}

/**
 * Manually cancels any in-flight Google OAuth loopback listener and cleans up resources
 */
export function cancelGoogleOAuthFlow() {
  if (activeCancelHandler) {
    activeCancelHandler()
  }
}
