import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const __configDir = path.dirname(fileURLToPath(import.meta.url))
let envLoaded = false

function loadLocalEnvOnce() {
  if (envLoaded) return
  envLoaded = true

  // Never load local .env files on Vercel production/preview where env vars are injected securely
  if (process.env.VERCEL === '1') return

  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), 'apps', 'desktop', '.env'),
    path.resolve(process.cwd(), '..', '.env'),
    path.resolve(process.cwd(), '..', '..', '.env'),
    path.resolve(__configDir, '..', '.env'),
  ]

  for (const filePath of candidates) {
    try {
      if (!fs.existsSync(filePath)) continue
      const content = fs.readFileSync(filePath, 'utf8')
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim()
        if (!line || line.startsWith('#')) continue
        const eqIdx = line.indexOf('=')
        if (eqIdx <= 0) continue
        const key = line.slice(0, eqIdx).trim()
        let val = line.slice(eqIdx + 1).trim()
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
    } catch {
      // Ignore unreadable env files
    }
  }
}

export function getDatabaseUrl(): string {
  loadLocalEnvOnce()
  const url = process.env.DATABASE_URL?.trim() || ''
  if (!url) {
    throw new Error('Server configuration error: DATABASE_URL is not set.')
  }
  return url
}

const g = globalThis as unknown as {
  __alanDevQrSecret?: string
  __alanDevAuthSecret?: string
}

export function getQrSigningSecret(): string {
  loadLocalEnvOnce()
  const configured = process.env.REWARD_QR_SIGNING_SECRET?.trim()
  if (configured && configured.length >= 16) {
    return configured
  }

  if (process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production') {
    if (process.env.VERCEL === '1') {
      throw new Error('Server configuration error: REWARD_QR_SIGNING_SECRET must be set in production.')
    }
  }

  // Ephemeral CSPRNG dev fallback (valid within current runtime process, never hardcoded)
  if (!g.__alanDevQrSecret) {
    // Derive deterministically in dev only from a random buffer so hot reloads within process match
    g.__alanDevQrSecret = crypto.randomBytes(32).toString('hex')
    console.warn('[ALAN Security] Using ephemeral dev REWARD_QR_SIGNING_SECRET. Set REWARD_QR_SIGNING_SECRET in .env for persistent QR tokens across restarts.')
  }
  return g.__alanDevQrSecret
}

export function getPosAuthSecret(): string {
  loadLocalEnvOnce()
  const configured = process.env.POS_AUTH_SECRET?.trim()
  if (configured && configured.length >= 16) {
    return configured
  }

  if (process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production') {
    if (process.env.VERCEL === '1') {
      throw new Error('Server configuration error: POS_AUTH_SECRET must be set in production.')
    }
  }

  if (!g.__alanDevAuthSecret) {
    g.__alanDevAuthSecret = crypto.randomBytes(32).toString('hex')
    console.warn('[ALAN Security] Using ephemeral dev POS_AUTH_SECRET. Set POS_AUTH_SECRET in .env for persistent sessions across restarts.')
  }
  return g.__alanDevAuthSecret
}

export function getPublicAppUrl(reqHost?: string, reqProto?: string): string {
  loadLocalEnvOnce()
  if (process.env.PUBLIC_APP_URL?.trim()) {
    return process.env.PUBLIC_APP_URL.trim().replace(/\/+$/, '')
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
  }
  if (reqHost) {
    const proto = reqProto || (reqHost.includes('localhost') || reqHost.includes('127.0.0.1') ? 'http' : 'https')
    return `${proto}://${reqHost}`
  }
  return 'https://alan-clothing.vercel.app'
}
