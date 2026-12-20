import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { neon } from '@neondatabase/serverless'

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL.trim()
  for (const candidate of ['.env', 'apps/desktop/.env']) {
    const abs = path.resolve(process.cwd(), candidate)
    if (fs.existsSync(abs)) {
      const content = fs.readFileSync(abs, 'utf8')
      const m = content.match(/^DATABASE_URL=["']?([^"'\r\n]+)["']?/m)
      if (m?.[1]) return m[1].trim()
    }
  }
  return ''
}

function hashSecretValue(secret) {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex')
  return `scrypt:${salt}:${derived}`
}

async function runMigration() {
  const dbUrl = loadDatabaseUrl()
  if (!dbUrl) {
    console.error('ERROR: DATABASE_URL is not configured in environment or .env')
    process.exit(1)
  }

  const migrationsDir = path.resolve(process.cwd(), 'migrations')
  const migrationFiles = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort()

  const sql = neon(dbUrl)

  for (const fileName of migrationFiles) {
    const sqlContent = fs.readFileSync(path.join(migrationsDir, fileName), 'utf8')
    console.log(`Running migration ${fileName} against Neon PostgreSQL...`)

    const cleaned = sqlContent
      .replace(/^--.*$/gm, '')
      .replace(/\bBEGIN\s*;/gi, '')
      .replace(/\bCOMMIT\s*;/gi, '')

    const statements = cleaned
      .split(/;\s*\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)

    for (const stmt of statements) {
      await sql.query(stmt)
    }
    console.log(`✓ Executed ${statements.length} DDL statements from ${fileName}.`)
  }

  // Ensure staff records have initial salted scrypt password/PIN hashes if unset
  const defaultAdminPass = process.env.ALAN_DEFAULT_ADMIN_PASSWORD || 'alan2026'
  const defaultCashierPass = process.env.ALAN_DEFAULT_CASHIER_PASSWORD || 'cashier2026'
  const defaultAdminPin = process.env.ALAN_DEFAULT_ADMIN_PIN || '1234'
  const defaultCashierPin = process.env.ALAN_DEFAULT_CASHIER_PIN || '0000'

  const existingStaff = await sql`SELECT id, username, role, password_hash, pin_hash FROM staff;`

  if (existingStaff.length === 0) {
    const seedStaff = [
      {
        id: 'staff-1',
        name: 'Store Admin',
        username: 'admin',
        role: 'Admin',
        title: 'Store Administrator',
        phone: '9840011000',
        email: 'admin@alanmenswear.com',
        pass: defaultAdminPass,
        pin: defaultAdminPin,
      },
      {
        id: 'staff-2',
        name: 'Cashier 1',
        username: 'cashier1',
        role: 'Cashier 1',
        title: 'POS Cashier',
        phone: '9840022000',
        email: 'cashier1@alanmenswear.com',
        pass: defaultCashierPass,
        pin: defaultCashierPin,
      },
      {
        id: 'staff-3',
        name: 'Cashier 2',
        username: 'cashier2',
        role: 'Cashier 2',
        title: 'POS Cashier',
        phone: '9840033000',
        email: 'cashier2@alanmenswear.com',
        pass: defaultCashierPass,
        pin: defaultCashierPin,
      },
    ]

    for (const st of seedStaff) {
      await sql`
        INSERT INTO staff (id, name, username, role, title, phone, email, status, today_checked_in, password_hash, pin_hash)
        VALUES (${st.id}, ${st.name}, ${st.username}, ${st.role}, ${st.title}, ${st.phone}, ${st.email}, 'Active', TRUE, ${hashSecretValue(st.pass)}, ${hashSecretValue(st.pin)})
        ON CONFLICT (id) DO NOTHING;
      `
    }
    console.log('✓ Seeded default ALAN staff records with salted scrypt credential hashes.')
  } else {
    for (const st of existingStaff) {
      const isAdmin = String(st.role || '').toLowerCase().includes('admin')
      if (!st.password_hash || !st.pin_hash) {
        await sql`
          UPDATE staff
          SET password_hash = COALESCE(password_hash, ${hashSecretValue(isAdmin ? defaultAdminPass : defaultCashierPass)}),
              pin_hash = COALESCE(pin_hash, ${hashSecretValue(isAdmin ? defaultAdminPin : defaultCashierPin)})
          WHERE id = ${st.id};
        `
      }
    }
    console.log(`✓ Verified credential hashes across ${existingStaff.length} existing staff account(s).`)
  }

  console.log('=== QR Rewards Database Migration Complete ===')
}

runMigration().catch((err) => {
  console.error('Migration failed:', err)
  process.exit(1)
})
