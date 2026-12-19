import { getPosAuthSecret } from './config.ts'
import { generateId, hashIp, verifySessionToken } from './crypto.ts'
import { getSql } from './db.ts'
import type { ApiRequest, ApiResponse } from './http.ts'

export interface AuthenticatedStaff {
  id: string
  name: string
  username: string
  role: string
  email: string
  isAdmin: boolean
}

export function isAdminRole(role?: string | null): boolean {
  return String(role || '').toLowerCase().includes('admin')
}

export async function authenticateRequest(req: ApiRequest): Promise<AuthenticatedStaff | null> {
  const authHeader = req.headers['authorization']
  const headerStr = Array.isArray(authHeader) ? authHeader[0] : authHeader
  if (!headerStr || !headerStr.startsWith('Bearer ')) {
    return null
  }

  const token = headerStr.slice(7).trim()
  const verified = verifySessionToken(token, getPosAuthSecret())
  if (!verified.valid || !verified.payload) {
    return null
  }

  try {
    const sql = getSql()
    const rows = await sql`
      SELECT id, name, username, role, email, status
      FROM staff
      WHERE id = ${verified.payload.sub}
      LIMIT 1;
    `
    const staffRow = rows[0]
    if (!staffRow || String(staffRow.status).toLowerCase() !== 'active') {
      return null
    }

    return {
      id: staffRow.id,
      name: staffRow.name,
      username: staffRow.username,
      role: staffRow.role,
      email: staffRow.email || '',
      isAdmin: isAdminRole(staffRow.role),
    }
  } catch {
    return null
  }
}

export async function requireStaffAuth(
  req: ApiRequest,
  res: ApiResponse,
  options: { adminOnly?: boolean } = {}
): Promise<AuthenticatedStaff | null> {
  const staff = await authenticateRequest(req)
  if (!staff) {
    res.json(401, {
      success: false,
      errorCode: 'UNAUTHORIZED',
      error: 'Valid server session authentication required.',
    })
    return null
  }

  if (options.adminOnly && !staff.isAdmin) {
    try {
      const sql = getSql()
      await sql`
        INSERT INTO reward_audit_logs (id, event_type, severity, actor_type, actor_id, actor_name, ip_hash, details)
        VALUES (
          ${generateId('aud')},
          'AUTH_DENIED',
          'warning',
          'cashier',
          ${staff.id},
          ${staff.name},
          ${hashIp(req.ip)},
          ${JSON.stringify({ path: req.path, method: req.method, role: staff.role })}
        );
      `
    } catch {
      // Best-effort audit log
    }

    res.json(403, {
      success: false,
      errorCode: 'FORBIDDEN',
      error: 'Administrator authorization required for this action.',
    })
    return null
  }

  return staff
}
