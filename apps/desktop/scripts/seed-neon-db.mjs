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

async function seedDatabase() {
  console.log('--- Seeding Neon PostgreSQL Database for SIS QUBE POS ---')

  try {
    // 1. Categories
    const categories = [
      { id: 'cat-1', code: 'TSH', name: 'T-Shirts', default_gst_percent: 5.0, description: 'Round neck & Polo tees' },
      { id: 'cat-2', code: 'SHR', name: 'Shirts', default_gst_percent: 5.0, description: 'Casual & Formal Cotton Shirts' },
      { id: 'cat-3', code: 'JNS', name: 'Jeans', default_gst_percent: 12.0, description: 'Denim Jeans (Slim & Regular)' },
      { id: 'cat-4', code: 'TRS', name: 'Trousers', default_gst_percent: 12.0, description: 'Formal & Casual Chinos & Trousers' },
      { id: 'cat-5', code: 'OTH', name: 'Others', default_gst_percent: 12.0, description: 'Jackets, Accessories & Outerwear' },
    ]

    for (const c of categories) {
      await sql`
        INSERT INTO categories (id, code, name, default_gst_percent, description)
        VALUES (${c.id}, ${c.code}, ${c.name}, ${c.default_gst_percent}, ${c.description})
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          default_gst_percent = EXCLUDED.default_gst_percent,
          description = EXCLUDED.description;
      `
    }
    console.log(`✓ Seeded ${categories.length} categories`)

    // 2. Products
    const products = [
      {
        id: 'prod-sh-pl-1008',
        name: 'Premium Cotton Shirt',
        sku: 'SQ-SH-PL-1008',
        barcode: 'SH1008',
        barcode_mode: 'shared',
        has_separate_size_stock: true,
        category_id: 'cat-2',
        category_name: 'Shirts',
        purchase_price: 650,
        selling_price: 1290,
        gst_percent: 5,
        current_stock: 50,
        min_stock_threshold: 10,
        size: 'M, L, XL',
        color: 'Navy Blue',
        status: 'active'
      },
      {
        id: 'prod-tr-cas-2031',
        name: 'Casual Trouser',
        sku: 'SQ-TR-CAS-2031',
        barcode: 'TR2031',
        barcode_mode: 'shared',
        has_separate_size_stock: true,
        category_id: 'cat-4',
        category_name: 'Trousers',
        purchase_price: 450,
        selling_price: 890,
        gst_percent: 12,
        current_stock: 40,
        min_stock_threshold: 8,
        size: '30, 32, 34',
        color: 'Beige',
        status: 'active'
      },
      {
        id: 'prod-sh-ox-1156',
        name: 'Classic Oxford Shirt',
        sku: 'SQ-SH-OX-1156',
        barcode: 'OX1156',
        barcode_mode: 'shared',
        has_separate_size_stock: true,
        category_id: 'cat-2',
        category_name: 'Shirts',
        purchase_price: 750,
        selling_price: 1490,
        gst_percent: 5,
        current_stock: 24,
        min_stock_threshold: 6,
        size: 'M, L, XL',
        color: 'Sky Blue',
        status: 'active'
      },
      {
        id: 'prod-jk-wl-4001',
        name: 'Executive Wool Blend Jacket',
        sku: 'SQ-JK-WL-4001',
        barcode: 'JK4001',
        barcode_mode: 'shared',
        has_separate_size_stock: true,
        category_id: 'cat-5',
        category_name: 'Others',
        purchase_price: 2800,
        selling_price: 4990,
        gst_percent: 12,
        current_stock: 13,
        min_stock_threshold: 3,
        size: '40, 42',
        color: 'Charcoal Gray',
        status: 'active'
      },
      {
        id: 'prod-1',
        name: 'Round Neck Cotton T-Shirt',
        sku: 'TS-RN-001',
        barcode: 'TSH1001',
        barcode_mode: 'shared',
        has_separate_size_stock: true,
        category_id: 'cat-1',
        category_name: 'T-Shirts',
        purchase_price: 240,
        selling_price: 499,
        gst_percent: 5,
        current_stock: 110,
        min_stock_threshold: 20,
        size: 'S, M, L, XL',
        color: 'Navy Blue',
        status: 'active'
      },
      {
        id: 'prod-2',
        name: 'Casual Checkered Shirt',
        sku: 'SH-CHK-002',
        barcode: 'SHIRT001',
        barcode_mode: 'shared',
        has_separate_size_stock: true,
        category_id: 'cat-2',
        category_name: 'Shirts',
        purchase_price: 480,
        selling_price: 899,
        gst_percent: 5,
        current_stock: 65,
        min_stock_threshold: 15,
        size: 'M, L, XL',
        color: 'Navy & White Checks',
        status: 'active'
      },
      {
        id: 'prod-3',
        name: 'Slim Fit Denim Jeans',
        sku: 'JN-SLM-003',
        barcode: 'JNS1001',
        barcode_mode: 'shared',
        has_separate_size_stock: true,
        category_id: 'cat-3',
        category_name: 'Jeans',
        purchase_price: 650,
        selling_price: 1299,
        gst_percent: 12,
        current_stock: 45,
        min_stock_threshold: 10,
        size: '30, 32, 34',
        color: 'Deep Indigo',
        status: 'active'
      },
      {
        id: 'prod-4',
        name: 'Formal Tailored Trousers',
        sku: 'TR-FRM-004',
        barcode: 'TRS1001',
        barcode_mode: 'shared',
        has_separate_size_stock: false,
        category_id: 'cat-4',
        category_name: 'Trousers',
        purchase_price: 620,
        selling_price: 1299,
        gst_percent: 12,
        current_stock: 32,
        min_stock_threshold: 6,
        size: '34',
        color: 'Olive Green',
        status: 'active'
      },
      {
        id: 'prod-5',
        name: 'Classic Polo T-Shirt',
        sku: 'TS-POLO-005',
        barcode: 'POLO101',
        barcode_mode: 'shared',
        has_separate_size_stock: true,
        category_id: 'cat-1',
        category_name: 'T-Shirts',
        purchase_price: 380,
        selling_price: 749,
        gst_percent: 5,
        current_stock: 40,
        min_stock_threshold: 8,
        size: 'M, L, XL',
        color: 'Maroon',
        status: 'active'
      }
    ]

    for (const p of products) {
      await sql`
        INSERT INTO products (
          id, sku, name, barcode, barcode_mode, has_separate_size_stock,
          category_id, category_name, purchase_price, selling_price,
          gst_percent, current_stock, min_stock_threshold, size, color, status
        ) VALUES (
          ${p.id}, ${p.sku}, ${p.name}, ${p.barcode}, ${p.barcode_mode}, ${p.has_separate_size_stock},
          ${p.category_id}, ${p.category_name}, ${p.purchase_price}, ${p.selling_price},
          ${p.gst_percent}, ${p.current_stock}, ${p.min_stock_threshold}, ${p.size}, ${p.color}, ${p.status}
        )
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          sku = EXCLUDED.sku,
          barcode = EXCLUDED.barcode,
          selling_price = EXCLUDED.selling_price,
          purchase_price = EXCLUDED.purchase_price,
          current_stock = EXCLUDED.current_stock;
      `
    }
    console.log(`✓ Seeded ${products.length} products`)

    // 3. Product Variants
    const variants = [
      { id: 'var-sh-m', product_id: 'prod-sh-pl-1008', size: 'M', current_stock: 15 },
      { id: 'var-sh-l', product_id: 'prod-sh-pl-1008', size: 'L', current_stock: 25 },
      { id: 'var-sh-xl', product_id: 'prod-sh-pl-1008', size: 'XL', current_stock: 10 },
      { id: 'var-tr-30', product_id: 'prod-tr-cas-2031', size: '30', current_stock: 12 },
      { id: 'var-tr-32', product_id: 'prod-tr-cas-2031', size: '32', current_stock: 18 },
      { id: 'var-tr-34', product_id: 'prod-tr-cas-2031', size: '34', current_stock: 10 },
      { id: 'var-ox-m', product_id: 'prod-sh-ox-1156', size: 'M', current_stock: 8 },
      { id: 'var-ox-l', product_id: 'prod-sh-ox-1156', size: 'L', current_stock: 24 },
      { id: 'var-ox-xl', product_id: 'prod-sh-ox-1156', size: 'XL', current_stock: 8 },
      { id: 'var-jk-40', product_id: 'prod-jk-wl-4001', size: '40', current_stock: 5 },
      { id: 'var-jk-42', product_id: 'prod-jk-wl-4001', size: '42', current_stock: 8 },
    ]

    for (const v of variants) {
      await sql`
        INSERT INTO product_variants (id, product_id, size, current_stock)
        VALUES (${v.id}, ${v.product_id}, ${v.size}, ${v.current_stock})
        ON CONFLICT (id) DO UPDATE SET current_stock = EXCLUDED.current_stock;
      `
    }
    console.log(`✓ Seeded ${variants.length} product variants`)

    // 4. Customers
    const customers = [
      { id: 'cust-arun', name: 'Arun Kumar', phone: '+91 98765 43210', total_spent: 18450, total_visits: 6, loyalty_points: 340, last_visit: '19 Nov 2026' },
      { id: 'cust-vignesh', name: 'Vignesh S', phone: '+91 93456 77120', total_spent: 9800, total_visits: 3, loyalty_points: 120, last_visit: '19 Nov 2026' },
      { id: 'cust-karthik', name: 'Karthik R', phone: '+91 90037 11223', total_spent: 14990, total_visits: 5, loyalty_points: 210, last_visit: '18 Nov 2026' },
      { id: 'cust-sathish', name: 'Sathish M', phone: '+91 97890 66554', total_spent: 12350, total_visits: 4, loyalty_points: 180, last_visit: '17 Nov 2026' },
      { id: 'cust-1', name: 'Raj Kumar', phone: '9840123456', total_spent: 18450, total_visits: 14, loyalty_points: 360, last_visit: 'Today' },
    ]

    for (const cu of customers) {
      await sql`
        INSERT INTO customers (id, name, phone, total_spent, total_visits, loyalty_points, last_visit)
        VALUES (${cu.id}, ${cu.name}, ${cu.phone}, ${cu.total_spent}, ${cu.total_visits}, ${cu.loyalty_points}, ${cu.last_visit})
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          phone = EXCLUDED.phone,
          loyalty_points = EXCLUDED.loyalty_points,
          total_spent = EXCLUDED.total_spent;
      `
    }
    console.log(`✓ Seeded ${customers.length} customers`)

    // 5. Vendors
    const vendors = [
      { id: 'ven-1', name: 'Raymonds Fabric Mills', phone: '+91 98200 11223', email: 'sales@raymondmills.com', gstin: '27AAACR1234F1Z1', address: 'Plot 40, Textile Park, Ring Road, Surat', outstanding_balance: 8500, total_purchases: 235568 },
      { id: 'ven-2', name: 'Denim Craft Apparel', phone: '+91 98450 33445', email: 'orders@denimcraft.in', gstin: '29AABCD5678G2Z3', address: '18, Industrial Estate, Peenya, Bangalore', outstanding_balance: 6000, total_purchases: 217600 },
      { id: 'ven-3', name: 'Tirupur Knitwear & Cotton Mills', phone: '+91 94432 77889', email: 'dispatch@tirupurknits.com', gstin: '33AABCT9988H1Z4', address: '124, Avinashi Road, Tirupur', outstanding_balance: 0, total_purchases: 195000 },
    ]

    for (const ve of vendors) {
      await sql`
        INSERT INTO vendors (id, name, phone, email, gstin, address, outstanding_balance, total_purchases)
        VALUES (${ve.id}, ${ve.name}, ${ve.phone}, ${ve.email}, ${ve.gstin}, ${ve.address}, ${ve.outstanding_balance}, ${ve.total_purchases})
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          gstin = EXCLUDED.gstin,
          outstanding_balance = EXCLUDED.outstanding_balance;
      `
    }
    console.log(`✓ Seeded ${vendors.length} vendors`)

    // 6. Sales
    const sales = [
      {
        id: 'sale-1245',
        invoice_no: 'INV-2026-001245',
        billing_mode: 'GST',
        sale_date: '19 Nov 2026, 02:14 PM',
        customer_id: 'cust-arun',
        customer_name: 'Arun Kumar',
        customer_phone: '+91 98765 43210',
        subtotal: 3450,
        item_discount_total: 0,
        bill_discount: 0,
        tax_total: 172.5,
        grand_total: 3450,
        payment_method: 'UPI',
        cashier_name: 'Ravi',
        status: 'Completed',
        return_status: 'None',
        items: JSON.stringify([
          { productId: 'prod-sh-pl-1008', productName: 'Premium Cotton Shirt', sku: 'SQ-SH-PL-1008', barcode: 'SH1008', variantSize: 'L', color: 'Navy Blue', price: 1290, qty: 1, discount: 0, gstPercent: 5, total: 1290 },
          { productId: 'prod-tr-cas-2031', productName: 'Casual Trouser', sku: 'SQ-TR-CAS-2031', barcode: 'TR2031', variantSize: '32', color: 'Beige', price: 1210, qty: 1, discount: 0, gstPercent: 12, total: 1210 },
          { productId: 'prod-1', productName: 'Round Neck Cotton T-Shirt', sku: 'TS-RN-001', barcode: 'TSH1001', variantSize: 'L', color: 'Navy Blue', price: 950, qty: 1, discount: 0, gstPercent: 5, total: 950 },
        ])
      },
      {
        id: 'sale-1244',
        invoice_no: 'INV-2026-001244',
        billing_mode: 'GST',
        sale_date: '19 Nov 2026, 12:20 PM',
        customer_id: 'cust-vignesh',
        customer_name: 'Vignesh S',
        customer_phone: '+91 93456 77120',
        subtotal: 2180,
        item_discount_total: 0,
        bill_discount: 0,
        tax_total: 109,
        grand_total: 2180,
        payment_method: 'Cash',
        cashier_name: 'Akash',
        status: 'Partially Returned',
        return_status: 'Partially Returned',
        items: JSON.stringify([
          { productId: 'prod-sh-pl-1008', productName: 'Premium Cotton Shirt', sku: 'SQ-SH-PL-1008', barcode: 'SH1008', variantSize: 'L', color: 'Navy Blue', price: 1290, qty: 1, discount: 0, gstPercent: 5, total: 1290 },
          { productId: 'prod-tr-cas-2031', productName: 'Casual Trouser', sku: 'SQ-TR-CAS-2031', barcode: 'TR2031', variantSize: '32', color: 'Beige', price: 890, qty: 1, discount: 0, gstPercent: 12, total: 890 },
        ])
      },
      {
        id: 'sale-1243',
        invoice_no: 'INV-2026-001243',
        billing_mode: 'GST',
        sale_date: '18 Nov 2026, 07:46 PM',
        customer_id: 'cust-karthik',
        customer_name: 'Karthik R',
        customer_phone: '+91 90037 11223',
        subtotal: 4990,
        item_discount_total: 0,
        bill_discount: 0,
        tax_total: 598.8,
        grand_total: 4990,
        payment_method: 'Card',
        cashier_name: 'Ravi',
        status: 'Returned',
        return_status: 'Fully Returned',
        items: JSON.stringify([
          { productId: 'prod-jk-wl-4001', productName: 'Executive Wool Blend Jacket', sku: 'SQ-JK-WL-4001', barcode: 'JK4001', variantSize: '42', color: 'Charcoal Gray', price: 4990, qty: 1, discount: 0, gstPercent: 12, total: 4990 },
        ])
      },
      {
        id: 'sale-1242',
        invoice_no: 'INV-2026-001242',
        billing_mode: 'Estimate',
        sale_date: '18 Nov 2026, 05:10 PM',
        customer_id: 'cust-walkin',
        customer_name: 'Walk-in Customer',
        customer_phone: '',
        subtotal: 1470,
        item_discount_total: 0,
        bill_discount: 0,
        tax_total: 0,
        grand_total: 1470,
        payment_method: 'Cash',
        cashier_name: 'Priya',
        status: 'Cancelled',
        return_status: 'None',
        items: JSON.stringify([
          { productId: 'prod-1', productName: 'Round Neck Cotton T-Shirt', sku: 'TS-RN-001', barcode: 'TSH1001', variantSize: 'M', color: 'Navy Blue', price: 490, qty: 1, discount: 0, gstPercent: 0, total: 490 },
          { productId: 'prod-1', productName: 'Round Neck Cotton T-Shirt', sku: 'TS-RN-001', barcode: 'TSH1001', variantSize: 'L', color: 'Navy Blue', price: 490, qty: 1, discount: 0, gstPercent: 0, total: 490 },
          { productId: 'prod-5', productName: 'Classic Polo T-Shirt', sku: 'TS-POLO-005', barcode: 'POLO101', variantSize: 'M', color: 'Maroon', price: 490, qty: 1, discount: 0, gstPercent: 0, total: 490 },
        ])
      },
      {
        id: 'sale-1241',
        invoice_no: 'INV-2026-001241',
        billing_mode: 'GST',
        sale_date: '17 Nov 2026, 08:32 PM',
        customer_id: 'cust-sathish',
        customer_name: 'Sathish M',
        customer_phone: '+91 97890 66554',
        subtotal: 2760,
        item_discount_total: 0,
        bill_discount: 0,
        tax_total: 138,
        grand_total: 2760,
        payment_method: 'UPI',
        cashier_name: 'Akash',
        status: 'Converted',
        return_status: 'None',
        items: JSON.stringify([
          { productId: 'prod-sh-pl-1008', productName: 'Premium Cotton Shirt', sku: 'SQ-SH-PL-1008', barcode: 'SH1008', variantSize: 'M', color: 'Navy Blue', price: 1290, qty: 1, discount: 0, gstPercent: 5, total: 1290 },
          { productId: 'prod-tr-cas-2031', productName: 'Casual Trouser', sku: 'SQ-TR-CAS-2031', barcode: 'TR2031', variantSize: '32', color: 'Beige', price: 1470, qty: 1, discount: 0, gstPercent: 12, total: 1470 },
        ])
      }
    ]

    for (const s of sales) {
      await sql`
        INSERT INTO sales (
          id, invoice_no, billing_mode, sale_date, customer_id, customer_name, customer_phone,
          subtotal, item_discount_total, bill_discount, tax_total, grand_total, payment_method,
          cashier_name, status, return_status, items
        ) VALUES (
          ${s.id}, ${s.invoice_no}, ${s.billing_mode}, ${s.sale_date}, ${s.customer_id}, ${s.customer_name}, ${s.customer_phone},
          ${s.subtotal}, ${s.item_discount_total}, ${s.bill_discount}, ${s.tax_total}, ${s.grand_total}, ${s.payment_method},
          ${s.cashier_name}, ${s.status}, ${s.return_status}, ${s.items}
        )
        ON CONFLICT (id) DO UPDATE SET
          invoice_no = EXCLUDED.invoice_no,
          grand_total = EXCLUDED.grand_total,
          status = EXCLUDED.status;
      `
    }
    console.log(`✓ Seeded ${sales.length} sales invoices`)

    // 7. Returns
    const returns = [
      {
        id: 'ret-1',
        return_no: 'RET-2026-0041',
        original_invoice_no: 'INV-2026-001243',
        return_date: '18 Nov 2026, 08:15 PM',
        customer_name: 'Karthik R',
        customer_phone: '+91 90037 11223',
        total_refund: 4990,
        action: 'Cash Refund',
        reason: 'Defective Product / Stitch Pull',
        cashier_name: 'Ravi',
        returned_items: JSON.stringify([
          {
            productId: 'prod-jk-wl-4001',
            productName: 'Executive Wool Blend Jacket',
            variantSize: '42',
            color: 'Charcoal Gray',
            sku: 'SQ-JK-WL-4001',
            qty: 1,
            refundRate: 4990,
            totalRefund: 4990,
            condition: 'Damaged'
          }
        ])
      }
    ]

    for (const r of returns) {
      await sql`
        INSERT INTO returns (
          id, return_no, original_invoice_no, return_date, customer_name, customer_phone,
          total_refund, action, reason, cashier_name, returned_items
        ) VALUES (
          ${r.id}, ${r.return_no}, ${r.original_invoice_no}, ${r.return_date}, ${r.customer_name}, ${r.customer_phone},
          ${r.total_refund}, ${r.action}, ${r.reason}, ${r.cashier_name}, ${r.returned_items}
        )
        ON CONFLICT (id) DO UPDATE SET total_refund = EXCLUDED.total_refund;
      `
    }
    console.log(`✓ Seeded ${returns.length} returns`)

    // 8. Exchanges
    const exchanges = [
      {
        id: 'exch-1',
        exchange_no: 'EXC-2026-0018',
        original_invoice_no: 'INV-2026-001241',
        exchange_date: '17 Nov 2026, 08:45 PM',
        customer_name: 'Sathish M',
        customer_phone: '+91 97890 66554',
        price_difference: 200,
        payment_method: 'UPI',
        cashier_name: 'Akash',
        returned_item: JSON.stringify({
          productId: 'prod-sh-pl-1008',
          productName: 'Premium Cotton Shirt',
          variantSize: 'L',
          color: 'Navy Blue',
          sku: 'SQ-SH-PL-1008',
          qty: 1,
          unitPrice: 1290,
          amount: 1290,
          condition: 'Available',
          reason: 'Wrong Size / Fit Issue'
        }),
        replacement_item: JSON.stringify({
          productId: 'prod-sh-ox-1156',
          productName: 'Classic Oxford Shirt',
          variantSize: 'L',
          color: 'Sky Blue',
          sku: 'SQ-SH-OX-1156',
          qty: 1,
          unitPrice: 1490,
          amount: 1490
        })
      }
    ]

    for (const e of exchanges) {
      await sql`
        INSERT INTO exchanges (
          id, exchange_no, original_invoice_no, exchange_date, customer_name, customer_phone,
          price_difference, payment_method, cashier_name, returned_item, replacement_item
        ) VALUES (
          ${e.id}, ${e.exchange_no}, ${e.original_invoice_no}, ${e.exchange_date}, ${e.customer_name}, ${e.customer_phone},
          ${e.price_difference}, ${e.payment_method}, ${e.cashier_name}, ${e.returned_item}, ${e.replacement_item}
        )
        ON CONFLICT (id) DO UPDATE SET price_difference = EXCLUDED.price_difference;
      `
    }
    console.log(`✓ Seeded ${exchanges.length} exchanges`)

    // 9. Staff
    const staff = [
      { id: 'staff-1', name: 'Dhushyandh N (Admin)', username: 'admin', role: 'Admin', title: 'Store Administrator', phone: '9840011000', email: 'admin@sisqube.com' },
      { id: 'staff-2', name: 'Ravi', username: 'ravi', role: 'Cashier 1', title: 'Senior Cashier', phone: '9840022000', email: 'ravi@sisqube.com' },
      { id: 'staff-3', name: 'Akash', username: 'akash', role: 'Cashier 2', title: 'POS Cashier', phone: '9840033000', email: 'akash@sisqube.com' },
      { id: 'staff-4', name: 'Priya', username: 'priya', role: 'Cashier 3', title: 'POS Cashier', phone: '9840044000', email: 'priya@sisqube.com' },
    ]

    for (const st of staff) {
      await sql`
        INSERT INTO staff (id, name, username, role, title, phone, email)
        VALUES (${st.id}, ${st.name}, ${st.username}, ${st.role}, ${st.title}, ${st.phone}, ${st.email})
        ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, role = EXCLUDED.role;
      `
    }
    console.log(`✓ Seeded ${staff.length} staff members`)

    // 10. Store Settings
    await sql`
      INSERT INTO store_settings (
        id, store_name, store_address, store_phone, gstin, invoice_prefix, default_gst, receipt_footer
      ) VALUES (
        'settings-main',
        'SIS QUBE MEN''S WEAR',
        'No. 42, Main Bazaar Road, Opp. City Clock Tower',
        '+91 98400 98400',
        '33AABCS1234F1Z5',
        'INV-',
        5.0,
        'Thank you for shopping at SIS QUBE Men''s Wear! Exchange valid within 7 days with bill.'
      )
      ON CONFLICT (id) DO UPDATE SET store_name = EXCLUDED.store_name;
    `
    console.log('✓ Seeded store settings')

    console.log('=== SEEDING COMPLETED SUCCESSFULLY IN NEON POSTGRESQL ===')
  } catch (err) {
    console.error('Error seeding database:', err)
  }
}

seedDatabase()
