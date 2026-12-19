import { neon } from '@neondatabase/serverless'
import fs from 'fs'

// Read DATABASE_URL from .env
const envText = fs.readFileSync('.env', 'utf-8')
const match = envText.match(/DATABASE_URL=["']?([^"'\r\n]+)/)
const dbUrl = match ? match[1] : null

console.log('Connecting to Neon DB:', dbUrl ? dbUrl.replace(/:[^:@]+@/, ':***@') : 'NOT FOUND')

const sql = neon(dbUrl)

async function testConnection() {
  try {
    const result = await sql`SELECT NOW() as current_time, current_database() as db_name, version();`
    console.log('SUCCESS! Connected to Neon PostgreSQL:', result)
    
    // Check if tables already exist
    const tables = await sql`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
      ORDER BY table_name;
    `
    console.log('Existing tables in public schema:', tables.map(t => t.table_name))
  } catch (err) {
    console.error('Connection error:', err)
  }
}

testConnection()
