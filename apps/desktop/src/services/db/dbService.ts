import { neon } from '@neondatabase/serverless'
import type {
  Product,
  Category,
  Customer,
  Vendor,
  Sale,
  ReturnRecord,
  ExchangeRecord,
  PurchaseInward,
  StockMovement,
  StaffMember,
  StoreSettings,
} from '../../stores/posStore.ts'

const DATABASE_URL = (import.meta as any).env?.VITE_DATABASE_URL || ''

// Neon SQL client instance (falls back gracefully when VITE_DATABASE_URL is not configured)
const sql: any = DATABASE_URL
  ? neon(DATABASE_URL)
  : async () => {
      throw new Error('VITE_DATABASE_URL is not configured')
    }

export interface DbStatus {
  connected: boolean
  latencyMs: number
  dbName: string
  error?: string
}

export const dbService = {
  // Test connection to Neon PostgreSQL
  async testConnection(): Promise<DbStatus> {
    const start = performance.now()
    try {
      const res = await sql`SELECT current_database() as db_name;`
      const latencyMs = Math.round(performance.now() - start)
      return {
        connected: true,
        latencyMs,
        dbName: res[0]?.db_name || 'neondb',
      }
    } catch (err: any) {
      console.warn('Neon DB connection check failed, operating in offline mode:', err)
      return {
        connected: false,
        latencyMs: 0,
        dbName: 'offline',
        error: err?.message,
      }
    }
  },

  // 1. PRODUCTS
  async fetchProducts(): Promise<Product[]> {
    try {
      const rows = await sql`
        SELECT 
          p.id, p.sku, p.name, p.barcode, p.barcode_mode as "barcodeMode",
          p.has_separate_size_stock as "hasSeparateSizeStock",
          p.category_id as "categoryId", p.category_name as "categoryName",
          CAST(p.purchase_price AS FLOAT) as "purchasePrice",
          CAST(p.selling_price AS FLOAT) as "sellingPrice",
          p.gst_percent as "gstPercent",
          p.current_stock as "currentStock",
          p.min_stock_threshold as "minStockThreshold",
          p.size, p.color, p.image_url as "imageUrl", p.status
        FROM products p
        ORDER BY p.name ASC;
      `

      // Fetch variants for each product
      const variantRows = await sql`
        SELECT 
          id, product_id as "productId", size, color, sku, barcode, current_stock as "currentStock"
        FROM product_variants;
      `

      const variantsByProduct: Record<string, any[]> = {}
      for (const v of variantRows) {
        if (!variantsByProduct[v.productId]) variantsByProduct[v.productId] = []
        variantsByProduct[v.productId].push(v)
      }

      return rows.map((r: any) => ({
        ...r,
        variants: variantsByProduct[r.id] || [],
      })) as Product[]
    } catch (err) {
      console.error('Error fetching products from DB:', err)
      return []
    }
  },

  async saveProduct(p: Product): Promise<boolean> {
    try {
      await sql`
        INSERT INTO products (
          id, sku, name, barcode, barcode_mode, has_separate_size_stock,
          category_id, category_name, purchase_price, selling_price,
          gst_percent, current_stock, min_stock_threshold, size, color, image_url, status
        ) VALUES (
          ${p.id}, ${p.sku}, ${p.name}, ${p.barcode}, ${p.barcodeMode}, ${p.hasSeparateSizeStock},
          ${p.categoryId}, ${p.categoryName}, ${p.purchasePrice}, ${p.sellingPrice},
          ${p.gstPercent}, ${p.currentStock}, ${p.minStockThreshold}, ${p.size}, ${p.color}, ${p.imageUrl || null}, ${p.status}
        )
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          sku = EXCLUDED.sku,
          barcode = EXCLUDED.barcode,
          barcode_mode = EXCLUDED.barcode_mode,
          has_separate_size_stock = EXCLUDED.has_separate_size_stock,
          category_id = EXCLUDED.category_id,
          category_name = EXCLUDED.category_name,
          purchase_price = EXCLUDED.purchase_price,
          selling_price = EXCLUDED.selling_price,
          gst_percent = EXCLUDED.gst_percent,
          current_stock = EXCLUDED.current_stock,
          min_stock_threshold = EXCLUDED.min_stock_threshold,
          size = EXCLUDED.size,
          color = EXCLUDED.color,
          image_url = EXCLUDED.image_url,
          status = EXCLUDED.status,
          updated_at = CURRENT_TIMESTAMP;
      `

      // Update variants if any
      if (p.variants && p.variants.length > 0) {
        for (const v of p.variants) {
          await sql`
            INSERT INTO product_variants (id, product_id, size, color, sku, barcode, current_stock)
            VALUES (${v.id}, ${p.id}, ${v.size}, ${v.color || null}, ${v.sku || null}, ${v.barcode || null}, ${v.currentStock})
            ON CONFLICT (id) DO UPDATE SET
              current_stock = EXCLUDED.current_stock,
              size = EXCLUDED.size,
              color = EXCLUDED.color,
              updated_at = CURRENT_TIMESTAMP;
          `
        }
      }
      return true
    } catch (err) {
      console.error('Error saving product to DB:', err)
      return false
    }
  },

  async deleteProduct(id: string): Promise<boolean> {
    try {
      await sql`DELETE FROM products WHERE id = ${id};`
      return true
    } catch (err) {
      console.error('Error deleting product from DB:', err)
      return false
    }
  },

  // 2. CATEGORIES
  async fetchCategories(): Promise<Category[]> {
    try {
      const rows = await sql`
        SELECT id, code, name, CAST(default_gst_percent AS FLOAT) as "defaultGstPercent", description, status
        FROM categories
        ORDER BY name ASC;
      `
      return rows as Category[]
    } catch (err) {
      console.error('Error fetching categories from DB:', err)
      return []
    }
  },

  async saveCategory(c: Category): Promise<boolean> {
    try {
      await sql`
        INSERT INTO categories (id, code, name, default_gst_percent, description, status)
        VALUES (${c.id}, ${c.code}, ${c.name}, ${c.defaultGstPercent}, ${c.description}, ${c.status})
        ON CONFLICT (id) DO UPDATE SET
          code = EXCLUDED.code,
          name = EXCLUDED.name,
          default_gst_percent = EXCLUDED.default_gst_percent,
          description = EXCLUDED.description,
          status = EXCLUDED.status,
          updated_at = CURRENT_TIMESTAMP;
      `
      return true
    } catch (err) {
      console.error('Error saving category to DB:', err)
      return false
    }
  },

  // 3. CUSTOMERS
  async fetchCustomers(): Promise<Customer[]> {
    try {
      const rows = await sql`
        SELECT 
          id, name, phone, email, address,
          CAST(total_spent AS FLOAT) as "totalSpent",
          total_visits as "totalVisits",
          loyalty_points as "loyaltyPoints",
          last_visit as "lastVisit"
        FROM customers
        ORDER BY name ASC;
      `
      return rows as Customer[]
    } catch (err) {
      console.error('Error fetching customers from DB:', err)
      return []
    }
  },

  async saveCustomer(c: Customer): Promise<boolean> {
    try {
      await sql`
        INSERT INTO customers (id, name, phone, email, address, total_spent, total_visits, loyalty_points, last_visit)
        VALUES (${c.id}, ${c.name}, ${c.phone}, ${c.email || null}, ${c.address || null}, ${c.totalSpent}, ${c.totalVisits}, ${c.loyaltyPoints}, ${c.lastVisit})
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          phone = EXCLUDED.phone,
          email = EXCLUDED.email,
          address = EXCLUDED.address,
          total_spent = EXCLUDED.total_spent,
          total_visits = EXCLUDED.total_visits,
          loyalty_points = EXCLUDED.loyalty_points,
          last_visit = EXCLUDED.last_visit,
          updated_at = CURRENT_TIMESTAMP;
      `
      return true
    } catch (err) {
      console.error('Error saving customer to DB:', err)
      return false
    }
  },

  // 4. VENDORS
  async fetchVendors(): Promise<Vendor[]> {
    try {
      const rows = await sql`
        SELECT 
          id, name, phone, email, gstin, address,
          CAST(outstanding_balance AS FLOAT) as "outstandingBalance",
          CAST(total_purchases AS FLOAT) as "totalPurchases"
        FROM vendors
        ORDER BY name ASC;
      `
      return rows as Vendor[]
    } catch (err) {
      console.error('Error fetching vendors from DB:', err)
      return []
    }
  },

  async saveVendor(v: Vendor): Promise<boolean> {
    try {
      await sql`
        INSERT INTO vendors (id, name, phone, email, gstin, address, outstanding_balance, total_purchases)
        VALUES (${v.id}, ${v.name}, ${v.phone}, ${v.email || null}, ${v.gstin}, ${v.address}, ${v.outstandingBalance}, ${v.totalPurchases})
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          phone = EXCLUDED.phone,
          email = EXCLUDED.email,
          gstin = EXCLUDED.gstin,
          address = EXCLUDED.address,
          outstanding_balance = EXCLUDED.outstanding_balance,
          total_purchases = EXCLUDED.total_purchases,
          updated_at = CURRENT_TIMESTAMP;
      `
      return true
    } catch (err) {
      console.error('Error saving vendor to DB:', err)
      return false
    }
  },

  // 5. SALES / INVOICES
  async fetchSales(): Promise<Sale[]> {
    try {
      const rows = await sql`
        SELECT 
          id, invoice_no as "invoiceNo", billing_mode as "billingMode", sale_date as "date",
          customer_id as "customerId", customer_name as "customerName", customer_phone as "customerPhone",
          CAST(subtotal AS FLOAT) as "subtotal",
          CAST(item_discount_total AS FLOAT) as "itemDiscountTotal",
          CAST(bill_discount AS FLOAT) as "billDiscount",
          CAST(tax_total AS FLOAT) as "taxTotal",
          CAST(grand_total AS FLOAT) as "grandTotal",
          payment_method as "paymentMethod",
          split_details as "splitDetails",
          cashier_name as "cashierName",
          status, return_status as "returnStatus",
          is_paid as "isPaid", paid_at as "paidAt",
          customer_visits_count as "customerVisitsCount",
          customer_loyalty_points as "customerLoyaltyPoints",
          claimed_gift as "claimedGift",
          CAST(total_savings AS FLOAT) as "totalSavings",
          notes, items
        FROM sales
        ORDER BY created_at DESC;
      `
      return rows.map((r: any) => ({
        ...r,
        items: typeof r.items === 'string' ? JSON.parse(r.items) : r.items,
        splitDetails: typeof r.splitDetails === 'string' ? JSON.parse(r.splitDetails) : r.splitDetails,
      })) as Sale[]
    } catch (err) {
      console.error('Error fetching sales from DB:', err)
      return []
    }
  },

  async saveSale(sale: Sale): Promise<boolean> {
    try {
      const itemsJson = JSON.stringify(sale.items)
      const splitJson = sale.splitDetails ? JSON.stringify(sale.splitDetails) : null

      await sql`
        INSERT INTO sales (
          id, invoice_no, billing_mode, sale_date, customer_id, customer_name, customer_phone,
          subtotal, item_discount_total, bill_discount, tax_total, grand_total, payment_method,
          split_details, cashier_name, status, return_status, is_paid, paid_at,
          customer_visits_count, customer_loyalty_points, claimed_gift, total_savings, notes, items
        ) VALUES (
          ${sale.id}, ${sale.invoiceNo}, ${sale.billingMode || 'GST'}, ${sale.date}, ${sale.customerId || null},
          ${sale.customerName}, ${sale.customerPhone || null}, ${sale.subtotal}, ${sale.itemDiscountTotal},
          ${sale.billDiscount}, ${sale.taxTotal}, ${sale.grandTotal}, ${sale.paymentMethod},
          ${splitJson}, ${sale.cashierName}, ${sale.status}, ${sale.returnStatus || 'None'},
          ${sale.isPaid !== false}, ${sale.paidAt || sale.date}, ${sale.customerVisitsCount || 1},
          ${sale.customerLoyaltyPoints || 0}, ${sale.claimedGift || null}, ${sale.totalSavings || 0},
          ${sale.notes || null}, ${itemsJson}
        )
        ON CONFLICT (id) DO UPDATE SET
          status = EXCLUDED.status,
          return_status = EXCLUDED.return_status,
          grand_total = EXCLUDED.grand_total,
          notes = EXCLUDED.notes;
      `
      return true
    } catch (err) {
      console.error('Error saving sale to DB:', err)
      return false
    }
  },

  async updateSaleStatus(
    invoiceNo: string,
    status: Sale['status'],
    returnStatus?: Sale['returnStatus']
  ): Promise<boolean> {
    try {
      await sql`
        UPDATE sales 
        SET status = ${status},
            return_status = ${returnStatus || 'None'}
        WHERE invoice_no = ${invoiceNo};
      `
      return true
    } catch (err) {
      console.error('Error updating sale status in DB:', err)
      return false
    }
  },

  // 6. RETURNS
  async fetchReturns(): Promise<ReturnRecord[]> {
    try {
      const rows = await sql`
        SELECT 
          id, return_no as "returnNo", original_invoice_no as "originalInvoiceNo",
          return_date as "date", customer_name as "customerName", customer_phone as "customerPhone",
          CAST(total_refund AS FLOAT) as "totalRefund",
          action, reason, cashier_name as "cashierName", notes, returned_items as "returnedItems"
        FROM returns
        ORDER BY created_at DESC;
      `
      return rows.map((r: any) => ({
        ...r,
        returnedItems: typeof r.returnedItems === 'string' ? JSON.parse(r.returnedItems) : r.returnedItems,
      })) as ReturnRecord[]
    } catch (err) {
      console.error('Error fetching returns from DB:', err)
      return []
    }
  },

  async saveReturn(ret: ReturnRecord): Promise<boolean> {
    try {
      const itemsJson = JSON.stringify(ret.returnedItems)
      await sql`
        INSERT INTO returns (
          id, return_no, original_invoice_no, return_date, customer_name, customer_phone,
          total_refund, action, reason, cashier_name, notes, returned_items
        ) VALUES (
          ${ret.id}, ${ret.returnNo}, ${ret.originalInvoiceNo}, ${ret.date},
          ${ret.customerName}, ${ret.customerPhone || null}, ${ret.totalRefund},
          ${ret.action}, ${ret.reason}, ${ret.cashierName}, ${ret.notes || null}, ${itemsJson}
        )
        ON CONFLICT (id) DO UPDATE SET
          total_refund = EXCLUDED.total_refund,
          notes = EXCLUDED.notes;
      `
      return true
    } catch (err) {
      console.error('Error saving return to DB:', err)
      return false
    }
  },

  // 7. EXCHANGES
  async fetchExchanges(): Promise<ExchangeRecord[]> {
    try {
      const rows = await sql`
        SELECT 
          id, exchange_no as "exchangeNo", original_invoice_no as "originalInvoiceNo",
          exchange_date as "date", customer_name as "customerName", customer_phone as "customerPhone",
          CAST(price_difference AS FLOAT) as "priceDifference",
          payment_method as "paymentMethod", cashier_name as "cashierName",
          status, notes, returned_item as "returnedItem", replacement_item as "replacementItem"
        FROM exchanges
        ORDER BY created_at DESC;
      `
      return rows.map((r: any) => ({
        ...r,
        returnedItem: typeof r.returnedItem === 'string' ? JSON.parse(r.returnedItem) : r.returnedItem,
        replacementItem: typeof r.replacementItem === 'string' ? JSON.parse(r.replacementItem) : r.replacementItem,
      })) as ExchangeRecord[]
    } catch (err) {
      console.error('Error fetching exchanges from DB:', err)
      return []
    }
  },

  async saveExchange(exc: ExchangeRecord): Promise<boolean> {
    try {
      const retJson = JSON.stringify(exc.returnedItem)
      const repJson = JSON.stringify(exc.replacementItem)

      await sql`
        INSERT INTO exchanges (
          id, exchange_no, original_invoice_no, exchange_date, customer_name, customer_phone,
          price_difference, payment_method, cashier_name, status, notes, returned_item, replacement_item
        ) VALUES (
          ${exc.id}, ${exc.exchangeNo}, ${exc.originalInvoiceNo}, ${exc.date},
          ${exc.customerName}, ${exc.customerPhone || null}, ${exc.priceDifference},
          ${exc.paymentMethod}, ${exc.cashierName}, ${exc.status}, ${exc.notes || null},
          ${retJson}, ${repJson}
        )
        ON CONFLICT (id) DO UPDATE SET
          price_difference = EXCLUDED.price_difference,
          status = EXCLUDED.status;
      `
      return true
    } catch (err) {
      console.error('Error saving exchange to DB:', err)
      return false
    }
  },

  // 8. STOCK MOVEMENTS
  async recordStockMovement(m: StockMovement): Promise<boolean> {
    try {
      await sql`
        INSERT INTO stock_movements (
          id, product_id, product_name, variant_size, movement_type,
          quantity, previous_stock, new_stock, reference, reason, staff_name, timestamp
        ) VALUES (
          ${m.id}, ${m.productId}, ${m.productName}, ${m.variantSize || null}, ${m.type},
          ${m.quantity}, ${m.previousStock}, ${m.newStock}, ${m.reference}, ${m.reason},
          ${m.staffName}, ${m.timestamp}
        );
      `
      return true
    } catch (err) {
      console.error('Error recording stock movement in DB:', err)
      return false
    }
  },

  // 9. FULL HYDRATION / TWO-WAY SYNC
  async syncAllFromCloud(): Promise<{
    success: boolean
    counts: Record<string, number>
    data?: any
  }> {
    try {
      const [
        products,
        categories,
        customers,
        vendors,
        sales,
        returns,
        exchanges,
      ] = await Promise.all([
        this.fetchProducts(),
        this.fetchCategories(),
        this.fetchCustomers(),
        this.fetchVendors(),
        this.fetchSales(),
        this.fetchReturns(),
        this.fetchExchanges(),
      ])

      return {
        success: true,
        counts: {
          products: products.length,
          categories: categories.length,
          customers: customers.length,
          vendors: vendors.length,
          sales: sales.length,
          returns: returns.length,
          exchanges: exchanges.length,
        },
        data: {
          products,
          categories,
          customers,
          vendors,
          sales,
          returns,
          exchanges,
        },
      }
    } catch (err: any) {
      console.error('Cloud synchronization error:', err)
      return {
        success: false,
        counts: {},
      }
    }
  },
}
