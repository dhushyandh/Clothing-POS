// server/http.ts
async function parseNodeRequest(req) {
  const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost";
  const rawUrl = req.url || "/";
  const parsedUrl = new URL(rawUrl, `http://${host}`);
  const query = {};
  parsedUrl.searchParams.forEach((v, k) => {
    query[k] = v;
  });
  let body = req.body;
  if (body === void 0 && req.method && !["GET", "HEAD", "OPTIONS"].includes(req.method.toUpperCase())) {
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const rawText = Buffer.concat(chunks).toString("utf8").trim();
    if (rawText) {
      try {
        body = JSON.parse(rawText);
      } catch {
        body = { raw: rawText };
      }
    } else {
      body = {};
    }
  }
  const xff = req.headers["x-forwarded-for"];
  const ipStr = Array.isArray(xff) ? xff[0] : typeof xff === "string" ? xff.split(",")[0].trim() : "";
  const ip = ipStr || req.socket?.remoteAddress || "127.0.0.1";
  return {
    method: (req.method || "GET").toUpperCase(),
    url: rawUrl,
    path: parsedUrl.pathname,
    query,
    headers: req.headers,
    body: body || {},
    ip
  };
}
function createNodeResponseWrapper(res) {
  return {
    statusCode: 200,
    setHeader(name, value) {
      res.setHeader(name, value);
    },
    json(status, data) {
      res.statusCode = status;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.end(JSON.stringify(data));
    }
  };
}

// server/db.ts
import { Pool, neon } from "@neondatabase/serverless";

// server/config.ts
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
var __configDir = path.dirname(fileURLToPath(import.meta.url));
var envLoaded = false;
function loadLocalEnvOnce() {
  if (envLoaded) return;
  envLoaded = true;
  if (process.env.VERCEL === "1") return;
  const candidates = [
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "apps", "desktop", ".env"),
    path.resolve(process.cwd(), "..", ".env"),
    path.resolve(process.cwd(), "..", "..", ".env"),
    path.resolve(__configDir, "..", ".env")
  ];
  for (const filePath of candidates) {
    try {
      if (!fs.existsSync(filePath)) continue;
      const content = fs.readFileSync(filePath, "utf8");
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;
        const eqIdx = line.indexOf("=");
        if (eqIdx <= 0) continue;
        const key = line.slice(0, eqIdx).trim();
        let val = line.slice(eqIdx + 1).trim();
        if (val.startsWith('"') && val.endsWith('"') || val.startsWith("'") && val.endsWith("'")) {
          val = val.slice(1, -1);
        }
        if (key && !process.env[key]) {
          process.env[key] = val;
        }
      }
    } catch {
    }
  }
}
function getDatabaseUrl() {
  loadLocalEnvOnce();
  const url = process.env.DATABASE_URL?.trim() || "";
  if (!url) {
    throw new Error("Server configuration error: DATABASE_URL is not set.");
  }
  return url;
}
var g = globalThis;
function getPosAuthSecret() {
  loadLocalEnvOnce();
  const configured = process.env.POS_AUTH_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "production") {
    if (process.env.VERCEL === "1") {
      throw new Error("Server configuration error: POS_AUTH_SECRET must be set in production.");
    }
  }
  if (!g.__alanDevAuthSecret) {
    g.__alanDevAuthSecret = crypto.randomBytes(32).toString("hex");
    console.warn("[ALAN Security] Using ephemeral dev POS_AUTH_SECRET. Set POS_AUTH_SECRET in .env for persistent sessions across restarts.");
  }
  return g.__alanDevAuthSecret;
}

// server/db.ts
var cachedPool = null;
var cachedPoolUrl = "";
function getPool() {
  const url = getDatabaseUrl();
  if (!cachedPool || cachedPoolUrl !== url) {
    cachedPool = new Pool({ connectionString: url });
    cachedPoolUrl = url;
  }
  return cachedPool;
}
function getSql() {
  return neon(getDatabaseUrl());
}
async function withTransaction(fn) {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
    }
    throw err;
  } finally {
    client.release();
  }
}

