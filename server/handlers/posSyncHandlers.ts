import { getSql } from '../db.ts'
import type { ApiRequest, ApiResponse } from '../http.ts'
import { requireStaffAuth } from '../auth.ts'

export async function handlePosSync(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res)
  if (!staff) return

  try {
    const sql = getSql()
    const [products, variants, categories, customers, vendors, sales, returns, exchanges] = await Promise.all([
      sql`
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
      `,
      sql`
        SELECT id, product_id as "productId", size, color, sku, barcode, current_stock as "currentStock"
        FROM product_variants;
      `,
      sql`
        SELECT id, code, name, CAST(default_gst_percent AS FLOAT) as "defaultGstPercent", description, status
        FROM categories
        ORDER BY name ASC;
      `,
      sql`
        SELECT
          id, name, phone, email, address,
          CAST(total_spent AS FLOAT) as "totalSpent",
          total_visits as "totalVisits",
          loyalty_points as "loyaltyPoints",
          last_visit as "lastVisit"
        FROM customers
        ORDER BY name ASC;
      `,
      sql`
        SELECT
          id, name, phone, email, gstin, address,
          CAST(outstanding_balance AS FLOAT) as "outstandingBalance",
          CAST(total_purchases AS FLOAT) as "totalPurchases"
        FROM vendors
        ORDER BY name ASC;
      `,
      sql`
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
          CAST(COALESCE(coupon_discount, reward_discount, 0) AS FLOAT) as "couponDiscount",
          COALESCE(coupon_code, reward_code) as "couponCode",
          coupon_id as "couponId",
          influencer_id as "influencerId",
          CAST(COALESCE(manual_discount_percent, 0) AS FLOAT) as "manualDiscountPercent",
          discount_authorized_by as "discountAuthorizedBy",
          notes, items
        FROM sales
        ORDER BY created_at DESC;
      `,
      sql`
        SELECT
          id, return_no as "returnNo", original_invoice_no as "originalInvoiceNo",
          return_date as "date", customer_name as "customerName", customer_phone as "customerPhone",
          CAST(total_refund AS FLOAT) as "totalRefund",
          action, reason, cashier_name as "cashierName", notes, returned_items as "returnedItems"
        FROM returns
        ORDER BY created_at DESC;
      `,
      sql`
        SELECT
          id, exchange_no as "exchangeNo", original_invoice_no as "originalInvoiceNo",
          exchange_date as "date", customer_name as "customerName", customer_phone as "customerPhone",
          CAST(price_difference AS FLOAT) as "priceDifference",
          payment_method as "paymentMethod", cashier_name as "cashierName",
          status, notes, returned_item as "returnedItem", replacement_item as "replacementItem"
        FROM exchanges
        ORDER BY created_at DESC;
      `,
    ])

    const variantsByProd: Record<string, any[]> = {}
    for (const v of variants) {
      if (!variantsByProd[v.productId]) variantsByProd[v.productId] = []
      variantsByProd[v.productId].push(v)
    }

    const mappedProducts = products.map((p: any) => ({
      ...p,
      variants: variantsByProd[p.id] || [],
    }))

    const mappedSales = sales.map((s: any) => ({
      ...s,
      items: typeof s.items === 'string' ? JSON.parse(s.items) : s.items,
      splitDetails: typeof s.splitDetails === 'string' ? JSON.parse(s.splitDetails) : s.splitDetails,
    }))

    const mappedReturns = returns.map((r: any) => ({
      ...r,
      returnedItems: typeof r.returnedItems === 'string' ? JSON.parse(r.returnedItems) : r.returnedItems,
    }))

    const mappedExchanges = exchanges.map((e: any) => ({
      ...e,
      returnedItem: typeof e.returnedItem === 'string' ? JSON.parse(e.returnedItem) : e.returnedItem,
      replacementItem: typeof e.replacementItem === 'string' ? JSON.parse(e.replacementItem) : e.replacementItem,
    }))

    return res.json(200, {
      success: true,
      counts: {
        products: mappedProducts.length,
        categories: categories.length,
        customers: customers.length,
        vendors: vendors.length,
        sales: mappedSales.length,
        returns: mappedReturns.length,
        exchanges: mappedExchanges.length,
      },
      data: {
        products: mappedProducts,
        categories,
        customers,
        vendors,
        sales: mappedSales,
        returns: mappedReturns,
        exchanges: mappedExchanges,
      },
    })
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Cloud sync failed' })
  }
}

