import crypto from 'node:crypto'

export interface DynamicQrPayload {
  v: 1
  rid: string
  jti: string
  iat: number
  exp: number
}

export interface SessionTokenPayload {
  v: 1
  sub: string
  role: string
  name: string
  iat: number
  exp: number
}

export function generateId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`
}

/**
 * Generates a high-entropy CSPRNG claim token (192 bits).
 */
export function generateSecureClaimToken(): string {
  return crypto.randomBytes(24).toString('base64url')
}

/**
 * Generates a cryptographically random, unambiguous 6-character exclusive coupon code (ALAN-XXXXXX).
 */
export function generateExclusiveCouponCode(): string {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
  const bytes = crypto.randomBytes(6)
  let suffix = ''
  for (let i = 0; i < 6; i++) {
    suffix += alphabet[bytes[i] % alphabet.length]
  }
  return `ALAN-${suffix}`
}

/**
 * Normalizes a manual public/exclusive coupon code or full ALAN coupon link (`?coupon=...`) to trimmed uppercase.
 */
export function normalizeCouponCode(raw?: string | null): string {
  let value = String(raw || '').trim()
  if (/^https?:\/\//i.test(value) || /[?&](?:coupon|code)=/i.test(value)) {
    try {
      const parsed = new URL(value.startsWith('http') ? value : `https://alan.local/?${value.replace(/^[/?]+/, '')}`)
      const fromParam = parsed.searchParams.get('coupon') || parsed.searchParams.get('code')
      if (fromParam) {
        value = fromParam
      }
    } catch {
      const m = value.match(/[?&](?:coupon|code)=([^&#]+)/i)
      if (m?.[1]) {
        value = decodeURIComponent(m[1])
      }
    }
  }
  return value
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export function hashIp(ip: string): string {
  return crypto.createHash('sha256').update(`alan-ip:${ip}`).digest('hex').slice(0, 24)
}

export function normalizePhone(phone?: string | null): string {
  if (!phone) return ''
  const digits = String(phone).replace(/\D/g, '')
  if (digits.length > 10) {
    return digits.slice(-10)
  }
  return digits
}

export function maskPhone(phone?: string | null): string {
  const norm = normalizePhone(phone)
  if (!norm) return 'Not Provided'
  if (norm.length <= 4) return `••••${norm}`
  return `••••••${norm.slice(-4)}`
}

export function normalizeInstagramHandle(handle?: string | null): string {
  if (!handle) return ''
  return String(handle).trim().replace(/^@+/, '').toLowerCase()
}

export function hashPassword(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex')
  return `scrypt:${salt}:${derived}`
}

export function verifyPassword(secret: string, storedHash?: string | null): boolean {
  if (!secret || !storedHash || !storedHash.startsWith('scrypt:')) return false
  const parts = storedHash.split(':')
  if (parts.length !== 3) return false
  const [, salt, hexDigest] = parts
  const expected = Buffer.from(hexDigest, 'hex')
  const actual = crypto.scryptSync(secret, salt, 64)
  if (expected.length !== actual.length) return false
  return crypto.timingSafeEqual(expected, actual)
}

function hmacSign(data: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(data).digest('base64url')
}

function constantTimeCompareStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

/**
 * Mints a short-lived (60s) opaque dynamic QR token containing ONLY rewardId + jti + iat/exp.
 * Never embeds PII, phone numbers, discount percentages, or claim tokens.
 */
export function signDynamicQrToken(
  rewardId: string,
  signingSecret: string,
  nowUnix = Math.floor(Date.now() / 1000),
  ttlSeconds = 60
): { qrToken: string; payload: DynamicQrPayload } {
  const payload: DynamicQrPayload = {
    v: 1,
    rid: rewardId,
    jti: crypto.randomBytes(8).toString('hex'),
    iat: nowUnix,
    exp: nowUnix + ttlSeconds,
  }
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const signature = hmacSign(`ALN1.${encodedPayload}`, signingSecret)
  return {
    qrToken: `ALN1.${encodedPayload}.${signature}`,
    payload,
  }
}

export function verifyDynamicQrToken(
  token: string,
  signingSecret: string,
  nowUnix = Math.floor(Date.now() / 1000)
): {
  valid: boolean
  reason?: 'malformed' | 'invalid_signature' | 'expired'
  payload?: DynamicQrPayload
  suspectedRewardId?: string
} {
  if (!token || typeof token !== 'string') {
    return { valid: false, reason: 'malformed' }
  }
  const trimmed = token.trim()
  const parts = trimmed.split('.')
  if (parts.length !== 3 || parts[0] !== 'ALN1') {
    return { valid: false, reason: 'malformed' }
  }

  const [, encodedPayload, providedSig] = parts
  if (!encodedPayload || !providedSig) {
    return { valid: false, reason: 'malformed' }
  }

  const expectedSig = hmacSign(`ALN1.${encodedPayload}`, signingSecret)
  if (!constantTimeCompareStr(providedSig, expectedSig)) {
    let suspectedRewardId: string | undefined
    try {
      const decoded = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'))
      if (typeof decoded?.rid === 'string') suspectedRewardId = decoded.rid
    } catch {
      // ignore decode error on tampered token
    }
    return { valid: false, reason: 'invalid_signature', suspectedRewardId }
  }

  try {
    const json = Buffer.from(encodedPayload, 'base64url').toString('utf8')
    const parsed = JSON.parse(json) as DynamicQrPayload
    if (
      parsed.v !== 1 ||
      typeof parsed.rid !== 'string' ||
      typeof parsed.jti !== 'string' ||
      typeof parsed.iat !== 'number' ||
      typeof parsed.exp !== 'number'
    ) {
      return { valid: false, reason: 'malformed' }
    }

    // Strict short-lived lifetime enforcement (max 90s TTL to cover clock skew + 60s window)
    if (parsed.exp - parsed.iat > 95 || parsed.exp < nowUnix || parsed.iat > nowUnix + 15) {
      return { valid: false, reason: 'expired', payload: parsed }
    }

    return { valid: true, payload: parsed }
  } catch {
    return { valid: false, reason: 'malformed' }
  }
}

export function signSessionToken(
  user: { id: string; role: string; name: string },
  authSecret: string,
  ttlSeconds = 43200
): string {
  const now = Math.floor(Date.now() / 1000)
  const payload: SessionTokenPayload = {
    v: 1,
    sub: user.id,
    role: user.role,
    name: user.name,
    iat: now,
    exp: now + ttlSeconds,
  }
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const sig = hmacSign(`ALNSESS.${encoded}`, authSecret)
  return `ALNSESS.${encoded}.${sig}`
}

export function verifySessionToken(
  token: string,
  authSecret: string,
  nowUnix = Math.floor(Date.now() / 1000)
): { valid: boolean; payload?: SessionTokenPayload } {
  if (!token || typeof token !== 'string') return { valid: false }
  const parts = token.trim().split('.')
  if (parts.length !== 3 || parts[0] !== 'ALNSESS') return { valid: false }

  const expectedSig = hmacSign(`ALNSESS.${parts[1]}`, authSecret)
  if (!constantTimeCompareStr(parts[2], expectedSig)) return { valid: false }

  try {
    const parsed = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as SessionTokenPayload
    if (!parsed.sub || typeof parsed.exp !== 'number' || parsed.exp < nowUnix) {
      return { valid: false }
    }
    return { valid: true, payload: parsed }
  } catch {
    return { valid: false }
  }
}
