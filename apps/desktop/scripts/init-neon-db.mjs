import { neon } from '@neondatabase/serverless'
import fs from 'fs'
import path from 'path'

// Read root .env
let dbUrl = null
const candidateEnvPaths = ['.env', '../.env', '../../.env', 'apps/desktop/.env']
for (const p of candidateEnvPaths) {
  if (fs.existsSync(p)) {
    const envText = fs.readFileSync(p, 'utf-8')
    const match = envText.match(/DATABASE_URL=["']?([^"'\r\n]+)/)
    if (match) {
      dbUrl = match[1]
      break
    }
  }
}

if (!dbUrl) {
  console.error('DATABASE_URL not found in .env')
  process.exit(1)
}

const sql = neon(dbUrl)

async function initializeDatabase() {
  console.log('--- Initializing Neon PostgreSQL Database for SIS QUBE POS ---')

  try {
    // 1. Categories
    await sql`
      CREATE TABLE IF NOT EXISTS categories (
        id VARCHAR(64) PRIMARY KEY,
        code VARCHAR(32) UNIQUE NOT NULL,
        name VARCHAR(128) NOT NULL,
        default_gst_percent NUMERIC(5,2) DEFAULT 5.0,
        description TEXT,
        status VARCHAR(16) DEFAULT 'active',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `
    console.log('✓ categories table created')

    // 2. Products
    await sql`
      CREATE TABLE IF NOT EXISTS products (
        id VARCHAR(64) PRIMARY KEY,
        sku VARCHAR(64) UNIQUE NOT NULL,
        name VARCHAR(255) NOT NULL,
        barcode VARCHAR(64) NOT NULL,
        barcode_mode VARCHAR(16) DEFAULT 'shared',
        has_separate_size_stock BOOLEAN DEFAULT FALSE,
        category_id VARCHAR(64) REFERENCES categories(id) ON DELETE SET NULL,
        category_name VARCHAR(128),
        purchase_price NUMERIC(10,2) NOT NULL,
        selling_price NUMERIC(10,2) NOT NULL,
        gst_percent NUMERIC(5,2) DEFAULT 5.0,
        current_stock INTEGER DEFAULT 0,
        min_stock_threshold INTEGER DEFAULT 10,
        size VARCHAR(64),
        color VARCHAR(64),
        image_url TEXT,
        status VARCHAR(16) DEFAULT 'active',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `
    await sql`CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);`
    await sql`CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);`
    console.log('✓ products table & indexes created')

    // 3. Product Variants
    await sql`
      CREATE TABLE IF NOT EXISTS product_variants (
        id VARCHAR(64) PRIMARY KEY,
        product_id VARCHAR(64) REFERENCES products(id) ON DELETE CASCADE,
        size VARCHAR(32) NOT NULL,
        color VARCHAR(64),
        sku VARCHAR(64),
        barcode VARCHAR(64),
        current_stock INTEGER DEFAULT 0,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `
    await sql`CREATE INDEX IF NOT EXISTS idx_variants_product ON product_variants(product_id);`
    console.log('✓ product_variants table created')

    // 4. Customers
    await sql`
      CREATE TABLE IF NOT EXISTS customers (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(128) NOT NULL,
        phone VARCHAR(32) UNIQUE NOT NULL,
        email VARCHAR(128),
        address TEXT,
        total_spent NUMERIC(12,2) DEFAULT 0,
        total_visits INTEGER DEFAULT 0,
        loyalty_points INTEGER DEFAULT 0,
        last_visit VARCHAR(64),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `
    await sql`CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);`
    console.log('✓ customers table created')

    // 5. Vendors
    await sql`
      CREATE TABLE IF NOT EXISTS vendors (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(128) NOT NULL,
        phone VARCHAR(32) NOT NULL,
        email VARCHAR(128),
        gstin VARCHAR(32) NOT NULL,
        address TEXT NOT NULL,
        outstanding_balance NUMERIC(12,2) DEFAULT 0,
        total_purchases NUMERIC(12,2) DEFAULT 0,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `
    console.log('✓ vendors table created')

    // 6. Purchase Inwards
    await sql`
      CREATE TABLE IF NOT EXISTS purchase_inwards (
        id VARCHAR(64) PRIMARY KEY,
        invoice_no VARCHAR(64) UNIQUE NOT NULL,
        vendor_id VARCHAR(64) REFERENCES vendors(id) ON DELETE SET NULL,
        vendor_name VARCHAR(128) NOT NULL,
        vendor_gstin VARCHAR(32),
        vendor_phone VARCHAR(32),
        purchase_date VARCHAR(64) NOT NULL,
        subtotal NUMERIC(12,2) NOT NULL,
        tax NUMERIC(12,2) NOT NULL,
        grand_total NUMERIC(12,2) NOT NULL,
        paid_amount NUMERIC(12,2) DEFAULT 0,
        balance_due NUMERIC(12,2) DEFAULT 0,
        status VARCHAR(16) NOT NULL,
        payment_method VARCHAR(64),
        notes TEXT,
        items JSONB NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `
    console.log('✓ purchase_inwards table created')

    // 7. Sales
    await sql`
      CREATE TABLE IF NOT EXISTS sales (
        id VARCHAR(64) PRIMARY KEY,
        invoice_no VARCHAR(64) UNIQUE NOT NULL,
        billing_mode VARCHAR(16) DEFAULT 'GST',
        sale_date VARCHAR(64) NOT NULL,
        customer_id VARCHAR(64),
        customer_name VARCHAR(128) NOT NULL,
        customer_phone VARCHAR(32),
        subtotal NUMERIC(12,2) NOT NULL,
        item_discount_total NUMERIC(10,2) DEFAULT 0,
        bill_discount NUMERIC(10,2) DEFAULT 0,
        tax_total NUMERIC(10,2) NOT NULL,
        grand_total NUMERIC(12,2) NOT NULL,
        payment_method VARCHAR(32) NOT NULL,
        split_details JSONB,
        cashier_name VARCHAR(64) NOT NULL,
        status VARCHAR(32) DEFAULT 'Completed',
        return_status VARCHAR(32) DEFAULT 'None',
        is_paid BOOLEAN DEFAULT TRUE,
        paid_at VARCHAR(64),
        customer_visits_count INTEGER DEFAULT 1,
        customer_loyalty_points INTEGER DEFAULT 0,
        claimed_gift TEXT,
        total_savings NUMERIC(10,2) DEFAULT 0,
        notes TEXT,
        items JSONB NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `
    await sql`CREATE INDEX IF NOT EXISTS idx_sales_invoice ON sales(invoice_no);`
    await sql`CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(sale_date);`
    await sql`CREATE INDEX IF NOT EXISTS idx_sales_customer ON sales(customer_name);`
    console.log('✓ sales table created')

    // 8. Returns
    await sql`
      CREATE TABLE IF NOT EXISTS returns (
        id VARCHAR(64) PRIMARY KEY,
        return_no VARCHAR(64) UNIQUE NOT NULL,
        original_invoice_no VARCHAR(64) REFERENCES sales(invoice_no) ON DELETE CASCADE,
        return_date VARCHAR(64) NOT NULL,
        customer_name VARCHAR(128) NOT NULL,
        customer_phone VARCHAR(32),
        returned_items JSONB NOT NULL,
        total_refund NUMERIC(12,2) NOT NULL,
        action VARCHAR(64) NOT NULL,
        reason TEXT NOT NULL,
        cashier_name VARCHAR(64) NOT NULL,
        notes TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `
    console.log('✓ returns table created')

    // 9. Exchanges
    await sql`
      CREATE TABLE IF NOT EXISTS exchanges (
        id VARCHAR(64) PRIMARY KEY,
        exchange_no VARCHAR(64) UNIQUE NOT NULL,
        original_invoice_no VARCHAR(64) REFERENCES sales(invoice_no) ON DELETE CASCADE,
        exchange_date VARCHAR(64) NOT NULL,
        customer_name VARCHAR(128) NOT NULL,
        customer_phone VARCHAR(32),
        returned_item JSONB NOT NULL,
        replacement_item JSONB NOT NULL,
        price_difference NUMERIC(10,2) NOT NULL,
        payment_method VARCHAR(64) NOT NULL,
        cashier_name VARCHAR(64) NOT NULL,
        status VARCHAR(32) DEFAULT 'Completed',
        notes TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `
    console.log('✓ exchanges table created')

    // 10. Stock Movements
    await sql`
      CREATE TABLE IF NOT EXISTS stock_movements (
        id VARCHAR(64) PRIMARY KEY,
        product_id VARCHAR(64) REFERENCES products(id) ON DELETE CASCADE,
        product_name VARCHAR(255) NOT NULL,
        variant_size VARCHAR(32),
        movement_type VARCHAR(32) NOT NULL,
        quantity INTEGER NOT NULL,
        previous_stock INTEGER NOT NULL,
        new_stock INTEGER NOT NULL,
        reference VARCHAR(64) NOT NULL,
        reason TEXT NOT NULL,
        staff_name VARCHAR(64) NOT NULL,
        timestamp VARCHAR(64) NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `
    console.log('✓ stock_movements table created')

    // 11. Gift Schemes
    await sql`
      CREATE TABLE IF NOT EXISTS gift_schemes (
        id VARCHAR(64) PRIMARY KEY,
        threshold NUMERIC(10,2) NOT NULL,
        gift_name VARCHAR(255) NOT NULL,
        stock INTEGER DEFAULT 0,
        active BOOLEAN DEFAULT TRUE,
        gift_value NUMERIC(10,2) DEFAULT 0,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `
    console.log('✓ gift_schemes table created')

    // 12. Staff
    await sql`
      CREATE TABLE IF NOT EXISTS staff (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(128) NOT NULL,
        username VARCHAR(64) UNIQUE NOT NULL,
        role VARCHAR(64) NOT NULL,
        title VARCHAR(128),
        phone VARCHAR(32),
        email VARCHAR(128),
        status VARCHAR(32) DEFAULT 'Active',
        last_sign_in VARCHAR(64),
        today_checked_in BOOLEAN DEFAULT FALSE,
        check_in_time VARCHAR(32),
        today_sales NUMERIC(12,2) DEFAULT 0,
        today_bills INTEGER DEFAULT 0,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `
    console.log('✓ staff table created')

    // 13. Store Settings
    await sql`
      CREATE TABLE IF NOT EXISTS store_settings (
        id VARCHAR(64) PRIMARY KEY,
        store_name VARCHAR(128) NOT NULL,
        store_address TEXT NOT NULL,
        store_phone VARCHAR(32) NOT NULL,
        gstin VARCHAR(32) NOT NULL,
        invoice_prefix VARCHAR(16) DEFAULT 'INV-',
        default_gst NUMERIC(5,2) DEFAULT 5.0,
        receipt_footer TEXT,
        printer_width INTEGER DEFAULT 80,
        rounding_enabled BOOLEAN DEFAULT TRUE,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `
    console.log('✓ store_settings table created')

    console.log('=== ALL TABLES CREATED SUCCESSFULLY IN NEON POSTGRESQL ===')
  } catch (err) {
    console.error('Error creating database tables:', err)
  }
}

initializeDatabase()