export async function handlePosSaveEntity(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res)
  if (!staff) return

  const entity = String(req.body?.entity || '')
  const payload = req.body?.payload
  if (!entity || !payload) {
    return res.json(400, { success: false, error: 'Missing entity or payload' })
  }

  const sql = getSql()
  try {
    switch (entity) {
      case 'product': {
        const p = payload
        await sql`
          INSERT INTO products (
            id, sku, name, barcode, barcode_mode, has_separate_size_stock,
            category_id, category_name, purchase_price, selling_price,
            gst_percent, current_stock, min_stock_threshold, size, color, image_url, status
          ) VALUES (
            ${p.id}, ${p.sku}, ${p.name}, ${p.barcode}, ${p.barcodeMode}, ${!!p.hasSeparateSizeStock},
            ${p.categoryId}, ${p.categoryName}, ${p.purchasePrice}, ${p.sellingPrice},
            ${p.gstPercent}, ${p.currentStock}, ${p.minStockThreshold}, ${p.size || null}, ${p.color || null}, ${p.imageUrl || null}, ${p.status || 'active'}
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
        if (Array.isArray(p.variants)) {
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
        return res.json(200, { success: true })
      }
      case 'deleteProduct': {
        await sql`DELETE FROM products WHERE id = ${String(payload.id)};`
        return res.json(200, { success: true })
      }
      case 'category': {
        const c = payload
        await sql`
          INSERT INTO categories (id, code, name, default_gst_percent, description, status)
          VALUES (${c.id}, ${c.code}, ${c.name}, ${c.defaultGstPercent}, ${c.description || null}, ${c.status || 'active'})
          ON CONFLICT (id) DO UPDATE SET
            code = EXCLUDED.code,
            name = EXCLUDED.name,
            default_gst_percent = EXCLUDED.default_gst_percent,
            description = EXCLUDED.description,
            status = EXCLUDED.status,
            updated_at = CURRENT_TIMESTAMP;
        `
        return res.json(200, { success: true })
      }
      case 'customer': {
        const c = payload
        await sql`
          INSERT INTO customers (id, name, phone, email, address, total_spent, total_visits, loyalty_points, last_visit)
          VALUES (${c.id}, ${c.name}, ${c.phone}, ${c.email || null}, ${c.address || null}, ${c.totalSpent || 0}, ${c.totalVisits || 0}, ${c.loyaltyPoints || 0}, ${c.lastVisit || 'Today'})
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
        return res.json(200, { success: true })
      }
      case 'vendor': {
        const v = payload
        await sql`
          INSERT INTO vendors (id, name, phone, email, gstin, address, outstanding_balance, total_purchases)
          VALUES (${v.id}, ${v.name}, ${v.phone}, ${v.email || null}, ${v.gstin}, ${v.address}, ${v.outstandingBalance || 0}, ${v.totalPurchases || 0})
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
        return res.json(200, { success: true })
      }
      case 'sale': {
        const s = payload
        await sql`
          INSERT INTO sales (
            id, invoice_no, billing_mode, sale_date, customer_id, customer_name, customer_phone,
            subtotal, item_discount_total, bill_discount, tax_total, grand_total, payment_method,
            split_details, cashier_name, status, return_status, is_paid, paid_at,
            customer_visits_count, customer_loyalty_points, claimed_gift, total_savings,
            coupon_discount, coupon_code, coupon_id, influencer_id, manual_discount_percent, discount_authorized_by,
            notes, items
          ) VALUES (
            ${s.id}, ${s.invoiceNo}, ${s.billingMode || 'GST'}, ${s.date}, ${s.customerId || null},
            ${s.customerName}, ${s.customerPhone || null}, ${s.subtotal}, ${s.itemDiscountTotal || 0},
            ${s.billDiscount || 0}, ${s.taxTotal || 0}, ${s.grandTotal}, ${s.paymentMethod},
            ${s.splitDetails ? JSON.stringify(s.splitDetails) : null}, ${s.cashierName}, ${s.status || 'Completed'},
            ${s.returnStatus || 'None'}, ${s.isPaid !== false}, ${s.paidAt || s.date}, ${s.customerVisitsCount || 1},
            ${s.customerLoyaltyPoints || 0}, ${s.claimedGift || null}, ${s.totalSavings || 0},
            ${s.couponDiscount || 0}, ${s.couponCode || null}, ${s.couponId || null}, ${s.influencerId || null},
            ${s.manualDiscountPercent || 0}, ${s.discountAuthorizedBy || null},
            ${s.notes || null}, ${JSON.stringify(s.items || [])}
          )
          ON CONFLICT (id) DO UPDATE SET
            status = EXCLUDED.status,
            return_status = EXCLUDED.return_status,
            grand_total = EXCLUDED.grand_total,
            notes = EXCLUDED.notes;
        `
        return res.json(200, { success: true })
      }
      case 'saleStatus': {
        await sql`
          UPDATE sales
          SET status = ${payload.status},
              return_status = ${payload.returnStatus || 'None'}
          WHERE invoice_no = ${payload.invoiceNo};
        `
        return res.json(200, { success: true })
      }
      case 'return': {
        const r = payload
        await sql`
          INSERT INTO returns (
            id, return_no, original_invoice_no, return_date, customer_name, customer_phone,
            total_refund, action, reason, cashier_name, notes, returned_items
          ) VALUES (
            ${r.id}, ${r.returnNo}, ${r.originalInvoiceNo}, ${r.date},
            ${r.customerName}, ${r.customerPhone || null}, ${r.totalRefund},
            ${r.action}, ${r.reason}, ${r.cashierName}, ${r.notes || null}, ${JSON.stringify(r.returnedItems || [])}
          )
          ON CONFLICT (id) DO UPDATE SET total_refund = EXCLUDED.total_refund, notes = EXCLUDED.notes;
        `
        return res.json(200, { success: true })
      }
      case 'exchange': {
        const e = payload
        await sql`
          INSERT INTO exchanges (
            id, exchange_no, original_invoice_no, exchange_date, customer_name, customer_phone,
            price_difference, payment_method, cashier_name, status, notes, returned_item, replacement_item
          ) VALUES (
            ${e.id}, ${e.exchangeNo}, ${e.originalInvoiceNo}, ${e.date},
            ${e.customerName}, ${e.customerPhone || null}, ${e.priceDifference},
            ${e.paymentMethod}, ${e.cashierName}, ${e.status}, ${e.notes || null},
            ${JSON.stringify(e.returnedItem)}, ${JSON.stringify(e.replacementItem)}
          )
          ON CONFLICT (id) DO UPDATE SET price_difference = EXCLUDED.price_difference, status = EXCLUDED.status;
        `
        return res.json(200, { success: true })
      }
      case 'stockMovement': {
        const m = payload
        await sql`
          INSERT INTO stock_movements (
            id, product_id, product_name, variant_size, movement_type,
            quantity, previous_stock, new_stock, reference, reason, staff_name, timestamp
          ) VALUES (
            ${m.id}, ${m.productId}, ${m.productName}, ${m.variantSize || null}, ${m.type},
            ${m.quantity}, ${m.previousStock}, ${m.newStock}, ${m.reference}, ${m.reason},
            ${m.staffName}, ${m.timestamp}
          )
          ON CONFLICT (id) DO NOTHING;
        `
        return res.json(200, { success: true })
      }
      default:
        return res.json(400, { success: false, error: `Unknown sync entity: ${entity}` })
    }
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Entity save failed' })
  }
}
