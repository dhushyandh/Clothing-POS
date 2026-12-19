import { getPosAuthSecret } from '../config.ts'
import { hashPassword, signSessionToken, verifyPassword } from '../crypto.ts'
import { getSql } from '../db.ts'
import type { ApiRequest, ApiResponse } from '../http.ts'
import { authenticateRequest, requireStaffAuth } from '../auth.ts'
import { checkRateLimit } from '../rateLimit.ts'

export async function handleLogin(req: ApiRequest, res: ApiResponse) {
  const rl = await checkRateLimit(`login:${req.ip}`, 20, 60)
  if (!rl.allowed) {
    return res.json(429, { success: false, error: 'Too many login attempts. Try again in a minute.' })
  }

  const identifier = String(req.body?.email || req.body?.username || '').trim().toLowerCase()
  const password = String(req.body?.password || '')
  const pin = String(req.body?.pin || '')
  const secretInput = password || pin

  if (!identifier || !secretInput) {
    return res.json(400, { success: false, error: 'Email/username and password or PIN are required.' })
  }

  const sql = getSql()
  const rows = await sql`
    SELECT id, name, username, role, title, phone, email, status, password_hash, pin_hash
    FROM staff
    WHERE LOWER(email) = ${identifier} OR LOWER(username) = ${identifier}
    LIMIT 1;
  `

  const staff = rows[0]
  if (!staff) {
    return res.json(401, { success: false, error: 'Invalid staff credentials.' })
  }

  if (String(staff.status).toLowerCase() !== 'active') {
    return res.json(403, { success: false, error: 'This staff account is inactive.' })
  }

  const passOk = verifyPassword(secretInput, staff.password_hash)
  const pinOk = verifyPassword(secretInput, staff.pin_hash)

  if (!passOk && !pinOk) {
    return res.json(401, { success: false, error: 'Invalid staff password or PIN.' })
  }

  await sql`
    UPDATE staff
    SET last_sign_in = ${new Date().toLocaleString('en-IN')},
        today_checked_in = TRUE
    WHERE id = ${staff.id};
  `

  const token = signSessionToken(
    { id: staff.id, role: staff.role, name: staff.name },
    getPosAuthSecret()
  )

  return res.json(200, {
    success: true,
    token,
    user: {
      id: staff.id,
      name: staff.name,
      username: staff.username,
      email: staff.email || `${staff.username}@alanmenswear.com`,
      role: staff.role,
      title: staff.title,
      authProvider: 'local',
    },
  })
}

export async function handleGoogleAuth(req: ApiRequest, res: ApiResponse) {
  const accessToken = String(req.body?.accessToken || '').trim()
  if (!accessToken) {
    return res.json(400, { success: false, error: 'Google access token is required.' })
  }

  // Verify Google access token directly with Google userinfo endpoint on the backend
  let profile: any = null
  try {
    const googleRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
    if (!googleRes.ok) {
      return res.json(401, { success: false, error: 'Google token verification failed.' })
    }
    profile = await googleRes.json()
  } catch {
    return res.json(502, { success: false, error: 'Unable to reach Google authentication servers.' })
  }

  if (!profile?.email) {
    return res.json(401, { success: false, error: 'Google account email not verified.' })
  }

  const emailLower = String(profile.email).toLowerCase()
  const sql = getSql()
  const existing = await sql`
    SELECT id, name, username, role, email, status
    FROM staff
    WHERE LOWER(email) = ${emailLower}
    LIMIT 1;
  `

  let staffRow = existing[0]
  if (!staffRow) {
    // Match or assign default Admin/Cashier role server-side based on staff conventions
    let role: 'Admin' | 'Cashier 1' | 'Cashier 2' = 'Admin'
    if (emailLower.includes('cashier1') || emailLower.includes('pos1')) role = 'Cashier 1'
    else if (emailLower.includes('cashier2') || emailLower.includes('pos2')) role = 'Cashier 2'
    else if (emailLower.includes('cashier')) role = 'Cashier 1'

    const username = emailLower.split('@')[0].replace(/[^a-z0-9_.-]/g, '').slice(0, 48)
    const id = `staff-google-${Date.now()}`
    const displayName = profile.name || username

    const inserted = await sql`
      INSERT INTO staff (id, name, username, role, title, email, status, today_checked_in, password_hash, pin_hash)
      VALUES (
        ${id},
        ${displayName},
        ${username},
        ${role},
        ${role === 'Admin' ? 'Store Administrator' : 'POS Cashier'},
        ${emailLower},
        'Active',
        TRUE,
        ${hashPassword(cryptoRandomFallback())},
        ${hashPassword(cryptoRandomFallback())}
      )
      ON CONFLICT (username) DO UPDATE SET
        email = EXCLUDED.email,
        last_sign_in = ${new Date().toLocaleString('en-IN')}
      RETURNING id, name, username, role, email, status;
    `
    staffRow = inserted[0]
  }

  if (String(staffRow.status).toLowerCase() !== 'active') {
    return res.json(403, { success: false, error: 'Staff profile is deactivated.' })
  }

  const token = signSessionToken(
    { id: staffRow.id, role: staffRow.role, name: staffRow.name },
    getPosAuthSecret()
  )

  return res.json(200, {
    success: true,
    token,
    user: {
      id: staffRow.id,
      name: staffRow.name,
      email: staffRow.email,
      avatar: profile.picture,
      role: staffRow.role,
      authProvider: 'google',
    },
  })
}

function cryptoRandomFallback() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export async function handleSessionCheck(req: ApiRequest, res: ApiResponse) {
  const staff = await authenticateRequest(req)
  if (!staff) {
    return res.json(401, { success: false, authenticated: false })
  }
  return res.json(200, {
    success: true,
    authenticated: true,
    user: staff,
  })
}

export async function handleUpdateStaffCredential(req: ApiRequest, res: ApiResponse) {
  const admin = await requireStaffAuth(req, res, { adminOnly: true })
  if (!admin) return

  const targetId = String(req.body?.staffId || admin.id)
  const newPassword = String(req.body?.password || '')
  const newPin = String(req.body?.pin || '')

  if (!newPassword && !newPin) {
    return res.json(400, { success: false, error: 'Provide password or PIN to update.' })
  }
  if (newPassword && newPassword.length < 4) {
    return res.json(400, { success: false, error: 'Password must be at least 4 characters.' })
  }

  const sql = getSql()
  if (newPassword) {
    await sql`UPDATE staff SET password_hash = ${hashPassword(newPassword)} WHERE id = ${targetId};`
  }
  if (newPin) {
    await sql`UPDATE staff SET pin_hash = ${hashPassword(newPin)} WHERE id = ${targetId};`
  }

  return res.json(200, { success: true, message: 'Credentials updated securely.' })
}
