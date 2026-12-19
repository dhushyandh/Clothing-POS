import { Pool, neon } from '@neondatabase/serverless'
import { getDatabaseUrl } from './config.ts'

let cachedPool: Pool | null = null
let cachedPoolUrl = ''

export function getPool(): Pool {
  const url = getDatabaseUrl()
  if (!cachedPool || cachedPoolUrl !== url) {
    cachedPool = new Pool({ connectionString: url })
    cachedPoolUrl = url
  }
  return cachedPool
}

export function getSql() {
  return neon(getDatabaseUrl())
}

/**
 * Executes an interactive PostgreSQL ACID transaction with automatic ROLLBACK on error.
 */
export async function withTransaction<T>(
  fn: (client: { query: (text: string, params?: any[]) => Promise<{ rows: any[]; rowCount: number }> }) => Promise<T>
): Promise<T> {
  const pool = getPool()
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await fn(client)
    await client.query('COMMIT')
    return result
  } catch (err) {
    try {
      await client.query('ROLLBACK')
    } catch {
      // Ignore rollback errors after broken connection
    }
    throw err
  } finally {
    client.release()
  }
}