// server/crypto.ts
import crypto2 from "node:crypto";
function generateId(prefix) {
  return `${prefix}-${crypto2.randomUUID()}`;
}
function generateExclusiveCouponCode() {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = crypto2.randomBytes(6);
  let suffix = "";
  for (let i = 0; i < 6; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `ALAN-${suffix}`;
}
function normalizeCouponCode(raw) {
  let value = String(raw || "").trim();
  if (/^https?:\/\//i.test(value) || /[?&](?:coupon|code)=/i.test(value)) {
    try {
      const parsed = new URL(value.startsWith("http") ? value : `https://alan.local/?${value.replace(/^[/?]+/, "")}`);
      const fromParam = parsed.searchParams.get("coupon") || parsed.searchParams.get("code");
      if (fromParam) {
        value = fromParam;
      }
    } catch {
      const m = value.match(/[?&](?:coupon|code)=([^&#]+)/i);
      if (m?.[1]) {
        value = decodeURIComponent(m[1]);
      }
    }
  }
  return value.trim().toUpperCase().replace(/\s+/g, "");
}
function hashIp(ip) {
  return crypto2.createHash("sha256").update(`alan-ip:${ip}`).digest("hex").slice(0, 24);
}
function normalizePhone(phone) {
  if (!phone) return "";
  const digits = String(phone).replace(/\D/g, "");
  if (digits.length > 10) {
    return digits.slice(-10);
  }
  return digits;
}
function normalizeInstagramHandle(handle) {
  if (!handle) return "";
  return String(handle).trim().replace(/^@+/, "").toLowerCase();
}
function hashPassword(secret) {
  const salt = crypto2.randomBytes(16).toString("hex");
  const derived = crypto2.scryptSync(secret, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}
function verifyPassword(secret, storedHash) {
  if (!secret || !storedHash || !storedHash.startsWith("scrypt:")) return false;
  const parts = storedHash.split(":");
  if (parts.length !== 3) return false;
  const [, salt, hexDigest] = parts;
  const expected = Buffer.from(hexDigest, "hex");
  const actual = crypto2.scryptSync(secret, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto2.timingSafeEqual(expected, actual);
}
function hmacSign(data, secret) {
  return crypto2.createHmac("sha256", secret).update(data).digest("base64url");
}
function constantTimeCompareStr(a, b) {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto2.timingSafeEqual(bufA, bufB);
}
function signSessionToken(user, authSecret, ttlSeconds = 43200) {
  const now = Math.floor(Date.now() / 1e3);
  const payload = {
    v: 1,
    sub: user.id,
    role: user.role,
    name: user.name,
    iat: now,
    exp: now + ttlSeconds
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = hmacSign(`ALNSESS.${encoded}`, authSecret);
  return `ALNSESS.${encoded}.${sig}`;
}
function verifySessionToken(token, authSecret, nowUnix = Math.floor(Date.now() / 1e3)) {
  if (!token || typeof token !== "string") return { valid: false };
  const parts = token.trim().split(".");
  if (parts.length !== 3 || parts[0] !== "ALNSESS") return { valid: false };
  const expectedSig = hmacSign(`ALNSESS.${parts[1]}`, authSecret);
  if (!constantTimeCompareStr(parts[2], expectedSig)) return { valid: false };
  try {
    const parsed = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    if (!parsed.sub || typeof parsed.exp !== "number" || parsed.exp < nowUnix) {
      return { valid: false };
    }
    return { valid: true, payload: parsed };
  } catch {
    return { valid: false };
  }
}

// server/auth.ts
function isAdminRole(role) {
  return String(role || "").toLowerCase().includes("admin");
}
async function authenticateRequest(req) {
  const authHeader = req.headers["authorization"];
  const headerStr = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!headerStr || !headerStr.startsWith("Bearer ")) {
    return null;
  }
  const token = headerStr.slice(7).trim();
  const verified = verifySessionToken(token, getPosAuthSecret());
  if (!verified.valid || !verified.payload) {
    return null;
  }
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT id, name, username, role, email, status
      FROM staff
      WHERE id = ${verified.payload.sub}
      LIMIT 1;
    `;
    const staffRow = rows[0];
    if (!staffRow || String(staffRow.status).toLowerCase() !== "active") {
      return null;
    }
    return {
      id: staffRow.id,
      name: staffRow.name,
      username: staffRow.username,
      role: staffRow.role,
      email: staffRow.email || "",
      isAdmin: isAdminRole(staffRow.role)
    };
  } catch {
    return null;
  }
}
async function requireStaffAuth(req, res, options = {}) {
  const staff = await authenticateRequest(req);
  if (!staff) {
    res.json(401, {
      success: false,
      errorCode: "UNAUTHORIZED",
      error: "Valid server session authentication required."
    });
    return null;
  }
  if (options.adminOnly && !staff.isAdmin) {
    try {
      const sql = getSql();
      await sql`
        INSERT INTO reward_audit_logs (id, event_type, severity, actor_type, actor_id, actor_name, ip_hash, details)
        VALUES (
          ${generateId("aud")},
          'AUTH_DENIED',
          'warning',
          'cashier',
          ${staff.id},
          ${staff.name},
          ${hashIp(req.ip)},
          ${JSON.stringify({ path: req.path, method: req.method, role: staff.role })}
        );
      `;
    } catch {
    }
    res.json(403, {
      success: false,
      errorCode: "FORBIDDEN",
      error: "Administrator authorization required for this action."
    });
    return null;
  }
  return staff;
}

// server/rateLimit.ts
var memBuckets = /* @__PURE__ */ new Map();
async function checkRateLimit(bucketKey, maxRequests, windowSeconds) {
  try {
    const sql = getSql();
    const rows = await sql`
      INSERT INTO reward_rate_limits (bucket_key, request_count, window_expires_at)
      VALUES (${bucketKey}, 1, NOW() + (${windowSeconds} * INTERVAL '1 second'))
      ON CONFLICT (bucket_key) DO UPDATE SET
        request_count = CASE
          WHEN reward_rate_limits.window_expires_at < NOW() THEN 1
          ELSE reward_rate_limits.request_count + 1
        END,
        window_expires_at = CASE
          WHEN reward_rate_limits.window_expires_at < NOW() THEN NOW() + (${windowSeconds} * INTERVAL '1 second')
          ELSE reward_rate_limits.window_expires_at
        END
      RETURNING request_count;
    `;
    const count = Number(rows[0]?.request_count || 1);
    return {
      allowed: count <= maxRequests,
      remaining: Math.max(0, maxRequests - count)
    };
  } catch {
    const now = Date.now();
    const cur = memBuckets.get(bucketKey);
    if (!cur || cur.expiresAtMs < now) {
      memBuckets.set(bucketKey, { count: 1, expiresAtMs: now + windowSeconds * 1e3 });
      return { allowed: true, remaining: maxRequests - 1 };
    }
    cur.count += 1;
    return { allowed: cur.count <= maxRequests, remaining: Math.max(0, maxRequests - cur.count) };
  }
}

// server/handlers/authHandlers.ts
async function handleLogin(req, res) {
  const rl = await checkRateLimit(`login:${req.ip}`, 20, 60);
  if (!rl.allowed) {
    return res.json(429, { success: false, error: "Too many login attempts. Try again in a minute." });
  }
  const identifier = String(req.body?.email || req.body?.username || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const pin = String(req.body?.pin || "");
  const secretInput = password || pin;
  if (!identifier || !secretInput) {
    return res.json(400, { success: false, error: "Email/username and password or PIN are required." });
  }
  const sql = getSql();
  const rows = await sql`
    SELECT id, name, username, role, title, phone, email, status, password_hash, pin_hash
    FROM staff
    WHERE LOWER(email) = ${identifier} OR LOWER(username) = ${identifier}
    LIMIT 1;
  `;
  const staff = rows[0];
  if (!staff) {
    return res.json(401, { success: false, error: "Invalid staff credentials." });
  }
  if (String(staff.status).toLowerCase() !== "active") {
    return res.json(403, { success: false, error: "This staff account is inactive." });
  }
  const passOk = verifyPassword(secretInput, staff.password_hash);
  const pinOk = verifyPassword(secretInput, staff.pin_hash);
  if (!passOk && !pinOk) {
    return res.json(401, { success: false, error: "Invalid staff password or PIN." });
  }
  await sql`
    UPDATE staff
    SET last_sign_in = ${(/* @__PURE__ */ new Date()).toLocaleString("en-IN")},
        today_checked_in = TRUE
    WHERE id = ${staff.id};
  `;
  const token = signSessionToken(
    { id: staff.id, role: staff.role, name: staff.name },
    getPosAuthSecret()
  );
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
      authProvider: "local"
    }
  });
}
async function handleGoogleAuth(req, res) {
  const accessToken = String(req.body?.accessToken || "").trim();
  if (!accessToken) {
    return res.json(400, { success: false, error: "Google access token is required." });
  }
  let profile = null;
  try {
    const googleRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (!googleRes.ok) {
      return res.json(401, { success: false, error: "Google token verification failed." });
    }
    profile = await googleRes.json();
  } catch {
    return res.json(502, { success: false, error: "Unable to reach Google authentication servers." });
  }
  if (!profile?.email) {
    return res.json(401, { success: false, error: "Google account email not verified." });
  }
  const emailLower = String(profile.email).toLowerCase();
  const sql = getSql();
  const existing = await sql`
    SELECT id, name, username, role, email, status
    FROM staff
    WHERE LOWER(email) = ${emailLower}
    LIMIT 1;
  `;
  let staffRow = existing[0];
  if (!staffRow) {
    let role = "Admin";
    if (emailLower.includes("cashier1") || emailLower.includes("pos1")) role = "Cashier 1";
    else if (emailLower.includes("cashier2") || emailLower.includes("pos2")) role = "Cashier 2";
    else if (emailLower.includes("cashier")) role = "Cashier 1";
    const username = emailLower.split("@")[0].replace(/[^a-z0-9_.-]/g, "").slice(0, 48);
    const id = `staff-google-${Date.now()}`;
    const displayName = profile.name || username;
    const inserted = await sql`
      INSERT INTO staff (id, name, username, role, title, email, status, today_checked_in, password_hash, pin_hash)
      VALUES (
        ${id},
        ${displayName},
        ${username},
        ${role},
        ${role === "Admin" ? "Store Administrator" : "POS Cashier"},
        ${emailLower},
        'Active',
        TRUE,
        ${hashPassword(cryptoRandomFallback())},
        ${hashPassword(cryptoRandomFallback())}
      )
      ON CONFLICT (username) DO UPDATE SET
        email = EXCLUDED.email,
        last_sign_in = ${(/* @__PURE__ */ new Date()).toLocaleString("en-IN")}
      RETURNING id, name, username, role, email, status;
    `;
    staffRow = inserted[0];
  }
  if (String(staffRow.status).toLowerCase() !== "active") {
    return res.json(403, { success: false, error: "Staff profile is deactivated." });
  }
  const token = signSessionToken(
    { id: staffRow.id, role: staffRow.role, name: staffRow.name },
    getPosAuthSecret()
  );
  return res.json(200, {
    success: true,
    token,
    user: {
      id: staffRow.id,
      name: staffRow.name,
      email: staffRow.email,
      avatar: profile.picture,
      role: staffRow.role,
      authProvider: "google"
    }
  });
}
function cryptoRandomFallback() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
async function handleSessionCheck(req, res) {
  const staff = await authenticateRequest(req);
  if (!staff) {
    return res.json(401, { success: false, authenticated: false });
  }
  return res.json(200, {
    success: true,
    authenticated: true,
    user: staff
  });
}
async function handleUpdateStaffCredential(req, res) {
  const admin = await requireStaffAuth(req, res, { adminOnly: true });
  if (!admin) return;
  const targetId = String(req.body?.staffId || admin.id);
  const newPassword = String(req.body?.password || "");
  const newPin = String(req.body?.pin || "");
  if (!newPassword && !newPin) {
    return res.json(400, { success: false, error: "Provide password or PIN to update." });
  }
  if (newPassword && newPassword.length < 4) {
    return res.json(400, { success: false, error: "Password must be at least 4 characters." });
  }
  const sql = getSql();
  if (newPassword) {
    await sql`UPDATE staff SET password_hash = ${hashPassword(newPassword)} WHERE id = ${targetId};`;
  }
  if (newPin) {
    await sql`UPDATE staff SET pin_hash = ${hashPassword(newPin)} WHERE id = ${targetId};`;
  }
  return res.json(200, { success: true, message: "Credentials updated securely." });
}

// server/handlers/posSyncHandlers.ts
async function handlePosSync(req, res) {
  const staff = await requireStaffAuth(req, res);
  if (!staff) return;
  try {
    const sql = getSql();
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
      `
    ]);
    const variantsByProd = {};
    for (const v of variants) {
      if (!variantsByProd[v.productId]) variantsByProd[v.productId] = [];
      variantsByProd[v.productId].push(v);
    }
    const mappedProducts = products.map((p) => ({
      ...p,
      variants: variantsByProd[p.id] || []
    }));
    const mappedSales = sales.map((s) => ({
      ...s,
      items: typeof s.items === "string" ? JSON.parse(s.items) : s.items,
      splitDetails: typeof s.splitDetails === "string" ? JSON.parse(s.splitDetails) : s.splitDetails
    }));
    const mappedReturns = returns.map((r) => ({
      ...r,
      returnedItems: typeof r.returnedItems === "string" ? JSON.parse(r.returnedItems) : r.returnedItems
    }));
    const mappedExchanges = exchanges.map((e) => ({
      ...e,
      returnedItem: typeof e.returnedItem === "string" ? JSON.parse(e.returnedItem) : e.returnedItem,
      replacementItem: typeof e.replacementItem === "string" ? JSON.parse(e.replacementItem) : e.replacementItem
    }));
    return res.json(200, {
      success: true,
      counts: {
        products: mappedProducts.length,
        categories: categories.length,
        customers: customers.length,
        vendors: vendors.length,
        sales: mappedSales.length,
        returns: mappedReturns.length,
        exchanges: mappedExchanges.length
      },
      data: {
        products: mappedProducts,
        categories,
        customers,
        vendors,
        sales: mappedSales,
        returns: mappedReturns,
        exchanges: mappedExchanges
      }
    });
  } catch (err) {
    return res.json(500, { success: false, error: err?.message || "Cloud sync failed" });
  }
}
async function handlePosSaveEntity(req, res) {
  const staff = await requireStaffAuth(req, res);
  if (!staff) return;
  const entity = String(req.body?.entity || "");
  const payload = req.body?.payload;
  if (!entity || !payload) {
    return res.json(400, { success: false, error: "Missing entity or payload" });
  }
  const sql = getSql();
  try {
    switch (entity) {
      case "product": {
        const p = payload;
        await sql`
          INSERT INTO products (
            id, sku, name, barcode, barcode_mode, has_separate_size_stock,
            category_id, category_name, purchase_price, selling_price,
            gst_percent, current_stock, min_stock_threshold, size, color, image_url, status
          ) VALUES (
            ${p.id}, ${p.sku}, ${p.name}, ${p.barcode}, ${p.barcodeMode}, ${!!p.hasSeparateSizeStock},
            ${p.categoryId}, ${p.categoryName}, ${p.purchasePrice}, ${p.sellingPrice},
            ${p.gstPercent}, ${p.currentStock}, ${p.minStockThreshold}, ${p.size || null}, ${p.color || null}, ${p.imageUrl || null}, ${p.status || "active"}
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
        `;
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
            `;
          }
        }
        return res.json(200, { success: true });
      }
      case "deleteProduct": {
        await sql`DELETE FROM products WHERE id = ${String(payload.id)};`;
        return res.json(200, { success: true });
      }
      case "category": {
        const c = payload;
        await sql`
          INSERT INTO categories (id, code, name, default_gst_percent, description, status)
          VALUES (${c.id}, ${c.code}, ${c.name}, ${c.defaultGstPercent}, ${c.description || null}, ${c.status || "active"})
          ON CONFLICT (id) DO UPDATE SET
            code = EXCLUDED.code,
            name = EXCLUDED.name,
            default_gst_percent = EXCLUDED.default_gst_percent,
            description = EXCLUDED.description,
            status = EXCLUDED.status,
            updated_at = CURRENT_TIMESTAMP;
        `;
        return res.json(200, { success: true });
      }
      case "customer": {
        const c = payload;
        await sql`
          INSERT INTO customers (id, name, phone, email, address, total_spent, total_visits, loyalty_points, last_visit)
          VALUES (${c.id}, ${c.name}, ${c.phone}, ${c.email || null}, ${c.address || null}, ${c.totalSpent || 0}, ${c.totalVisits || 0}, ${c.loyaltyPoints || 0}, ${c.lastVisit || "Today"})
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
        `;
        return res.json(200, { success: true });
      }
      case "vendor": {
        const v = payload;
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
        `;
        return res.json(200, { success: true });
      }
      case "sale": {
        const s = payload;
        await sql`
          INSERT INTO sales (
            id, invoice_no, billing_mode, sale_date, customer_id, customer_name, customer_phone,
            subtotal, item_discount_total, bill_discount, tax_total, grand_total, payment_method,
            split_details, cashier_name, status, return_status, is_paid, paid_at,
            customer_visits_count, customer_loyalty_points, claimed_gift, total_savings,
            coupon_discount, coupon_code, coupon_id, influencer_id, manual_discount_percent, discount_authorized_by,
            notes, items
          ) VALUES (
            ${s.id}, ${s.invoiceNo}, ${s.billingMode || "GST"}, ${s.date}, ${s.customerId || null},
            ${s.customerName}, ${s.customerPhone || null}, ${s.subtotal}, ${s.itemDiscountTotal || 0},
            ${s.billDiscount || 0}, ${s.taxTotal || 0}, ${s.grandTotal}, ${s.paymentMethod},
            ${s.splitDetails ? JSON.stringify(s.splitDetails) : null}, ${s.cashierName}, ${s.status || "Completed"},
            ${s.returnStatus || "None"}, ${s.isPaid !== false}, ${s.paidAt || s.date}, ${s.customerVisitsCount || 1},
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
        `;
        return res.json(200, { success: true });
      }
      case "saleStatus": {
        await sql`
          UPDATE sales
          SET status = ${payload.status},
              return_status = ${payload.returnStatus || "None"}
          WHERE invoice_no = ${payload.invoiceNo};
        `;
        return res.json(200, { success: true });
      }
      case "return": {
        const r = payload;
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
        `;
        return res.json(200, { success: true });
      }
      case "exchange": {
        const e = payload;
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
        `;
        return res.json(200, { success: true });
      }
      case "stockMovement": {
        const m = payload;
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
        `;
        return res.json(200, { success: true });
      }
      default:
        return res.json(400, { success: false, error: `Unknown sync entity: ${entity}` });
    }
  } catch (err) {
    return res.json(500, { success: false, error: err?.message || "Entity save failed" });
  }
}

// server/couponRules.ts
function computeCouponDisplayStatus(coupon, now = /* @__PURE__ */ new Date()) {
  if (coupon.status !== "active") return "Disabled";
  if (coupon.coupon_type === "exclusive" && Number(coupon.redemption_count) >= 1) {
    return "Redeemed";
  }
  if (Number(coupon.redemption_count) >= Number(coupon.max_redemptions)) {
    return "Limit reached";
  }
  const nowMs = now.getTime();
  if (new Date(coupon.starts_at).getTime() > nowMs) return "Scheduled";
  if (new Date(coupon.expires_at).getTime() < nowMs) return "Expired";
  return "Active";
}
function evaluateCouponEligibility(input) {
  const now = input.now || /* @__PURE__ */ new Date();
  const { coupon, cartItems } = input;
  const netSubtotalPaise = cartItems.reduce(
    (sum, item) => sum + Math.max(0, (item.unitPricePaise - item.itemDiscountPaise) * item.qty),
    0
  );
  const fail = (errorCode, message) => ({
    valid: false,
    errorCode,
    message,
    subtotalPaise: netSubtotalPaise,
    discountAppliedPaise: 0
  });
  if (!coupon || coupon.status !== "active") {
    return fail("INVALID_OR_INACTIVE", "Invalid or inactive coupon.");
  }
  const nowMs = now.getTime();
  if (new Date(coupon.starts_at).getTime() > nowMs) {
    return fail("SCHEDULED", "Invalid or inactive coupon.");
  }
  if (new Date(coupon.expires_at).getTime() < nowMs) {
    return fail("EXPIRED", "This coupon has expired.");
  }
  if (coupon.coupon_type === "exclusive" && Number(coupon.redemption_count) >= 1) {
    return fail("ALREADY_REDEEMED", "This coupon has already been redeemed.");
  }
  if (Number(coupon.redemption_count) >= Number(coupon.max_redemptions)) {
    return fail("LIMIT_REACHED", "Redemption limit reached.");
  }
  const assignedCustId = coupon.assigned_customer_id || null;
  const assignedPhone = normalizePhone(coupon.assigned_customer_phone);
  const actualCustId = input.customerId || null;
  const actualPhone = normalizePhone(input.customerPhone);
  if (assignedCustId || assignedPhone) {
    const idOk = Boolean(assignedCustId && actualCustId && assignedCustId === actualCustId);
    const phoneOk = Boolean(assignedPhone && actualPhone && assignedPhone === actualPhone);
    if (!idOk && !phoneOk) {
      return fail("CUSTOMER_MISMATCH", "This coupon belongs to another customer.");
    }
  }
  if (coupon.one_per_customer) {
    if (!actualCustId && actualPhone.length < 7) {
      return fail(
        "CUSTOMER_REQUIRED",
        "Select or enter customer mobile number to validate this one-per-customer coupon."
      );
    }
    if ((input.customerAlreadyRedeemedCount || 0) > 0) {
      return fail("CUSTOMER_ALREADY_USED", "This customer has already used this coupon.");
    }
  }
  if (cartItems.length === 0 || netSubtotalPaise <= 0) {
    return fail("EMPTY_CART", "Add products to the bill before applying a coupon.");
  }
  const hasItemDiscount = cartItems.some((i) => i.itemDiscountPaise > 0);
  const hasOtherDiscount = input.manualDiscountPercent > 0 || hasItemDiscount || input.hasGiftOrVoucher;
  if (!coupon.allow_stacking && hasOtherDiscount) {
    return fail(
      "STACKING_DISABLED",
      "Coupons cannot be combined with manual or item discounts unless stacking is enabled."
    );
  }
  if (coupon.min_purchase_paise > 0 && netSubtotalPaise < coupon.min_purchase_paise) {
    return fail("MIN_PURCHASE_NOT_REACHED", "Minimum purchase amount not reached.");
  }
  const pct = Math.min(100, Math.max(1, Number(coupon.discount_percent)));
  let discountAppliedPaise = Math.round(netSubtotalPaise * pct / 100);
  if (typeof coupon.max_discount_paise === "number" && coupon.max_discount_paise > 0) {
    discountAppliedPaise = Math.min(discountAppliedPaise, coupon.max_discount_paise);
  }
  discountAppliedPaise = Math.max(0, Math.min(discountAppliedPaise, netSubtotalPaise));
  return {
    valid: true,
    message: "Coupon applied successfully.",
    subtotalPaise: netSubtotalPaise,
    discountAppliedPaise
  };
}

// server/handlers/influencerCouponHandlers.ts
async function writeCouponAuditLog(queryFn, entry) {
  await queryFn(
    `INSERT INTO coupon_audit_logs (
       id, event_type, severity, coupon_id, influencer_id,
       actor_id, actor_name, ip_hash, details
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb);`,
    [
      generateId("caud"),
      entry.eventType,
      entry.severity || "info",
      entry.couponId || null,
      entry.influencerId || null,
      entry.actorId || null,
      entry.actorName || null,
      entry.ipHash || null,
      JSON.stringify(entry.details || {})
    ]
  );
}
function parseCouponRow(row) {
  return {
    id: row.id,
    coupon_name: row.coupon_name,
    coupon_code: row.coupon_code,
    coupon_type: row.coupon_type,
    influencer_id: row.influencer_id || null,
    assigned_customer_id: row.assigned_customer_id || null,
    assigned_customer_name: row.assigned_customer_name || null,
    assigned_customer_phone: row.assigned_customer_phone || null,
    discount_percent: Number(row.discount_percent),
    min_purchase_paise: Number(row.min_purchase_paise || 0),
    max_discount_paise: row.max_discount_paise !== null && row.max_discount_paise !== void 0 ? Number(row.max_discount_paise) : null,
    starts_at: row.starts_at,
    expires_at: row.expires_at,
    max_redemptions: Number(row.max_redemptions || 1),
    redemption_count: Number(row.redemption_count || 0),
    one_per_customer: Boolean(row.one_per_customer),
    allow_stacking: Boolean(row.allow_stacking),
    status: row.status
  };
}
async function buildAuthoritativeCartItems(queryFn, rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) return [];
  const productIds = Array.from(
    new Set(
      rawItems.map((i) => String(i.productId || i.product?.id || "").trim()).filter((id) => id && !id.startsWith("gift-"))
    )
  );
  const dbProducts = /* @__PURE__ */ new Map();
  if (productIds.length > 0) {
    const res = await queryFn(
      `SELECT id, CAST(selling_price AS FLOAT) as selling_price, CAST(gst_percent AS FLOAT) as gst_percent
       FROM products WHERE id = ANY($1::varchar[]);`,
      [productIds]
    );
    for (const r of res.rows) {
      dbProducts.set(String(r.id), {
        sellingPrice: Number(r.selling_price || 0),
        gstPercent: Number(r.gst_percent || 0)
      });
    }
  }
  const out = [];
  for (const item of rawItems) {
    const productId = String(item.productId || item.product?.id || "").trim();
    if (!productId || productId.startsWith("gift-")) continue;
    const qty = Math.max(1, Math.floor(Number(item.qty || 1)));
    const dbMatch = dbProducts.get(productId);
    const unitPrice = dbMatch ? dbMatch.sellingPrice : Math.max(0, Number(item.unitPrice ?? item.price ?? item.product?.sellingPrice ?? 0));
    const gstPercent = dbMatch ? dbMatch.gstPercent : Math.max(0, Number(item.gstPercent ?? item.product?.gstPercent ?? 0));
    const itemDiscount = Math.max(
      0,
      Math.min(unitPrice, Number(item.discountAmount ?? item.discount ?? 0))
    );
    out.push({
      productId,
      unitPricePaise: Math.round(unitPrice * 100),
      qty,
      itemDiscountPaise: Math.round(itemDiscount * 100),
      gstPercent
    });
  }
  return out;
}
async function countCustomerRedemptionsForCoupon(queryFn, couponId, customerId, customerPhone) {
  const normPhone = normalizePhone(customerPhone);
  if (!customerId && normPhone.length < 7) return 0;
  if (customerId && normPhone.length >= 7) {
    const res2 = await queryFn(
      `SELECT COUNT(*)::int as cnt
       FROM coupon_redemptions
       WHERE coupon_id = $1
         AND status = 'redeemed'
         AND (customer_id = $2 OR customer_phone_normalized = $3);`,
      [couponId, customerId, normPhone]
    );
    return Number(res2.rows[0]?.cnt || 0);
  }
  if (customerId) {
    const res2 = await queryFn(
      `SELECT COUNT(*)::int as cnt
       FROM coupon_redemptions
       WHERE coupon_id = $1 AND status = 'redeemed' AND customer_id = $2;`,
      [couponId, customerId]
    );
    return Number(res2.rows[0]?.cnt || 0);
  }
  const res = await queryFn(
    `SELECT COUNT(*)::int as cnt
     FROM coupon_redemptions
     WHERE coupon_id = $1 AND status = 'redeemed' AND customer_phone_normalized = $2;`,
    [couponId, normPhone]
  );
  return Number(res.rows[0]?.cnt || 0);
}
async function handleListInfluencers(req, res) {
  const staff = await requireStaffAuth(req, res);
  if (!staff) return;
  const search = String(req.query.search || "").trim().toLowerCase();
  const statusFilter = String(req.query.status || "").trim().toLowerCase();
  try {
    const sql = getSql();
    const [infRows, couponRows, redemptionRows] = await Promise.all([
      sql`SELECT * FROM influencers ORDER BY created_at DESC;`,
      sql`SELECT * FROM coupons ORDER BY created_at DESC;`,
      sql`SELECT * FROM coupon_redemptions WHERE status = 'redeemed' ORDER BY redeemed_at DESC;`
    ]);
    const now = /* @__PURE__ */ new Date();
    const mapped = infRows.filter((inf) => {
      if (statusFilter && inf.status !== statusFilter) return false;
      if (search) {
        const hay = `${inf.name} ${inf.instagram_username || ""} ${inf.phone || ""}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    }).map((inf) => {
      const assocCoupons = couponRows.filter((c) => c.influencer_id === inf.id);
      const assocRedemptions = redemptionRows.filter((r) => r.influencer_id === inf.id);
      const activeOffers = assocCoupons.filter(
        (c) => computeCouponDisplayStatus(parseCouponRow(c), now) === "Active"
      ).length;
      const expiredOffers = assocCoupons.filter(
        (c) => computeCouponDisplayStatus(parseCouponRow(c), now) === "Expired"
      ).length;
      const totalSalesPaise = assocRedemptions.reduce(
        (s, r) => s + Number(r.bill_final_total_paise || 0),
        0
      );
      const totalDiscountsPaise = assocRedemptions.reduce(
        (s, r) => s + Number(r.discount_applied_paise || 0),
        0
      );
      return {
        id: inf.id,
        name: inf.name,
        instagramUsername: inf.instagram_username ? `@${normalizeInstagramHandle(inf.instagram_username)}` : "",
        phone: inf.phone || "",
        socialProfileUrl: inf.social_profile_url || "",
        notes: inf.notes || "",
        status: inf.status,
        couponsCount: assocCoupons.length,
        activeOffers,
        expiredOffers,
        totalRedemptions: assocRedemptions.length,
        totalSalesGeneratedRupees: Number((totalSalesPaise / 100).toFixed(2)),
        totalDiscountsProvidedRupees: Number((totalDiscountsPaise / 100).toFixed(2)),
        createdAt: inf.created_at
      };
    });
    return res.json(200, { success: true, influencers: mapped });
  } catch (err) {
    return res.json(500, { success: false, error: err?.message || "Failed to load influencers" });
  }
}
async function handleGetInfluencerProfile(req, res, influencerId) {
  const staff = await requireStaffAuth(req, res);
  if (!staff) return;
  try {
    const sql = getSql();
    const [infRows, couponRows, redemptionRows] = await Promise.all([
      sql`SELECT * FROM influencers WHERE id = ${influencerId} LIMIT 1;`,
      sql`SELECT * FROM coupons WHERE influencer_id = ${influencerId} ORDER BY created_at DESC;`,
      sql`
        SELECT cr.*, c.coupon_name, c.coupon_code
        FROM coupon_redemptions cr
        JOIN coupons c ON c.id = cr.coupon_id
        WHERE cr.influencer_id = ${influencerId}
        ORDER BY cr.redeemed_at DESC
        LIMIT 200;
      `
    ]);
    const inf = infRows[0];
    if (!inf) {
      return res.json(404, { success: false, error: "Influencer not found." });
    }
    const now = /* @__PURE__ */ new Date();
    const mappedCoupons = couponRows.map((c) => {
      const parsed = parseCouponRow(c);
      return {
        id: c.id,
        couponName: c.coupon_name,
        couponCode: c.coupon_code,
        couponType: c.coupon_type,
        discountPercent: Number(c.discount_percent),
        maxRedemptions: Number(c.max_redemptions),
        redemptionCount: Number(c.redemption_count),
        startsAt: c.starts_at,
        expiresAt: c.expires_at,
        displayStatus: computeCouponDisplayStatus(parsed, now),
        status: c.status
      };
    });
    const activeRedemptions = redemptionRows.filter((r) => r.status === "redeemed");
    const totalSalesPaise = activeRedemptions.reduce(
      (s, r) => s + Number(r.bill_final_total_paise || 0),
      0
    );
    const totalDiscountsPaise = activeRedemptions.reduce(
      (s, r) => s + Number(r.discount_applied_paise || 0),
      0
    );
    return res.json(200, {
      success: true,
      profile: {
        id: inf.id,
        name: inf.name,
        instagramUsername: inf.instagram_username ? `@${normalizeInstagramHandle(inf.instagram_username)}` : "",
        phone: inf.phone || "",
        socialProfileUrl: inf.social_profile_url || "",
        notes: inf.notes || "",
        status: inf.status,
        createdAt: inf.created_at,
        totalRedemptions: activeRedemptions.length,
        totalSalesGeneratedRupees: Number((totalSalesPaise / 100).toFixed(2)),
        totalDiscountsProvidedRupees: Number((totalDiscountsPaise / 100).toFixed(2)),
        activeOffers: mappedCoupons.filter((c) => c.displayStatus === "Active").length,
        expiredOffers: mappedCoupons.filter((c) => c.displayStatus === "Expired").length,
        coupons: mappedCoupons,
        redemptions: redemptionRows.map((r) => ({
          id: r.id,
          couponCode: r.coupon_code,
          couponName: r.coupon_name,
          invoiceNo: r.invoice_no,
          customerName: r.customer_name,
          cashierName: r.cashier_name,
          discountAppliedRupees: Number(r.discount_applied_paise) / 100,
          billFinalTotalRupees: Number(r.bill_final_total_paise) / 100,
          status: r.status,
          redeemedAt: r.redeemed_at
        }))
      }
    });
  } catch (err) {
    return res.json(500, { success: false, error: err?.message || "Failed to load influencer profile" });
  }
}
async function handleCreateInfluencer(req, res) {
  const staff = await requireStaffAuth(req, res, { adminOnly: true });
  if (!staff) return;
  const b = req.body || {};
  const name = String(b.name || "").trim();
  if (!name) {
    return res.json(400, { success: false, error: "Influencer name is required." });
  }
  const id = generateId("inf");
  const ig = normalizeInstagramHandle(b.instagramUsername) || null;
  const phone = String(b.phone || "").trim() || null;
  const socialUrl = String(b.socialProfileUrl || "").trim() || null;
  const notes = String(b.notes || "").trim() || null;
  const status = b.status === "inactive" ? "inactive" : "active";
  try {
    const ipH = hashIp(req.ip);
    await withTransaction(async (client) => {
      const q = (text, params) => client.query(text, params);
      await q(
        `INSERT INTO influencers (
           id, name, instagram_username, phone, social_profile_url, notes, status, created_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8);`,
        [id, name, ig, phone, socialUrl, notes, status, staff.id]
      );
      await writeCouponAuditLog(q, {
        eventType: "INFLUENCER_CREATED",
        severity: "info",
        influencerId: id,
        actorId: staff.id,
        actorName: staff.name,
        ipHash: ipH,
        details: { name, instagramUsername: ig, status }
      });
    });
    return res.json(201, { success: true, influencerId: id });
  } catch (err) {
    return res.json(500, { success: false, error: err?.message || "Failed to create influencer" });
  }
}
async function handleUpdateInfluencer(req, res, influencerId) {
  const staff = await requireStaffAuth(req, res, { adminOnly: true });
  if (!staff) return;
  const b = req.body || {};
  try {
    const ipH = hashIp(req.ip);
    await withTransaction(async (client) => {
      const q = (text, params) => client.query(text, params);
      const curRes = await q(`SELECT * FROM influencers WHERE id = $1 LIMIT 1;`, [influencerId]);
      const cur = curRes.rows[0];
      if (!cur) throw new Error("Influencer not found");
      const nextName = b.name !== void 0 ? String(b.name).trim() || cur.name : cur.name;
      const nextIg = b.instagramUsername !== void 0 ? normalizeInstagramHandle(b.instagramUsername) || null : cur.instagram_username;
      const nextPhone = b.phone !== void 0 ? String(b.phone || "").trim() || null : cur.phone;
      const nextSocial = b.socialProfileUrl !== void 0 ? String(b.socialProfileUrl || "").trim() || null : cur.social_profile_url;
      const nextNotes = b.notes !== void 0 ? String(b.notes || "").trim() || null : cur.notes;
      const nextStatus = b.status === "inactive" ? "inactive" : b.status === "active" ? "active" : cur.status;
      await q(
        `UPDATE influencers
         SET name = $1,
             instagram_username = $2,
             phone = $3,
             social_profile_url = $4,
             notes = $5,
             status = $6,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $7;`,
        [nextName, nextIg, nextPhone, nextSocial, nextNotes, nextStatus, influencerId]
      );
      await writeCouponAuditLog(q, {
        eventType: "INFLUENCER_UPDATED",
        severity: "info",
        influencerId,
        actorId: staff.id,
        actorName: staff.name,
        ipHash: ipH,
        details: { name: nextName, status: nextStatus }
      });
    });
    return res.json(200, { success: true });
  } catch (err) {
    return res.json(400, { success: false, error: err?.message || "Failed to update influencer" });
  }
}
async function handleListCoupons(req, res) {
  const staff = await requireStaffAuth(req, res);
  if (!staff) return;
  const search = String(req.query.search || "").trim().toLowerCase();
  const statusFilter = String(req.query.status || "").trim();
  const influencerFilter = String(req.query.influencerId || "").trim();
  const fromDate = String(req.query.fromDate || "").trim();
  const toDate = String(req.query.toDate || "").trim();
  try {
    const sql = getSql();
    const [couponRows, redemptionRows] = await Promise.all([
      sql`
        SELECT c.*, i.name as influencer_name, i.instagram_username as influencer_ig
        FROM coupons c
        LEFT JOIN influencers i ON i.id = c.influencer_id
        ORDER BY c.created_at DESC;
      `,
      sql`SELECT * FROM coupon_redemptions WHERE status = 'redeemed';`
    ]);
    const now = /* @__PURE__ */ new Date();
    const fromMs = fromDate ? (/* @__PURE__ */ new Date(`${fromDate}T00:00:00`)).getTime() : null;
    const toMs = toDate ? (/* @__PURE__ */ new Date(`${toDate}T23:59:59.999`)).getTime() : null;
    const mappedAll = couponRows.map((c) => {
      const displayStatus = computeCouponDisplayStatus(parseCouponRow(c), now);
      return {
        id: c.id,
        couponName: c.coupon_name,
        couponCode: c.coupon_code,
        couponType: c.coupon_type,
        influencerId: c.influencer_id || null,
        influencerName: c.influencer_name || null,
        influencerIg: c.influencer_ig ? `@${normalizeInstagramHandle(c.influencer_ig)}` : null,
        assignedCustomerId: c.assigned_customer_id || null,
        assignedCustomerName: c.assigned_customer_name || null,
        assignedCustomerPhone: c.assigned_customer_phone || null,
        discountPercent: Number(c.discount_percent),
        minPurchaseRupees: Number(c.min_purchase_paise || 0) / 100,
        maxDiscountRupees: c.max_discount_paise !== null && c.max_discount_paise !== void 0 ? Number(c.max_discount_paise) / 100 : null,
        startsAt: c.starts_at,
        expiresAt: c.expires_at,
        maxRedemptions: Number(c.max_redemptions),
        redemptionCount: Number(c.redemption_count),
        onePerCustomer: Boolean(c.one_per_customer),
        allowStacking: Boolean(c.allow_stacking),
        status: c.status,
        displayStatus,
        notes: c.notes || "",
        createdAt: c.created_at
      };
    });
    const filteredCoupons = mappedAll.filter((c) => {
      if (influencerFilter && c.influencerId !== influencerFilter) return false;
      if (statusFilter && c.displayStatus !== statusFilter) return false;
      if (fromMs && new Date(c.createdAt).getTime() < fromMs) return false;
      if (toMs && new Date(c.createdAt).getTime() > toMs) return false;
      if (search) {
        const hay = `${c.couponCode} ${c.couponName} ${c.influencerName || ""} ${c.assignedCustomerName || ""} ${c.assignedCustomerPhone || ""}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });
    const filteredRedemptions = redemptionRows.filter((r) => {
      if (influencerFilter && r.influencer_id !== influencerFilter) return false;
      if (fromMs && new Date(r.redeemed_at).getTime() < fromMs) return false;
      if (toMs && new Date(r.redeemed_at).getTime() > toMs) return false;
      return true;
    });
    const activeCoupons = mappedAll.filter((c) => c.displayStatus === "Active").length;
    const redeemedCoupons = mappedAll.filter(
      (c) => c.displayStatus === "Redeemed" || c.redemptionCount > 0
    ).length;
    const expiredCoupons = mappedAll.filter((c) => c.displayStatus === "Expired").length;
    const totalSalesPaise = filteredRedemptions.reduce(
      (sum, r) => sum + Number(r.bill_final_total_paise || 0),
      0
    );
    const totalDiscountsPaise = filteredRedemptions.reduce(
      (sum, r) => sum + Number(r.discount_applied_paise || 0),
      0
    );
    return res.json(200, {
      success: true,
      summary: {
        activeCoupons,
        redeemedCoupons,
        expiredCoupons,
        totalSalesGeneratedRupees: Number((totalSalesPaise / 100).toFixed(2)),
        totalDiscountsProvidedRupees: Number((totalDiscountsPaise / 100).toFixed(2))
      },
      coupons: filteredCoupons
    });
  } catch (err) {
    return res.json(500, { success: false, error: err?.message || "Failed to fetch coupons" });
  }
}
async function handleCreateCoupon(req, res) {
  const staff = await requireStaffAuth(req, res, { adminOnly: true });
  if (!staff) return;
  const b = req.body || {};
  const couponName = String(b.couponName || "").trim();
  const couponType = b.couponType === "exclusive" ? "exclusive" : "public";
  if (!couponName) {
    return res.json(400, { success: false, error: "Coupon name is required." });
  }
  let couponCode = normalizeCouponCode(b.couponCode);
  if (!couponCode) {
    couponCode = couponType === "exclusive" ? generateExclusiveCouponCode() : `ALAN${Math.floor(1e3 + Math.random() * 9e3)}`;
  }
  if (couponCode.length < 3) {
    return res.json(400, { success: false, error: "Coupon code must be at least 3 characters." });
  }
  const discountPercent = Math.round(Number(b.discountPercent));
  if (!Number.isFinite(discountPercent) || discountPercent < 1 || discountPercent > 100) {
    return res.json(400, { success: false, error: "Discount percentage must be between 1% and 100%." });
  }
  const minPurchasePaise = Math.max(0, Math.round(Number(b.minPurchaseRupees || 0) * 100));
  const maxDiscountPaise = b.maxDiscountRupees !== null && b.maxDiscountRupees !== void 0 && b.maxDiscountRupees !== "" ? Math.max(0, Math.round(Number(b.maxDiscountRupees) * 100)) : null;
  const startsAt = b.startsAt ? new Date(b.startsAt) : /* @__PURE__ */ new Date();
  const expiresAt = b.expiresAt ? new Date(b.expiresAt) : new Date(startsAt.getTime() + 7 * 864e5);
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(expiresAt.getTime())) {
    return res.json(400, { success: false, error: "Valid start and expiry date/time required." });
  }
  if (expiresAt.getTime() < startsAt.getTime()) {
    return res.json(400, { success: false, error: "Expiry date and time must be after start." });
  }
  const maxRedemptions = couponType === "exclusive" ? 1 : Math.max(1, Math.floor(Number(b.maxRedemptions || 50)));
  const onePerCustomer = couponType === "exclusive" ? true : Boolean(b.onePerCustomer);
  const allowStacking = Boolean(b.allowStacking);
  const status = b.status === "inactive" ? "inactive" : "active";
  const assignedCustomerId = b.assignedCustomerId ? String(b.assignedCustomerId).trim() : null;
  const assignedCustomerName = b.assignedCustomerName ? String(b.assignedCustomerName).trim() : null;
  const assignedCustomerPhone = b.assignedCustomerPhone ? normalizePhone(b.assignedCustomerPhone) || null : null;
  const id = generateId("cpn");
  const influencerId = b.influencerId ? String(b.influencerId).trim() : null;
  try {
    const ipH = hashIp(req.ip);
    await withTransaction(async (client) => {
      const q = (text, params) => client.query(text, params);
      await q(
        `INSERT INTO coupons (
           id, coupon_name, coupon_code, coupon_type, influencer_id,
           assigned_customer_id, assigned_customer_name, assigned_customer_phone,
           discount_percent, min_purchase_paise, max_discount_paise,
           starts_at, expires_at, max_redemptions, redemption_count,
           one_per_customer, allow_stacking, status, notes, created_by
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,0,$15,$16,$17,$18,$19
         );`,
        [
          id,
          couponName,
          couponCode,
          couponType,
          influencerId,
          assignedCustomerId,
          assignedCustomerName,
          assignedCustomerPhone,
          discountPercent,
          minPurchasePaise,
          maxDiscountPaise,
          startsAt.toISOString(),
          expiresAt.toISOString(),
          maxRedemptions,
          onePerCustomer,
          allowStacking,
          status,
          b.notes ? String(b.notes).trim() : null,
          staff.id
        ]
      );
      await writeCouponAuditLog(q, {
        eventType: "COUPON_CREATED",
        severity: "info",
        couponId: id,
        influencerId,
        actorId: staff.id,
        actorName: staff.name,
        ipHash: ipH,
        details: { couponName, couponCode, couponType, discountPercent, maxRedemptions }
      });
    });
    return res.json(201, { success: true, couponId: id, couponCode });
  } catch (err) {
    if (String(err?.code) === "23505") {
      return res.json(409, {
        success: false,
        error: `Coupon code "${couponCode}" already exists. Choose a different code.`
      });
    }
    return res.json(500, { success: false, error: err?.message || "Failed to create coupon" });
  }
}
async function handleUpdateCoupon(req, res, couponId) {
  const staff = await requireStaffAuth(req, res, { adminOnly: true });
  if (!staff) return;
  const b = req.body || {};
  try {
    const ipH = hashIp(req.ip);
    await withTransaction(async (client) => {
      const q = (text, params) => client.query(text, params);
      const curRes = await q(`SELECT * FROM coupons WHERE id = $1 LIMIT 1;`, [couponId]);
      const cur = curRes.rows[0];
      if (!cur) throw new Error("Coupon not found");
      const nextStatus = b.status === "inactive" ? "inactive" : b.status === "active" ? "active" : cur.status;
      const nextName = b.couponName !== void 0 ? String(b.couponName).trim() : cur.coupon_name;
      const nextDiscount = b.discountPercent !== void 0 ? Math.min(100, Math.max(1, Math.round(Number(b.discountPercent)))) : Number(cur.discount_percent);
      const nextMinPaise = b.minPurchaseRupees !== void 0 ? Math.max(0, Math.round(Number(b.minPurchaseRupees) * 100)) : Number(cur.min_purchase_paise);
      const nextMaxDiscPaise = b.maxDiscountRupees !== void 0 ? b.maxDiscountRupees === null || b.maxDiscountRupees === "" ? null : Math.max(0, Math.round(Number(b.maxDiscountRupees) * 100)) : cur.max_discount_paise;
      const nextMaxRedeem = cur.coupon_type === "exclusive" ? 1 : b.maxRedemptions !== void 0 ? Math.max(1, Math.floor(Number(b.maxRedemptions))) : Number(cur.max_redemptions);
      const nextExpiresAt = b.expiresAt ? new Date(b.expiresAt).toISOString() : cur.expires_at;
      const nextOnePer = b.onePerCustomer !== void 0 ? Boolean(b.onePerCustomer) : Boolean(cur.one_per_customer);
      const nextStacking = b.allowStacking !== void 0 ? Boolean(b.allowStacking) : Boolean(cur.allow_stacking);
      await q(
        `UPDATE coupons
         SET coupon_name = $1,
             discount_percent = $2,
             min_purchase_paise = $3,
             max_discount_paise = $4,
             max_redemptions = $5,
             expires_at = $6,
             one_per_customer = $7,
             allow_stacking = $8,
             status = $9,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $10;`,
        [
          nextName,
          nextDiscount,
          nextMinPaise,
          nextMaxDiscPaise,
          nextMaxRedeem,
          nextExpiresAt,
          nextOnePer,
          nextStacking,
          nextStatus,
          couponId
        ]
      );
      await writeCouponAuditLog(q, {
        eventType: "COUPON_UPDATED",
        severity: "info",
        couponId,
        influencerId: cur.influencer_id,
        actorId: staff.id,
        actorName: staff.name,
        ipHash: ipH,
        details: { couponCode: cur.coupon_code, status: nextStatus, discountPercent: nextDiscount }
      });
    });
    return res.json(200, { success: true });
  } catch (err) {
    return res.json(400, { success: false, error: err?.message || "Failed to update coupon" });
  }
}
async function handleListCouponRedemptions(req, res) {
  const staff = await requireStaffAuth(req, res);
  if (!staff) return;
  const search = String(req.query.search || "").trim().toLowerCase();
  const influencerId = String(req.query.influencerId || "").trim();
  const couponId = String(req.query.couponId || "").trim();
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT
        cr.*,
        c.coupon_name,
        c.coupon_code,
        c.coupon_type,
        c.discount_percent,
        i.name as influencer_name
      FROM coupon_redemptions cr
      JOIN coupons c ON c.id = cr.coupon_id
      LEFT JOIN influencers i ON i.id = cr.influencer_id
      ORDER BY cr.redeemed_at DESC
      LIMIT 400;
    `;
    const filtered = rows.filter((r) => {
      if (influencerId && r.influencer_id !== influencerId) return false;
      if (couponId && r.coupon_id !== couponId) return false;
      if (search) {
        const hay = `${r.invoice_no} ${r.coupon_code} ${r.coupon_name} ${r.customer_name} ${r.cashier_name} ${r.influencer_name || ""}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    }).map((r) => ({
      id: r.id,
      couponId: r.coupon_id,
      couponName: r.coupon_name,
      couponCode: r.coupon_code,
      couponType: r.coupon_type,
      discountPercent: Number(r.discount_percent),
      influencerId: r.influencer_id,
      influencerName: r.influencer_name || "\u2014",
      saleId: r.sale_id,
      invoiceNo: r.invoice_no,
      customerId: r.customer_id,
      customerName: r.customer_name,
      customerPhone: r.customer_phone_normalized || "",
      cashierName: r.cashier_name,
      billSubtotalRupees: Number(r.bill_subtotal_paise) / 100,
      discountAppliedRupees: Number(r.discount_applied_paise) / 100,
      billFinalTotalRupees: Number(r.bill_final_total_paise) / 100,
      status: r.status,
      reinstatedAt: r.reinstated_at,
      reinstateReason: r.reinstate_reason,
      redeemedAt: r.redeemed_at
    }));
    return res.json(200, { success: true, redemptions: filtered });
  } catch (err) {
    return res.json(500, { success: false, error: err?.message || "Failed to load redemptions" });
  }
}
async function handleListCouponAuditLogs(req, res) {
  const staff = await requireStaffAuth(req, res, { adminOnly: true });
  if (!staff) return;
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT al.*, c.coupon_code, i.name as influencer_name
      FROM coupon_audit_logs al
      LEFT JOIN coupons c ON c.id = al.coupon_id
      LEFT JOIN influencers i ON i.id = al.influencer_id
      ORDER BY al.created_at DESC
      LIMIT 300;
    `;
    return res.json(200, {
      success: true,
      logs: rows.map((r) => ({
        id: r.id,
        eventType: r.event_type,
        severity: r.severity,
        couponCode: r.coupon_code || null,
        influencerName: r.influencer_name || null,
        actorName: r.actor_name || "System",
        details: r.details || {},
        createdAt: r.created_at
      }))
    });
  } catch (err) {
    return res.json(500, { success: false, error: err?.message || "Failed to load audit logs" });
  }
}
async function handleReinstateCouponRedemption(req, res, redemptionId) {
  const staff = await requireStaffAuth(req, res, { adminOnly: true });
  if (!staff) return;
  const reason = String(req.body?.reason || "").trim();
  if (!reason) {
    return res.json(400, { success: false, error: "Audit reason is required to reinstate a coupon." });
  }
  try {
    const ipH = hashIp(req.ip);
    const out = await withTransaction(async (client) => {
      const q = (text, params) => client.query(text, params);
      const rdmRes = await q(
        `SELECT * FROM coupon_redemptions WHERE id = $1 FOR UPDATE;`,
        [redemptionId]
      );
      const rdm = rdmRes.rows[0];
      if (!rdm) throw new Error("Redemption record not found");
      if (rdm.status === "reinstated") {
        throw new Error("This coupon redemption has already been reinstated.");
      }
      const cpnRes = await q(`SELECT * FROM coupons WHERE id = $1 FOR UPDATE;`, [rdm.coupon_id]);
      const cpn = cpnRes.rows[0];
      await q(
        `UPDATE coupon_redemptions
         SET status = 'reinstated',
             reinstated_at = CURRENT_TIMESTAMP,
             reinstated_by = $1,
             reinstate_reason = $2
         WHERE id = $3;`,
        [staff.id, reason, redemptionId]
      );
      await q(
        `UPDATE coupons
         SET redemption_count = GREATEST(0, redemption_count - 1),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1;`,
        [rdm.coupon_id]
      );
      await writeCouponAuditLog(q, {
        eventType: "COUPON_REINSTATED",
        severity: "warning",
        couponId: rdm.coupon_id,
        influencerId: rdm.influencer_id,
        actorId: staff.id,
        actorName: staff.name,
        ipHash: ipH,
        details: {
          redemptionId,
          couponCode: cpn?.coupon_code,
          invoiceNo: rdm.invoice_no,
          reason
        }
      });
      return { couponCode: cpn?.coupon_code };
    });
    return res.json(200, { success: true, reinstatedCouponCode: out.couponCode });
  } catch (err) {
    return res.json(400, { success: false, error: err?.message || "Reinstatement failed" });
  }
}
async function handleValidateCoupon(req, res) {
  const staff = await requireStaffAuth(req, res);
  if (!staff) return;
  const rl = await checkRateLimit(`pos_cpn:${staff.id}`, 60, 60);
  if (!rl.allowed) {
    return res.json(429, {
      success: false,
      error: `Too many coupon validation attempts. Retry in ${rl.retryAfterSeconds}s.`
    });
  }
  const b = req.body || {};
  const couponCode = normalizeCouponCode(b.couponCode);
  if (!couponCode) {
    return res.json(400, { success: false, error: "Enter or scan a coupon code." });
  }
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT c.*, i.name as influencer_name
      FROM coupons c
      LEFT JOIN influencers i ON i.id = c.influencer_id
      WHERE c.coupon_code = ${couponCode}
      LIMIT 1;
    `;
    const row = rows[0];
    if (!row) {
      await sql`
        INSERT INTO coupon_audit_logs (id, event_type, severity, actor_id, actor_name, ip_hash, details)
        VALUES (${generateId("caud")}, 'COUPON_GUESS_NOT_FOUND', 'warning', ${staff.id}, ${staff.name}, ${hashIp(req.ip)}, ${JSON.stringify({ couponCode })});
      `;
      return res.json(404, { success: false, error: "Invalid or inactive coupon." });
    }
    const coupon = parseCouponRow(row);
    const cartItems = await buildAuthoritativeCartItems(
      (text, params) => sql.query(text, params).then((r) => ({ rows: Array.isArray(r) ? r : r.rows || [] })),
      b.cartItems || []
    );
    const customerId = b.customerId ? String(b.customerId) : null;
    const customerPhone = b.customerPhone ? String(b.customerPhone) : null;
    const priorUses = coupon.one_per_customer ? await countCustomerRedemptionsForCoupon(
      (text, params) => sql.query(text, params).then((r) => ({ rows: Array.isArray(r) ? r : r.rows || [] })),
      coupon.id,
      customerId,
      customerPhone
    ) : 0;
    const evalRes = evaluateCouponEligibility({
      coupon,
      cartItems,
      manualDiscountPercent: Math.max(0, Number(b.manualDiscountPercent || 0)),
      hasGiftOrVoucher: Boolean(b.hasGiftOrVoucher),
      customerId,
      customerPhone,
      customerAlreadyRedeemedCount: priorUses
    });
    if (!evalRes.valid) {
      return res.json(400, {
        success: false,
        errorCode: evalRes.errorCode,
        error: evalRes.message
      });
    }
    const discountRupees = Number((evalRes.discountAppliedPaise / 100).toFixed(2));
    const subtotalRupees = Number((evalRes.subtotalPaise / 100).toFixed(2));
    return res.json(200, {
      success: true,
      message: evalRes.message,
      coupon: {
        id: coupon.id,
        couponName: coupon.coupon_name,
        couponCode: coupon.coupon_code,
        couponType: coupon.coupon_type,
        influencerId: coupon.influencer_id,
        influencerName: row.influencer_name || null,
        discountPercent: coupon.discount_percent,
        discountAmountRupees: discountRupees,
        subtotalRupees,
        allowStacking: coupon.allow_stacking,
        onePerCustomer: coupon.one_per_customer,
        expiresAt: coupon.expires_at
      }
    });
  } catch (err) {
    return res.json(500, { success: false, error: err?.message || "Coupon validation failed" });
  }
}
async function handleGetEligibleCustomerCoupons(req, res) {
  const staff = await requireStaffAuth(req, res);
  if (!staff) return;
  const customerId = String(req.query.customerId || "").trim();
  const customerPhone = normalizePhone(req.query.phone);
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT c.*, i.name as influencer_name
      FROM coupons c
      LEFT JOIN influencers i ON i.id = c.influencer_id
      WHERE c.status = 'active'
        AND c.starts_at <= CURRENT_TIMESTAMP
        AND c.expires_at >= CURRENT_TIMESTAMP
        AND c.redemption_count < c.max_redemptions
      ORDER BY c.created_at DESC
      LIMIT 100;
    `;
    const now = /* @__PURE__ */ new Date();
    const eligible = rows.filter((c) => {
      if (computeCouponDisplayStatus(parseCouponRow(c), now) !== "Active") return false;
      if (c.assigned_customer_id || c.assigned_customer_phone) {
        const idMatch = Boolean(customerId && c.assigned_customer_id === customerId);
        const phMatch = Boolean(
          customerPhone && normalizePhone(c.assigned_customer_phone) === customerPhone
        );
        return idMatch || phMatch;
      }
      return true;
    }).map((c) => ({
      id: c.id,
      couponName: c.coupon_name,
      couponCode: c.coupon_code,
      couponType: c.coupon_type,
      influencerName: c.influencer_name || null,
      discountPercent: Number(c.discount_percent),
      minPurchaseRupees: Number(c.min_purchase_paise || 0) / 100,
      maxDiscountRupees: c.max_discount_paise !== null ? Number(c.max_discount_paise) / 100 : null,
      assignedToCustomer: Boolean(c.assigned_customer_id || c.assigned_customer_phone),
      expiresAt: c.expires_at
    }));
    return res.json(200, { success: true, coupons: eligible });
  } catch (err) {
    return res.json(500, { success: false, error: err?.message || "Failed to list eligible coupons" });
  }
}
async function handleVerifyOwnerAuthorization(req, res) {
  const staff = await requireStaffAuth(req, res);
  if (!staff) return;
  const identifier = String(req.body?.identifier || "").trim().toLowerCase();
  const secret = String(req.body?.secret || "");
  if (!secret) {
    return res.json(400, { success: false, error: "Owner password or PIN is required." });
  }
  try {
    const sql = getSql();
    const rows = identifier ? await sql`
          SELECT id, name, username, role, status, password_hash, pin_hash
          FROM staff
          WHERE LOWER(email) = ${identifier} OR LOWER(username) = ${identifier}
          LIMIT 1;
        ` : await sql`
          SELECT id, name, username, role, status, password_hash, pin_hash
          FROM staff
          WHERE status = 'Active';
        `;
    const admins = rows.filter(
      (r) => String(r.status).toLowerCase() === "active" && isAdminRole(r.role)
    );
    const matched = admins.find(
      (a) => verifyPassword(secret, a.password_hash) || verifyPassword(secret, a.pin_hash)
    );
    if (!matched) {
      await sql`
        INSERT INTO coupon_audit_logs (id, event_type, severity, actor_id, actor_name, ip_hash, details)
        VALUES (${generateId("caud")}, 'OWNER_AUTH_FAILED', 'warning', ${staff.id}, ${staff.name}, ${hashIp(req.ip)}, ${JSON.stringify({ requestedBy: staff.name })});
      `;
      return res.json(403, { success: false, error: "Invalid Owner / Admin password or PIN." });
    }
    await sql`
      INSERT INTO coupon_audit_logs (id, event_type, severity, actor_id, actor_name, ip_hash, details)
      VALUES (${generateId("caud")}, 'HIGH_DISCOUNT_AUTHORIZED', 'info', ${matched.id}, ${matched.name}, ${hashIp(req.ip)}, ${JSON.stringify({ cashier: staff.name, requestedDiscountPercent: req.body?.discountPercent })});
    `;
    return res.json(200, {
      success: true,
      authorizedBy: matched.name,
      authorizerId: matched.id
    });
  } catch (err) {
    return res.json(500, { success: false, error: err?.message || "Authorization verification failed" });
  }
}
async function handleCheckoutWithCoupon(req, res) {
  const staff = await requireStaffAuth(req, res);
  if (!staff) return;
  const b = req.body || {};
  const idempotencyKey = String(b.idempotencyKey || "").trim();
  const sale = b.sale || {};
  const couponCode = b.couponCode ? normalizeCouponCode(b.couponCode) : "";
  if (!idempotencyKey || !sale.invoiceNo) {
    return res.json(400, {
      success: false,
      error: "idempotencyKey and invoice details are required."
    });
  }
  try {
    const ipH = hashIp(req.ip);
    const outcome = await withTransaction(async (client) => {
      const q = (text, params) => client.query(text, params);
      const existingSale = await q(
        `SELECT id, invoice_no, CAST(grand_total AS FLOAT) as grand_total,
                CAST(COALESCE(coupon_discount, 0) AS FLOAT) as coupon_discount,
                coupon_code
         FROM sales WHERE idempotency_key = $1 LIMIT 1;`,
        [idempotencyKey]
      );
      if (existingSale.rows[0]) {
        const prev = existingSale.rows[0];
        return {
          status: 200,
          body: {
            success: true,
            idempotentReplay: true,
            checkout: {
              saleId: prev.id,
              invoiceNo: prev.invoice_no,
              couponCode: prev.coupon_code || null,
              couponDiscountRupees: Number(prev.coupon_discount || 0),
              grandTotalRupees: Number(prev.grand_total || 0)
            }
          }
        };
      }
      const rawItems = Array.isArray(sale.items) ? sale.items : [];
      const cartItems = await buildAuthoritativeCartItems(q, rawItems);
      if (cartItems.length === 0) {
        return { status: 400, body: { success: false, error: "Bill must contain at least one item." } };
      }
      const manualDiscountPercent = Math.min(100, Math.max(0, Number(sale.manualDiscountPercent || 0)));
      const voucherDiscountRupees = Math.max(0, Number(sale.voucherDiscountAmount || 0));
      const hasGiftOrVoucher = Boolean(sale.claimedGift || voucherDiscountRupees > 0);
      let couponRow = null;
      let couponDiscountPaise = 0;
      let influencerName = null;
      if (couponCode) {
        const cpnRes = await q(
          `SELECT c.*, i.name as influencer_name
           FROM coupons c
           LEFT JOIN influencers i ON i.id = c.influencer_id
           WHERE c.coupon_code = $1
           FOR UPDATE OF c;`,
          [couponCode]
        );
        couponRow = cpnRes.rows[0];
        if (!couponRow) {
          return { status: 404, body: { success: false, error: "Invalid or inactive coupon." } };
        }
        influencerName = couponRow.influencer_name || null;
        const parsedCoupon = parseCouponRow(couponRow);
        const priorUses = parsedCoupon.one_per_customer ? await countCustomerRedemptionsForCoupon(
          q,
          parsedCoupon.id,
          sale.customerId || null,
          sale.customerPhone || null
        ) : 0;
        const evalRes = evaluateCouponEligibility({
          coupon: parsedCoupon,
          cartItems,
          manualDiscountPercent,
          hasGiftOrVoucher,
          customerId: sale.customerId || null,
          customerPhone: sale.customerPhone || null,
          customerAlreadyRedeemedCount: priorUses
        });
        if (!evalRes.valid) {
          await writeCouponAuditLog(q, {
            eventType: "COUPON_CHECKOUT_REJECTED",
            severity: "warning",
            couponId: parsedCoupon.id,
            influencerId: parsedCoupon.influencer_id,
            actorId: staff.id,
            actorName: staff.name,
            ipHash: ipH,
            details: { errorCode: evalRes.errorCode, error: evalRes.message, invoiceNo: sale.invoiceNo }
          });
          return { status: 400, body: { success: false, errorCode: evalRes.errorCode, error: evalRes.message } };
        }
        couponDiscountPaise = evalRes.discountAppliedPaise;
      }
      const subtotalPaise = cartItems.reduce((s, i) => s + i.unitPricePaise * i.qty, 0);
      const itemDiscountPaise = cartItems.reduce((s, i) => s + i.itemDiscountPaise * i.qty, 0);
      const voucherPaise = Math.round(voucherDiscountRupees * 100);
      const netBeforeManualPaise = Math.max(0, subtotalPaise - itemDiscountPaise - voucherPaise);
      const manualDiscountPaise = Math.round(netBeforeManualPaise * manualDiscountPercent / 100);
      const afterManualPaise = Math.max(0, netBeforeManualPaise - manualDiscountPaise);
      const effectiveCouponPaise = Math.min(couponDiscountPaise, afterManualPaise);
      const taxablePaise = Math.max(0, afterManualPaise - effectiveCouponPaise);
      const rawTaxPaise = cartItems.reduce((acc, item) => {
        const net = Math.max(0, (item.unitPricePaise - item.itemDiscountPaise) * item.qty);
        return acc + Math.round(net * item.gstPercent / 100);
      }, 0);
      const preDiscountBasePaise = Math.max(1, subtotalPaise - itemDiscountPaise);
      const taxScale = Math.max(0, Math.min(1, taxablePaise / preDiscountBasePaise));
      const taxPaise = Math.round(rawTaxPaise * taxScale);
      const rawGrandTotalPaise = taxablePaise + taxPaise;
      const grandTotalPaise = sale.roundingEnabled === false ? rawGrandTotalPaise : Math.round(rawGrandTotalPaise / 100) * 100;
      const subtotalRupees = Number((subtotalPaise / 100).toFixed(2));
      const itemDiscountRupees = Number((itemDiscountPaise / 100).toFixed(2));
      const manualDiscountRupees = Number((manualDiscountPaise / 100).toFixed(2));
      const couponDiscountRupees = Number((effectiveCouponPaise / 100).toFixed(2));
      const totalBillDiscountRupees = Number((manualDiscountRupees + couponDiscountRupees).toFixed(2));
      const taxRupees = Number((taxPaise / 100).toFixed(2));
      const grandTotalRupees = Number((grandTotalPaise / 100).toFixed(2));
      const totalSavingsRupees = Number(
        (itemDiscountRupees + manualDiscountRupees + couponDiscountRupees + voucherDiscountRupees).toFixed(2)
      );
      const saleId = String(sale.id || generateId("sale"));
      const saleDate = String(sale.date || (/* @__PURE__ */ new Date()).toISOString());
      const effectivePaymentMethod = grandTotalRupees === 0 ? "Zero-Value Invoice" : String(sale.paymentMethod || "Cash");
      await q(
        `INSERT INTO sales (
           id, invoice_no, billing_mode, sale_date, customer_id, customer_name, customer_phone,
           subtotal, item_discount_total, bill_discount, tax_total, grand_total, payment_method,
           split_details, cashier_name, status, return_status, is_paid, paid_at,
           customer_visits_count, customer_loyalty_points, claimed_gift, total_savings,
           coupon_id, coupon_code, influencer_id, coupon_discount,
           manual_discount_percent, discount_authorized_by, idempotency_key, notes, items
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'Completed','None',TRUE,$16,
           $17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29::jsonb
         );`,
        [
          saleId,
          sale.invoiceNo,
          sale.billingMode || "GST",
          saleDate,
          sale.customerId || null,
          sale.customerName || "Walk-in Customer",
          sale.customerPhone || null,
          subtotalRupees,
          itemDiscountRupees,
          totalBillDiscountRupees,
          taxRupees,
          grandTotalRupees,
          effectivePaymentMethod,
          sale.splitDetails ? JSON.stringify(sale.splitDetails) : null,
          staff.name,
          sale.paidAt || saleDate,
          Number(sale.customerVisitsCount || 1),
          Number(sale.customerLoyaltyPoints || 0),
          sale.claimedGift || null,
          totalSavingsRupees,
          couponRow?.id || null,
          couponRow?.coupon_code || null,
          couponRow?.influencer_id || null,
          couponDiscountRupees,
          manualDiscountPercent,
          sale.discountAuthorizedBy || null,
          idempotencyKey,
          sale.notes || null,
          JSON.stringify(rawItems)
        ]
      );
      for (const item of rawItems) {
        const pid = String(item.productId || "");
        if (!pid || pid.startsWith("gift-")) continue;
        const qty = Math.max(1, Math.floor(Number(item.qty || 1)));
        const variantId = item.variantId ? String(item.variantId) : null;
        const prodRes = await q(`SELECT current_stock, name FROM products WHERE id = $1 LIMIT 1;`, [pid]);
        if (prodRes.rows[0]) {
          const prevStock = Number(prodRes.rows[0].current_stock || 0);
          const newStock = Math.max(0, prevStock - qty);
          await q(
            `UPDATE products SET current_stock = GREATEST(0, current_stock - $1), updated_at = CURRENT_TIMESTAMP WHERE id = $2;`,
            [qty, pid]
          );
          if (variantId) {
            await q(
              `UPDATE product_variants SET current_stock = GREATEST(0, current_stock - $1), updated_at = CURRENT_TIMESTAMP WHERE id = $2;`,
              [qty, variantId]
            );
          }
          await q(
            `INSERT INTO stock_movements (
               id, product_id, product_name, variant_size, movement_type,
               quantity, previous_stock, new_stock, reference, reason, staff_name, timestamp
             ) VALUES ($1,$2,$3,$4,'SALE',$5,$6,$7,$8,$9,$10,$11)
             ON CONFLICT (id) DO NOTHING;`,
            [
              generateId("sm"),
              pid,
              String(item.productName || prodRes.rows[0].name),
              item.variantSize || item.size || null,
              -qty,
              prevStock,
              newStock,
              sale.invoiceNo,
              couponRow ? `Sale with ALAN Coupon ${couponRow.coupon_code}` : `Sale to ${sale.customerName || "Customer"}`,
              staff.name,
              (/* @__PURE__ */ new Date()).toLocaleString("en-IN")
            ]
          );
        }
      }
      if (sale.customerId) {
        await q(
          `UPDATE customers
           SET total_spent = total_spent + $1,
               total_visits = total_visits + 1,
               loyalty_points = CASE WHEN $2 THEN 0 ELSE loyalty_points + $3 END,
               last_visit = 'Today',
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $4;`,
          [grandTotalRupees, Boolean(sale.claimedGift), Math.floor(grandTotalRupees / 50), sale.customerId]
        );
      }
      let redemptionId = null;
      if (couponRow) {
        redemptionId = generateId("crdm");
        await q(
          `INSERT INTO coupon_redemptions (
             id, coupon_id, influencer_id, sale_id, invoice_no,
             customer_id, customer_name, customer_phone_normalized,
             cashier_id, cashier_name,
             bill_subtotal_paise, discount_applied_paise, bill_final_total_paise,
             status, idempotency_key
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'redeemed',$14);`,
          [
            redemptionId,
            couponRow.id,
            couponRow.influencer_id || null,
            saleId,
            sale.invoiceNo,
            sale.customerId || null,
            String(sale.customerName || "Walk-in Customer"),
            normalizePhone(sale.customerPhone) || null,
            staff.id,
            staff.name,
            subtotalPaise,
            effectiveCouponPaise,
            grandTotalPaise,
            idempotencyKey
          ]
        );
        await q(
          `UPDATE coupons
           SET redemption_count = redemption_count + 1,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $1;`,
          [couponRow.id]
        );
        await writeCouponAuditLog(q, {
          eventType: "COUPON_REDEEMED",
          severity: "info",
          couponId: couponRow.id,
          influencerId: couponRow.influencer_id,
          actorId: staff.id,
          actorName: staff.name,
          ipHash: ipH,
          details: {
            redemptionId,
            saleId,
            invoiceNo: sale.invoiceNo,
            couponCode: couponRow.coupon_code,
            couponDiscountRupees,
            grandTotalRupees
          }
        });
      }
      return {
        status: 200,
        body: {
          success: true,
          checkout: {
            saleId,
            redemptionId,
            invoiceNo: sale.invoiceNo,
            couponId: couponRow?.id || null,
            couponCode: couponRow?.coupon_code || null,
            couponName: couponRow?.coupon_name || null,
            influencerId: couponRow?.influencer_id || null,
            influencerName,
            discountPercent: couponRow ? Number(couponRow.discount_percent) : 0,
            couponDiscountRupees,
            manualDiscountPercent,
            manualDiscountRupees,
            totalBillDiscountRupees,
            subtotalRupees,
            taxRupees,
            grandTotalRupees,
            totalSavingsRupees,
            paymentMethod: effectivePaymentMethod
          }
        }
      };
    });
    return res.json(outcome.status, outcome.body);
  } catch (err) {
    if (String(err?.code) === "23505") {
      return res.json(409, {
        success: false,
        error: "Duplicate checkout or coupon redemption prevented at database level."
      });
    }
    return res.json(500, { success: false, error: err?.message || "Checkout transaction failed" });
  }
}
async function handlePublicGetCoupon(req, res, rawCode) {
  const rl = await checkRateLimit(`pubcpn:${req.ip}`, 40, 60);
  if (!rl.allowed) {
    return res.json(429, { success: false, error: "Too many requests. Please try again in a moment." });
  }
  const code = normalizeCouponCode(rawCode);
  if (!code || code.length < 2 || code.length > 64) {
    return res.json(400, { success: false, error: "Invalid coupon code." });
  }
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT
        c.coupon_code,
        c.coupon_name,
        c.coupon_type,
        c.discount_percent,
        c.min_purchase_paise,
        c.max_discount_paise,
        c.starts_at,
        c.expires_at,
        c.max_redemptions,
        c.redemption_count,
        c.one_per_customer,
        c.allow_stacking,
        c.status,
        c.assigned_customer_name,
        i.name AS influencer_name
      FROM coupons c
      LEFT JOIN influencers i ON i.id = c.influencer_id
      WHERE c.coupon_code = ${code}
      LIMIT 1;
    `;
    const c = rows[0];
    if (!c) {
      return res.json(404, {
        success: false,
        error: "This ALAN coupon code was not found or may have been removed."
      });
    }
    const displayStatus = computeCouponDisplayStatus(c);
    const assignedFirstName = c.assigned_customer_name ? String(c.assigned_customer_name).trim().split(/\s+/)[0] : null;
    return res.json(200, {
      success: true,
      coupon: {
        couponCode: c.coupon_code,
        couponName: c.coupon_name,
        couponType: c.coupon_type,
        influencerName: c.influencer_name || null,
        discountPercent: Number(c.discount_percent),
        minPurchaseRupees: Number((Number(c.min_purchase_paise || 0) / 100).toFixed(2)),
        maxDiscountRupees: c.max_discount_paise !== null && c.max_discount_paise !== void 0 ? Number((Number(c.max_discount_paise) / 100).toFixed(2)) : null,
        startsAt: c.starts_at,
        expiresAt: c.expires_at,
        onePerCustomer: Boolean(c.one_per_customer),
        allowStacking: Boolean(c.allow_stacking),
        displayStatus,
        assignedToFirstName: assignedFirstName
      }
    });
  } catch (err) {
    return res.json(500, { success: false, error: err?.message || "Could not load coupon details" });
  }
}

// server/router.ts
async function routeApiRequest(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.json(204, { ok: true });
    return;
  }
  const path2 = req.path.replace(/\/+$/, "") || "/";
  const method = req.method.toUpperCase();
  try {
    if (path2 === "/api/health" && method === "GET") {
      const sql = getSql();
      await sql`SELECT 1;`;
      return res.json(200, { ok: true, service: "alan-pos-api" });
    }
    if (path2 === "/api/auth/login" && method === "POST") {
      return await handleLogin(req, res);
    }
    if (path2 === "/api/auth/google" && method === "POST") {
      return await handleGoogleAuth(req, res);
    }
    if (path2 === "/api/auth/session" && method === "GET") {
      return await handleSessionCheck(req, res);
    }
    if (path2 === "/api/auth/staff-credential" && method === "POST") {
      return await handleUpdateStaffCredential(req, res);
    }
    if (path2 === "/api/auth/verify-owner" && method === "POST") {
      return await handleVerifyOwnerAuthorization(req, res);
    }
    if (path2 === "/api/pos/sync" && method === "GET") {
      return await handlePosSync(req, res);
    }
    if (path2 === "/api/pos/entity" && method === "POST") {
      return await handlePosSaveEntity(req, res);
    }
    if (path2 === "/api/influencers" && method === "GET") {
      return await handleListInfluencers(req, res);
    }
    if (path2 === "/api/influencers" && method === "POST") {
      return await handleCreateInfluencer(req, res);
    }
    const infMatch = path2.match(/^\/api\/influencers\/([^/]+)$/);
    if (infMatch) {
      const infId = decodeURIComponent(infMatch[1]);
      if (method === "GET") return await handleGetInfluencerProfile(req, res, infId);
      if (method === "PATCH" || method === "PUT") return await handleUpdateInfluencer(req, res, infId);
    }
    if (path2 === "/api/coupons" && method === "GET") {
      return await handleListCoupons(req, res);
    }
    if (path2 === "/api/coupons" && method === "POST") {
      return await handleCreateCoupon(req, res);
    }
    if (path2 === "/api/coupons/validate" && method === "POST") {
      return await handleValidateCoupon(req, res);
    }
    if (path2 === "/api/coupons/eligible" && method === "GET") {
      return await handleGetEligibleCustomerCoupons(req, res);
    }
    if (path2 === "/api/coupons/checkout" && method === "POST") {
      return await handleCheckoutWithCoupon(req, res);
    }
    if (path2 === "/api/coupons/redemptions" && method === "GET") {
      return await handleListCouponRedemptions(req, res);
    }
    if (path2 === "/api/coupons/audit-logs" && method === "GET") {
      return await handleListCouponAuditLogs(req, res);
    }
    const reinstateMatch = path2.match(/^\/api\/coupons\/redemptions\/([^/]+)\/reinstate$/);
    if (reinstateMatch && method === "POST") {
      return await handleReinstateCouponRedemption(req, res, decodeURIComponent(reinstateMatch[1]));
    }
    const cpnMatch = path2.match(/^\/api\/coupons\/([^/]+)$/);
    if (cpnMatch && (method === "PATCH" || method === "PUT")) {
      return await handleUpdateCoupon(req, res, decodeURIComponent(cpnMatch[1]));
    }
    const pubCpnMatch = path2.match(/^\/api\/public\/coupon\/([^/]+)$/);
    if (pubCpnMatch && method === "GET") {
      return await handlePublicGetCoupon(req, res, decodeURIComponent(pubCpnMatch[1]));
    }
    return res.json(404, { success: false, error: `API route not found: ${method} ${path2}` });
  } catch (err) {
    return res.json(500, {
      success: false,
      error: err?.message || "Internal server error"
    });
  }
}

// server/vercelEntry.ts
async function handler(req, res) {
  const apiReq = await parseNodeRequest(req);
  const apiRes = createNodeResponseWrapper(res);
  await routeApiRequest(apiReq, apiRes);
}
export {
  handler as default
};
