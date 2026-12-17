const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { URL } = require('node:url');
const { db, nowIso, hashPassword, verifyPassword } = require('./db');

const PORT = Number(process.env.PORT || 3000);
const HTTPS_PORT = Number(process.env.HTTPS_PORT || 3443);
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

function isHttpsRequest(req) {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return Boolean(req.socket?.encrypted || proto === 'https');
}

function buildSecurityHeaders(req) {
  const headers = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  };
  if (req && isHttpsRequest(req)) {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }
  return headers;
}

function buildSessionCookie(token, req, maxAgeSeconds = 604800) {
  const parts = [
    `agripulse_session=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

function sendJson(res, statusCode, payload, extraHeaders = {}, req = null) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...(req ? buildSecurityHeaders(req) : {}),
    ...extraHeaders,
  });
  res.end(body);
}

function sendError(res, statusCode, message) {
  sendJson(res, statusCode, { error: message });
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        reject(new Error('Request body too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    cookies[key] = val;
  }
  return cookies;
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || '127.0.0.1';
}

function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const createdAt = nowIso();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  db.prepare(`
    INSERT INTO sessions (token, user_id, created_at, expires_at)
    VALUES (?, ?, ?, ?)
  `).run(token, userId, createdAt, expiresAt);
  return token;
}

function getSessionUser(req) {
  const authHeader = req.headers.authorization || '';
  let token = '';
  if (authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    const cookies = parseCookies(req.headers.cookie);
    token = cookies.agripulse_session || '';
  }
  if (!token) return null;

  const row = db.prepare(`
    SELECT u.id, u.full_name, u.email, u.role, u.created_at, s.expires_at, s.token
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token = ?
  `).get(token);

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }
  return row;
}

function getUserProfile(userId) {
  return db.prepare(`
    SELECT user_id, phone, village, district, state, farm_size_acres,
           primary_crop, soil_type, irrigation_method, experience_years,
           bio, lab_name, preferred_language, updated_at
    FROM farmer_profiles
    WHERE user_id = ?
  `).get(userId) || null;
}

function sanitizeUser(userRow) {
  return {
    id: userRow.id,
    full_name: userRow.full_name,
    email: userRow.email,
    role: userRow.role,
    created_at: userRow.created_at,
  };
}

function recordLoginEvent({ userId, email, fullName, role, status, req }) {
  const ua = String(req.headers['user-agent'] || 'Unknown Browser').slice(0, 180);
  const ip = getClientIp(req);
  db.prepare(`
    INSERT INTO login_history (
      user_id, email, full_name, role, status, ip_address, user_agent, logged_in_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(userId ?? null, email, fullName, role, status, ip, ua, nowIso());
}

function generateSampleCode() {
  const rand = crypto.randomInt(1000, 9999);
  return `SOIL-${new Date().getFullYear()}-${rand}`;
}

function toNumberOrNull(val) {
  if (val === '' || val === null || val === undefined) return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function toCsv(rows) {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const escapeCell = (v) => {
    const str = v === null || v === undefined ? '' : String(v);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const lines = [headers.join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => escapeCell(row[h])).join(','));
  }
  return lines.join('\r\n');
}

async function handleApi(req, res, urlObj) {
  const pathname = urlObj.pathname;
  const method = req.method;

  // Health check
  if (method === 'GET' && pathname === '/api/health') {
    return sendJson(res, 200, { ok: true, database: 'sqlite', time: nowIso() });
  }

  // Sign Up (Register new farmer or testing center)
  if (method === 'POST' && pathname === '/api/auth/signup') {
    const body = await parseBody(req);
    const fullName = String(body.full_name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const role = body.role === 'testing_center' ? 'testing_center' : 'farmer';

    if (!fullName || fullName.length < 2) {
      return sendError(res, 400, 'Please enter your full name (at least 2 characters).');
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return sendError(res, 400, 'Please enter a valid email address.');
    }
    if (password.length < 6) {
      return sendError(res, 400, 'Password must be at least 6 characters long.');
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      return sendError(res, 409, 'An account with this email already exists. Please Sign In.');
    }

    const createdAt = nowIso();
    const passwordHash = hashPassword(password);
    const verificationStatus = role === 'testing_center' ? 'Pending' : 'Verified';

    const userInsert = db.prepare(`
      INSERT INTO users (full_name, email, password_hash, role, verification_status, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(fullName, email, passwordHash, role, verificationStatus, createdAt);

    const userId = Number(userInsert.lastInsertRowid);

    db.prepare(`
      INSERT INTO farmer_profiles (
        user_id, phone, village, district, state, farm_size_acres,
        primary_crop, soil_type, irrigation_method, experience_years,
        bio, lab_name, preferred_language, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      userId,
      String(body.phone || '').trim(),
      String(body.village || '').trim(),
      String(body.district || '').trim(),
      String(body.state || '').trim(),
      Number(body.farm_size_acres) || 0,
      String(body.primary_crop || '').trim(),
      String(body.soil_type || 'Loamy').trim(),
      String(body.irrigation_method || 'Drip Irrigation').trim(),
      Number(body.experience_years) || 0,
      String(body.bio || '').trim(),
      String(body.lab_name || (role === 'testing_center' ? fullName : '')).trim(),
      String(body.preferred_language || 'en').trim(),
      createdAt
    );

    recordLoginEvent({
      userId,
      email,
      fullName,
      role,
      status: 'SIGNUP',
      req,
    });

    const user = db.prepare('SELECT id, full_name, email, role, verification_status, created_at FROM users WHERE id = ?').get(userId);
    const profile = getUserProfile(userId);

    if (verificationStatus !== 'Verified') {
      return sendJson(
        res,
        201,
        {
          pendingVerification: true,
          message: 'Testing Center registration submitted! Please wait for Admin verification before signing in.',
          user,
          profile,
        },
        {},
        req
      );
    }

    const token = createSession(userId);
    return sendJson(
      res,
      201,
      { token, user, profile },
      { 'Set-Cookie': buildSessionCookie(token, req, 604800) },
      req
    );
  }

  // Login (Sign In with email + password)
  if (method === 'POST' && pathname === '/api/auth/login') {
    const body = await parseBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const expectedRole = String(body.expected_role || '').trim();

    if (!email || !password) {
      return sendError(res, 400, 'Email and password are required.');
    }

    const userRow = db.prepare(`
      SELECT id, full_name, email, password_hash, role, verification_status, created_at
      FROM users
      WHERE email = ?
    `).get(email);

    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      recordLoginEvent({
        userId: userRow ? userRow.id : null,
        email,
        fullName: userRow ? userRow.full_name : 'Unknown User',
        role: userRow ? userRow.role : (expectedRole || 'unknown'),
        status: 'FAILED',
        req,
      });
      return sendError(res, 401, 'Invalid email or password.');
    }

    if (expectedRole && userRow.role !== expectedRole) {
      recordLoginEvent({
        userId: userRow.id,
        email: userRow.email,
        fullName: userRow.full_name,
        role: userRow.role,
        status: 'FAILED',
        req,
      });
      const roleLabel = userRow.role === 'testing_center' ? 'Testing Center' : userRow.role.toUpperCase();
      return sendError(res, 403, `This account belongs to ${roleLabel}. Please choose the ${roleLabel} login option.`);
    }

    if (userRow.role === 'testing_center' && userRow.verification_status !== 'Verified') {
      recordLoginEvent({
        userId: userRow.id,
        email: userRow.email,
        fullName: userRow.full_name,
        role: userRow.role,
        status: 'FAILED',
        req,
      });
      const msg = userRow.verification_status === 'Rejected'
        ? 'Your Soil Testing Center registration was rejected by Admin.'
        : 'Your Soil Testing Center registration is pending Admin verification. Please wait for approval.';
      return sendError(res, 403, msg);
    }

    recordLoginEvent({
      userId: userRow.id,
      email: userRow.email,
      fullName: userRow.full_name,
      role: userRow.role,
      status: 'SUCCESS',
      req,
    });

    const token = createSession(userRow.id);
    const profile = getUserProfile(userRow.id);

    return sendJson(
      res,
      200,
      { token, user: sanitizeUser(userRow), profile },
      { 'Set-Cookie': buildSessionCookie(token, req, 604800) },
      req
    );
  }

  // Logout
  if (method === 'POST' && pathname === '/api/auth/logout') {
    const sessionUser = getSessionUser(req);
    if (sessionUser?.token) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(sessionUser.token);
    }
    return sendJson(
      res,
      200,
      { ok: true },
      { 'Set-Cookie': buildSessionCookie('', req, 0) },
      req
    );
  }

  // Require authenticated user for all remaining endpoints
  const currentUser = getSessionUser(req);
  if (!currentUser) {
    return sendError(res, 401, 'Authentication required. Please sign in.');
  }

  // Current user + profile
  if (method === 'GET' && pathname === '/api/auth/me') {
    const profile = getUserProfile(currentUser.id);
    return sendJson(res, 200, {
      user: sanitizeUser(currentUser),
      profile,
    });
  }

  // Update own profile (for ALL users: Farmer, Testing Center, Admin)
  if (method === 'PUT' && pathname === '/api/profile') {
    const body = await parseBody(req);
    const fullName = String(body.full_name ?? currentUser.full_name).trim();
    if (!fullName) {
      return sendError(res, 400, 'Full name cannot be empty.');
    }

    const updatedAt = nowIso();
    db.prepare('UPDATE users SET full_name = ? WHERE id = ?').run(fullName, currentUser.id);

    const existingProfile = getUserProfile(currentUser.id);
    const fields = {
      phone: String(body.phone ?? existingProfile?.phone ?? '').trim(),
      village: String(body.village ?? existingProfile?.village ?? '').trim(),
      district: String(body.district ?? existingProfile?.district ?? '').trim(),
      state: String(body.state ?? existingProfile?.state ?? '').trim(),
      farm_size_acres: Number(body.farm_size_acres ?? existingProfile?.farm_size_acres ?? 0) || 0,
      primary_crop: String(body.primary_crop ?? existingProfile?.primary_crop ?? '').trim(),
      soil_type: String(body.soil_type ?? existingProfile?.soil_type ?? 'Loamy').trim(),
      irrigation_method: String(body.irrigation_method ?? existingProfile?.irrigation_method ?? 'Drip Irrigation').trim(),
      experience_years: parseInt(body.experience_years ?? existingProfile?.experience_years ?? 0, 10) || 0,
      bio: String(body.bio ?? existingProfile?.bio ?? '').trim(),
      lab_name: String(body.lab_name ?? existingProfile?.lab_name ?? '').trim(),
      preferred_language: String(body.preferred_language ?? existingProfile?.preferred_language ?? 'en').trim(),
    };

    if (existingProfile) {
      db.prepare(`
        UPDATE farmer_profiles
        SET phone = ?, village = ?, district = ?, state = ?, farm_size_acres = ?,
            primary_crop = ?, soil_type = ?, irrigation_method = ?, experience_years = ?,
            bio = ?, lab_name = ?, preferred_language = ?, updated_at = ?
        WHERE user_id = ?
      `).run(
        fields.phone,
        fields.village,
        fields.district,
        fields.state,
        fields.farm_size_acres,
        fields.primary_crop,
        fields.soil_type,
        fields.irrigation_method,
        fields.experience_years,
        fields.bio,
        fields.lab_name,
        fields.preferred_language,
        updatedAt,
        currentUser.id
      );
    } else {
      db.prepare(`
        INSERT INTO farmer_profiles (
          user_id, phone, village, district, state, farm_size_acres,
          primary_crop, soil_type, irrigation_method, experience_years,
          bio, lab_name, preferred_language, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        currentUser.id,
        fields.phone,
        fields.village,
        fields.district,
        fields.state,
        fields.farm_size_acres,
        fields.primary_crop,
        fields.soil_type,
        fields.irrigation_method,
        fields.experience_years,
        fields.bio,
        fields.lab_name,
        fields.preferred_language,
        updatedAt
      );
    }

    const updatedUser = db.prepare('SELECT id, full_name, email, role, created_at FROM users WHERE id = ?').get(currentUser.id);
    const updatedProfile = getUserProfile(currentUser.id);
    return sendJson(res, 200, { user: updatedUser, profile: updatedProfile });
  }

  // --- MARKETPLACE ROUTES ---
  if (method === 'GET' && pathname === '/api/marketplace') {
    const type = (urlObj.searchParams.get('type') || '').trim().toLowerCase();
    const search = (urlObj.searchParams.get('search') || '').trim().toLowerCase();
    let sql = 'SELECT * FROM marketplace_listings WHERE 1=1';
    const params = [];
    if (type && ['supply', 'produce', 'wholesale'].includes(type)) {
      sql += ' AND listing_type = ?';
      params.push(type);
    }
    if (search) {
      sql += ' AND (LOWER(title) LIKE ? OR LOWER(category) LIKE ? OR LOWER(description) LIKE ? OR LOWER(seller_name) LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like, like, like);
    }
    sql += ' ORDER BY id DESC';
    const listings = db.prepare(sql).all(...params);
    return sendJson(res, 200, { listings });
  }

  if (method === 'POST' && pathname === '/api/marketplace') {
    const body = await parseBody(req);
    const title = String(body.title || '').trim();
    const price = Number(body.price);
    const listingType = ['supply', 'produce', 'wholesale'].includes(body.listing_type)
      ? body.listing_type
      : 'produce';
    if (!title || !Number.isFinite(price) || price <= 0) {
      return sendError(res, 400, 'Valid product/harvest title and price are required.');
    }

    const categoryDefault = listingType === 'wholesale'
      ? 'Wholesale'
      : (listingType === 'produce' ? 'Farmer Produce' : 'Seeds');
    const info = db.prepare(`
      INSERT INTO marketplace_listings (
        seller_id, listing_type, category, title, description, seller_name,
        price, unit, rating, stock_qty, in_stock, location, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `).run(
      currentUser.id,
      listingType,
      String(body.category || categoryDefault).trim(),
      title,
      String(body.description || 'Fresh quality agricultural listing.').trim(),
      String(body.seller_name || currentUser.full_name).trim(),
      price,
      String(body.unit || (listingType === 'wholesale' ? 'per Quintal' : 'per Pack')).trim(),
      4.8,
      Number(body.stock_qty) || 25,
      String(body.location || 'Karnataka').trim(),
      nowIso()
    );
    const created = db.prepare('SELECT * FROM marketplace_listings WHERE id = ?').get(Number(info.lastInsertRowid));
    return sendJson(res, 201, { listing: created });
  }

  const mktMatch = pathname.match(/^\/api\/marketplace\/(\d+)$/);
  if (method === 'DELETE' && mktMatch) {
    const lid = Number(mktMatch[1]);
    const existing = db.prepare('SELECT * FROM marketplace_listings WHERE id = ?').get(lid);
    if (!existing) return sendError(res, 404, 'Listing not found.');
    if (currentUser.role !== 'admin' && existing.seller_id !== currentUser.id) {
      return sendError(res, 403, 'Not authorized to remove this listing.');
    }
    db.prepare('DELETE FROM marketplace_listings WHERE id = ?').run(lid);
    return sendJson(res, 200, { ok: true });
  }

  if (method === 'GET' && pathname === '/api/marketplace/orders') {
    const rows = currentUser.role === 'admin'
      ? db.prepare('SELECT * FROM marketplace_orders ORDER BY id DESC').all()
      : db.prepare('SELECT * FROM marketplace_orders WHERE buyer_id = ? ORDER BY id DESC').all(currentUser.id);
    return sendJson(res, 200, { orders: rows });
  }

  if (method === 'POST' && pathname === '/api/marketplace/orders') {
    const body = await parseBody(req);
    const items = Array.isArray(body.items) ? body.items : [];
    if (!items.length) {
      return sendError(res, 400, 'Your cart is empty.');
    }
    const totalAmount = items.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 1), 0);
    const info = db.prepare(`
      INSERT INTO marketplace_orders (
        buyer_id, buyer_name, items_json, total_amount, delivery_address, status, created_at
      ) VALUES (?, ?, ?, ?, ?, 'Confirmed', ?)
    `).run(
      currentUser.id,
      currentUser.full_name,
      JSON.stringify(items),
      totalAmount,
      String(body.delivery_address || 'Farm Pickup / Local Hub').trim(),
      nowIso()
    );
    const order = db.prepare('SELECT * FROM marketplace_orders WHERE id = ?').get(Number(info.lastInsertRowid));
    return sendJson(res, 201, { order });
  }

  const VALID_SOIL_STATUSES = ['Pending', 'Sample Collected', 'Testing In Progress', 'Completed', 'Action Needed'];

  // Verified Testing Centers list (for Farmer soil booking dropdown & Admin)
  if (method === 'GET' && pathname === '/api/testing-centers') {
    const rows = db.prepare(`
      SELECT u.id, u.full_name, u.email,
             COALESCE(NULLIF(fp.lab_name, ''), u.full_name) AS lab_name,
             COALESCE(fp.village, '') AS village,
             COALESCE(fp.district, '') AS district,
             COALESCE(fp.state, '') AS state,
             COALESCE(fp.phone, '') AS phone
      FROM users u
      LEFT JOIN farmer_profiles fp ON fp.user_id = u.id
      WHERE u.role = 'testing_center' AND u.verification_status = 'Verified'
      ORDER BY lab_name ASC
    `).all();
    return sendJson(res, 200, { testingCenters: rows });
  }

  // Farmers dropdown list (for Admin and Testing Center)
  if (method === 'GET' && pathname === '/api/farmers-list') {
    if (!['admin', 'testing_center'].includes(currentUser.role)) {
      return sendError(res, 403, 'Access denied.');
    }
    const rows = db.prepare(`
      SELECT u.id, u.full_name, u.email, COALESCE(fp.village, '') AS village, COALESCE(fp.phone, '') AS phone
      FROM users u
      LEFT JOIN farmer_profiles fp ON fp.user_id = u.id
      WHERE u.role = 'farmer'
      ORDER BY u.full_name ASC
    `).all();
    return sendJson(res, 200, { farmers: rows });
  }

  // Soil Tests: list (own for farmer, assigned/unassigned for testing_center, all for admin)
  if (method === 'GET' && pathname === '/api/soil-tests') {
    if (currentUser.role === 'admin') {
      const rows = db.prepare(`
        SELECT st.*, u.full_name AS farmer_name, u.email AS farmer_email,
               COALESCE(fp.village, '') AS village, COALESCE(fp.phone, '') AS farmer_phone
        FROM soil_tests st
        JOIN users u ON u.id = st.farmer_id
        LEFT JOIN farmer_profiles fp ON fp.user_id = st.farmer_id
        ORDER BY st.id DESC
      `).all();
      return sendJson(res, 200, { soilTests: rows });
    }
    if (currentUser.role === 'testing_center') {
      const rows = db.prepare(`
        SELECT st.*, u.full_name AS farmer_name, u.email AS farmer_email,
               COALESCE(fp.village, '') AS village, COALESCE(fp.phone, '') AS farmer_phone
        FROM soil_tests st
        JOIN users u ON u.id = st.farmer_id
        LEFT JOIN farmer_profiles fp ON fp.user_id = st.farmer_id
        WHERE st.testing_center_id = ? OR st.testing_center_id IS NULL
        ORDER BY st.id DESC
      `).all(currentUser.id);
      return sendJson(res, 200, { soilTests: rows });
    }
    const rows = db.prepare(`
      SELECT st.*, u.full_name AS farmer_name, u.email AS farmer_email
      FROM soil_tests st
      JOIN users u ON u.id = st.farmer_id
      WHERE st.farmer_id = ?
      ORDER BY st.id DESC
    `).all(currentUser.id);
    return sendJson(res, 200, { soilTests: rows });
  }

  // Soil Tests: create
  if (method === 'POST' && pathname === '/api/soil-tests') {
    const body = await parseBody(req);
    const fieldName = String(body.field_name || '').trim();
    if (!fieldName) {
      return sendError(res, 400, 'Field / plot name is required.');
    }

    const isStaff = currentUser.role === 'admin' || currentUser.role === 'testing_center';
    const farmerId = isStaff && body.farmer_id
      ? Number(body.farmer_id)
      : currentUser.id;

    const farmerRow = db.prepare('SELECT id FROM users WHERE id = ?').get(farmerId);
    if (!farmerRow) {
      return sendError(res, 404, 'Selected farmer account was not found.');
    }

    let testingCenterId = null;
    let testingCenterName = '';
    if (body.testing_center_id) {
      const centerRow = db.prepare(`
        SELECT u.id, COALESCE(NULLIF(fp.lab_name, ''), u.full_name) AS center_name
        FROM users u
        LEFT JOIN farmer_profiles fp ON fp.user_id = u.id
        WHERE u.id = ? AND u.role = 'testing_center' AND u.verification_status = 'Verified'
      `).get(Number(body.testing_center_id));
      if (!centerRow) {
        return sendError(res, 400, 'Selected Soil Testing Center is not verified or does not exist.');
      }
      testingCenterId = centerRow.id;
      testingCenterName = centerRow.center_name;
    } else if (currentUser.role === 'testing_center') {
      testingCenterId = currentUser.id;
      const myProf = getUserProfile(currentUser.id);
      testingCenterName = myProf?.lab_name || currentUser.full_name;
    }

    const now = nowIso();
    const sampleCode = String(body.sample_code || '').trim() || generateSampleCode();
    const status = isStaff && VALID_SOIL_STATUSES.includes(body.status)
      ? body.status
      : (body.ph_level ? 'Completed' : 'Pending');
    const collectedBy = isStaff && ['Sample Collected', 'Testing In Progress', 'Completed', 'Action Needed'].includes(status)
      ? String(body.collected_by || currentUser.full_name).trim()
      : '';
    const testedBy = isStaff && ['Testing In Progress', 'Completed', 'Action Needed'].includes(status)
      ? String(body.tested_by || currentUser.full_name).trim()
      : '';

    try {
      const info = db.prepare(`
        INSERT INTO soil_tests (
          farmer_id, sample_code, field_name, ph_level, nitrogen_n, phosphorus_p,
          potassium_k, organic_carbon, moisture_pct, ec_ds_m, soil_texture,
          recommendation, status, collected_by, tested_by,
          testing_center_id, testing_center_name, tested_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        farmerId,
        sampleCode,
        fieldName,
        toNumberOrNull(body.ph_level),
        toNumberOrNull(body.nitrogen_n),
        toNumberOrNull(body.phosphorus_p),
        toNumberOrNull(body.potassium_k),
        toNumberOrNull(body.organic_carbon),
        toNumberOrNull(body.moisture_pct),
        toNumberOrNull(body.ec_ds_m),
        String(body.soil_texture || 'Loamy').trim(),
        String(body.recommendation || '').trim(),
        status,
        collectedBy,
        testedBy,
        testingCenterId,
        testingCenterName,
        body.tested_at || now,
        now
      );

      const created = db.prepare(`
        SELECT st.*, u.full_name AS farmer_name, u.email AS farmer_email,
               COALESCE(fp.village, '') AS village, COALESCE(fp.phone, '') AS farmer_phone
        FROM soil_tests st
        JOIN users u ON u.id = st.farmer_id
        LEFT JOIN farmer_profiles fp ON fp.user_id = st.farmer_id
        WHERE st.id = ?
      `).get(Number(info.lastInsertRowid));

      return sendJson(res, 201, { soilTest: created });
    } catch (err) {
      return sendError(res, 400, err.message || 'Could not create soil test record.');
    }
  }

  // Soil Tests: update / delete by ID
  const soilIdMatch = pathname.match(/^\/api\/soil-tests\/(\d+)$/);
  if (soilIdMatch) {
    const soilId = Number(soilIdMatch[1]);
    const existing = db.prepare('SELECT * FROM soil_tests WHERE id = ?').get(soilId);
    if (!existing) {
      return sendError(res, 404, 'Soil test record not found.');
    }
    const isStaff = currentUser.role === 'admin' || currentUser.role === 'testing_center';
    if (!isStaff && existing.farmer_id !== currentUser.id) {
      return sendError(res, 403, 'You do not have permission to modify this soil test.');
    }

    if (method === 'PUT') {
      const body = await parseBody(req);
      const nextStatus = isStaff && VALID_SOIL_STATUSES.includes(body.status)
        ? body.status
        : existing.status;

      let collectedBy = body.collected_by !== undefined
        ? String(body.collected_by).trim()
        : existing.collected_by;
      if (isStaff && !collectedBy && ['Sample Collected', 'Testing In Progress', 'Completed', 'Action Needed'].includes(nextStatus)) {
        collectedBy = currentUser.full_name;
      }

      let testedBy = body.tested_by !== undefined
        ? String(body.tested_by).trim()
        : existing.tested_by;
      if (isStaff && ['Testing In Progress', 'Completed', 'Action Needed'].includes(nextStatus)) {
        testedBy = currentUser.full_name;
      }

      db.prepare(`
        UPDATE soil_tests
        SET field_name = ?, ph_level = ?, nitrogen_n = ?, phosphorus_p = ?,
            potassium_k = ?, organic_carbon = ?, moisture_pct = ?, ec_ds_m = ?,
            soil_texture = ?, recommendation = ?, status = ?,
            collected_by = ?, tested_by = ?, updated_at = ?
        WHERE id = ?
      `).run(
        String(body.field_name ?? existing.field_name).trim(),
        body.ph_level !== undefined ? toNumberOrNull(body.ph_level) : existing.ph_level,
        body.nitrogen_n !== undefined ? toNumberOrNull(body.nitrogen_n) : existing.nitrogen_n,
        body.phosphorus_p !== undefined ? toNumberOrNull(body.phosphorus_p) : existing.phosphorus_p,
        body.potassium_k !== undefined ? toNumberOrNull(body.potassium_k) : existing.potassium_k,
        body.organic_carbon !== undefined ? toNumberOrNull(body.organic_carbon) : existing.organic_carbon,
        body.moisture_pct !== undefined ? toNumberOrNull(body.moisture_pct) : existing.moisture_pct,
        body.ec_ds_m !== undefined ? toNumberOrNull(body.ec_ds_m) : existing.ec_ds_m,
        String(body.soil_texture ?? existing.soil_texture).trim(),
        String(body.recommendation ?? existing.recommendation).trim(),
        nextStatus,
        collectedBy,
        testedBy,
        nowIso(),
        soilId
      );

      const updated = db.prepare(`
        SELECT st.*, u.full_name AS farmer_name, u.email AS farmer_email,
               COALESCE(fp.village, '') AS village, COALESCE(fp.phone, '') AS farmer_phone
        FROM soil_tests st
        JOIN users u ON u.id = st.farmer_id
        LEFT JOIN farmer_profiles fp ON fp.user_id = st.farmer_id
        WHERE st.id = ?
      `).get(soilId);

      return sendJson(res, 200, { soilTest: updated });
    }

    if (method === 'DELETE') {
      db.prepare('DELETE FROM soil_tests WHERE id = ?').run(soilId);
      return sendJson(res, 200, { ok: true });
    }
  }

  // Crop Records: list
  if (method === 'GET' && pathname === '/api/crops') {
    if (currentUser.role === 'admin') {
      const rows = db.prepare(`
        SELECT cr.*, u.full_name AS farmer_name, u.email AS farmer_email
        FROM crop_records cr
        JOIN users u ON u.id = cr.farmer_id
        ORDER BY cr.id DESC
      `).all();
      return sendJson(res, 200, { crops: rows });
    }
    const rows = db.prepare(`
      SELECT cr.*, u.full_name AS farmer_name
      FROM crop_records cr
      JOIN users u ON u.id = cr.farmer_id
      WHERE cr.farmer_id = ?
      ORDER BY cr.id DESC
    `).all(currentUser.id);
    return sendJson(res, 200, { crops: rows });
  }

  // Crop Records: create
  if (method === 'POST' && pathname === '/api/crops') {
    const body = await parseBody(req);
    const cropName = String(body.crop_name || '').trim();
    if (!cropName) {
      return sendError(res, 400, 'Crop name is required.');
    }

    const farmerId = currentUser.role === 'admin' && body.farmer_id
      ? Number(body.farmer_id)
      : currentUser.id;
    const validHealth = ['Healthy', 'Needs Water', 'Pest Alert', 'Harvested'].includes(body.health_status)
      ? body.health_status
      : 'Healthy';

    const info = db.prepare(`
      INSERT INTO crop_records (
        farmer_id, crop_name, season, area_acres, sowing_date, expected_harvest,
        health_status, notes, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      farmerId,
      cropName,
      String(body.season || 'Rabi 2026').trim(),
      Number(body.area_acres) || 1,
      String(body.sowing_date || new Date().toISOString().slice(0, 10)).trim(),
      String(body.expected_harvest || '').trim(),
      validHealth,
      String(body.notes || '').trim(),
      nowIso()
    );

    const created = db.prepare('SELECT * FROM crop_records WHERE id = ?').get(Number(info.lastInsertRowid));
    return sendJson(res, 201, { crop: created });
  }

  // Crop Records: update / delete
  const cropIdMatch = pathname.match(/^\/api\/crops\/(\d+)$/);
  if (cropIdMatch) {
    const cropId = Number(cropIdMatch[1]);
    const existing = db.prepare('SELECT * FROM crop_records WHERE id = ?').get(cropId);
    if (!existing) {
      return sendError(res, 404, 'Crop record not found.');
    }
    if (currentUser.role !== 'admin' && existing.farmer_id !== currentUser.id) {
      return sendError(res, 403, 'You do not have permission to modify this crop record.');
    }

    if (method === 'PUT') {
      const body = await parseBody(req);
      const validHealth = ['Healthy', 'Needs Water', 'Pest Alert', 'Harvested'].includes(body.health_status)
        ? body.health_status
        : existing.health_status;

      db.prepare(`
        UPDATE crop_records
        SET crop_name = ?, season = ?, area_acres = ?, sowing_date = ?,
            expected_harvest = ?, health_status = ?, notes = ?, updated_at = ?
        WHERE id = ?
      `).run(
        String(body.crop_name ?? existing.crop_name).trim(),
        String(body.season ?? existing.season).trim(),
        Number(body.area_acres ?? existing.area_acres) || existing.area_acres,
        String(body.sowing_date ?? existing.sowing_date).trim(),
        String(body.expected_harvest ?? existing.expected_harvest).trim(),
        validHealth,
        String(body.notes ?? existing.notes).trim(),
        nowIso(),
        cropId
      );

      const updated = db.prepare('SELECT * FROM crop_records WHERE id = ?').get(cropId);
      return sendJson(res, 200, { crop: updated });
    }

    if (method === 'DELETE') {
      db.prepare('DELETE FROM crop_records WHERE id = ?').run(cropId);
      return sendJson(res, 200, { ok: true });
    }
  }

  // --- ADMIN ROUTES ---
  if (pathname.startsWith('/api/admin/')) {
    if (currentUser.role !== 'admin') {
      return sendError(res, 403, 'Admin access required.');
    }

    if (method === 'GET' && pathname === '/api/admin/overview') {
      const totalUsers = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;
      const totalFarmers = db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'farmer'").get().cnt;
      const totalTestingCenters = db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'testing_center'").get().cnt;
      const pendingTestingCenters = db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'testing_center' AND verification_status = 'Pending'").get().cnt;
      const totalLogins = db.prepare("SELECT COUNT(*) AS cnt FROM login_history WHERE status IN ('SUCCESS', 'SIGNUP')").get().cnt;
      const failedLogins = db.prepare("SELECT COUNT(*) AS cnt FROM login_history WHERE status = 'FAILED'").get().cnt;
      const totalSoilTests = db.prepare('SELECT COUNT(*) AS cnt FROM soil_tests').get().cnt;
      const pendingSoilTests = db.prepare("SELECT COUNT(*) AS cnt FROM soil_tests WHERE status != 'Completed'").get().cnt;
      const totalCrops = db.prepare('SELECT COUNT(*) AS cnt FROM crop_records').get().cnt;
      const totalLoginEvents = db.prepare('SELECT COUNT(*) AS cnt FROM login_history').get().cnt;
      const totalProfiles = db.prepare('SELECT COUNT(*) AS cnt FROM farmer_profiles').get().cnt;
      const totalListings = db.prepare('SELECT COUNT(*) AS cnt FROM marketplace_listings').get().cnt;
      const totalOrders = db.prepare('SELECT COUNT(*) AS cnt FROM marketplace_orders').get().cnt;

      return sendJson(res, 200, {
        stats: {
          totalUsers,
          totalFarmers,
          totalTestingCenters,
          pendingTestingCenters,
          totalLogins,
          failedLogins,
          totalLoginEvents,
          totalSoilTests,
          pendingSoilTests,
          totalCrops,
          totalListings,
          totalOrders,
        },
        tables: [
          { name: 'login_history', label: 'User Login History', rows: totalLoginEvents },
          { name: 'users', label: 'Registered Accounts (Farmers, Admin, Testing Centers)', rows: totalUsers },
          { name: 'farmer_profiles', label: 'User & Farmer Profiles', rows: totalProfiles },
          { name: 'soil_tests', label: 'Soil Testing Records', rows: totalSoilTests },
          { name: 'crop_records', label: 'Crop & Field Records', rows: totalCrops },
          { name: 'marketplace_listings', label: 'Marketplace Listings (Supplies, Harvest, Wholesale)', rows: totalListings },
          { name: 'marketplace_orders', label: 'Marketplace Orders', rows: totalOrders },
        ],
      });
    }

    // Admin: list & verify testing centers
    if (method === 'GET' && pathname === '/api/admin/testing-centers') {
      const rows = db.prepare(`
        SELECT u.id, u.full_name, u.email, u.verification_status, u.created_at,
               COALESCE(NULLIF(fp.lab_name, ''), u.full_name) AS lab_name,
               COALESCE(fp.phone, '') AS phone,
               COALESCE(fp.village, '') AS village,
               COALESCE(fp.district, '') AS district,
               COALESCE(fp.state, '') AS state,
               (SELECT COUNT(*) FROM soil_tests st WHERE st.testing_center_id = u.id) AS assigned_tests
        FROM users u
        LEFT JOIN farmer_profiles fp ON fp.user_id = u.id
        WHERE u.role = 'testing_center'
        ORDER BY CASE u.verification_status WHEN 'Pending' THEN 0 WHEN 'Verified' THEN 1 ELSE 2 END, u.id DESC
      `).all();
      return sendJson(res, 200, { testingCenters: rows });
    }

    const verifyCenterMatch = pathname.match(/^\/api\/admin\/testing-centers\/(\d+)\/verify$/);
    if (method === 'PUT' && verifyCenterMatch) {
      const centerId = Number(verifyCenterMatch[1]);
      const target = db.prepare("SELECT id, full_name, email FROM users WHERE id = ? AND role = 'testing_center'").get(centerId);
      if (!target) {
        return sendError(res, 404, 'Testing center account not found.');
      }
      const body = await parseBody(req);
      const status = ['Verified', 'Rejected', 'Pending'].includes(body.status) ? body.status : 'Verified';
      db.prepare('UPDATE users SET verification_status = ? WHERE id = ?').run(status, centerId);
      const updated = db.prepare(`
        SELECT u.id, u.full_name, u.email, u.verification_status, u.created_at,
               COALESCE(NULLIF(fp.lab_name, ''), u.full_name) AS lab_name
        FROM users u
        LEFT JOIN farmer_profiles fp ON fp.user_id = u.id
        WHERE u.id = ?
      `).get(centerId);
      return sendJson(res, 200, { testingCenter: updated });
    }

    // Live SQLite table viewer for Admin
    const tableMatch = pathname.match(/^\/api\/admin\/table\/([a-z_]+)$/);
    if (method === 'GET' && tableMatch) {
      const table = tableMatch[1];
      const queries = {
        login_history: 'SELECT id, user_id, full_name, email, role, status, ip_address, user_agent, logged_in_at FROM login_history ORDER BY id DESC LIMIT 100',
        users: 'SELECT id, full_name, email, role, verification_status, created_at FROM users ORDER BY id DESC LIMIT 100',
        farmer_profiles: `
          SELECT fp.id, fp.user_id, u.full_name, u.email, u.role, fp.phone, fp.village, fp.district, fp.state,
                 fp.farm_size_acres, fp.primary_crop, fp.lab_name, fp.preferred_language, fp.updated_at
          FROM farmer_profiles fp
          JOIN users u ON u.id = fp.user_id
          ORDER BY fp.id DESC LIMIT 100
        `,
        soil_tests: `
          SELECT st.id, st.sample_code, u.full_name AS farmer_name, st.field_name, st.testing_center_name, st.status,
                 st.ph_level, st.nitrogen_n, st.phosphorus_p, st.potassium_k, st.moisture_pct,
                 st.collected_by, st.tested_by, st.updated_at
          FROM soil_tests st
          JOIN users u ON u.id = st.farmer_id
          ORDER BY st.id DESC LIMIT 100
        `,
        crop_records: `
          SELECT cr.id, u.full_name AS farmer_name, cr.crop_name, cr.season, cr.area_acres,
                 cr.sowing_date, cr.health_status, cr.notes, cr.updated_at
          FROM crop_records cr
          JOIN users u ON u.id = cr.farmer_id
          ORDER BY cr.id DESC LIMIT 100
        `,
        marketplace_listings: 'SELECT id, listing_type, category, title, seller_name, price, unit, stock_qty, location, created_at FROM marketplace_listings ORDER BY id DESC LIMIT 100',
        marketplace_orders: 'SELECT id, buyer_name, total_amount, delivery_address, status, created_at FROM marketplace_orders ORDER BY id DESC LIMIT 100',
      };
      const sql = queries[table];
      if (!sql) {
        return sendError(res, 404, 'Unknown database table.');
      }
      const rows = db.prepare(sql).all();
      const columns = rows.length ? Object.keys(rows[0]) : [];
      return sendJson(res, 200, { table, columns, rows });
    }

    if (method === 'GET' && pathname === '/api/admin/login-history') {
      const search = (urlObj.searchParams.get('search') || '').trim().toLowerCase();
      const statusFilter = (urlObj.searchParams.get('status') || '').trim().toUpperCase();

      let sql = 'SELECT * FROM login_history WHERE 1=1';
      const params = [];
      if (statusFilter && ['SUCCESS', 'FAILED', 'SIGNUP'].includes(statusFilter)) {
        sql += ' AND status = ?';
        params.push(statusFilter);
      }
      if (search) {
        sql += ' AND (LOWER(email) LIKE ? OR LOWER(full_name) LIKE ? OR LOWER(role) LIKE ?)';
        const like = `%${search}%`;
        params.push(like, like, like);
      }
      sql += ' ORDER BY id DESC LIMIT 500';

      const rows = db.prepare(sql).all(...params);
      return sendJson(res, 200, { loginHistory: rows });
    }

    if (method === 'GET' && pathname === '/api/admin/farmers') {
      const rows = db.prepare(`
        SELECT u.id AS user_id, u.full_name, u.email, u.role, u.created_at,
               fp.phone, fp.village, fp.district, fp.state, fp.farm_size_acres,
               fp.primary_crop, fp.soil_type, fp.irrigation_method,
               fp.experience_years, fp.bio, fp.updated_at,
               (SELECT COUNT(*) FROM soil_tests st WHERE st.farmer_id = u.id) AS soil_test_count,
               (SELECT COUNT(*) FROM crop_records cr WHERE cr.farmer_id = u.id) AS crop_count,
               (SELECT MAX(lh.logged_in_at) FROM login_history lh WHERE lh.user_id = u.id AND lh.status IN ('SUCCESS', 'SIGNUP')) AS last_login_at
        FROM users u
        LEFT JOIN farmer_profiles fp ON fp.user_id = u.id
        WHERE u.role = 'farmer'
        ORDER BY u.id DESC
      `).all();
      return sendJson(res, 200, { farmers: rows });
    }

    const adminFarmerMatch = pathname.match(/^\/api\/admin\/farmers\/(\d+)$/);
    if (method === 'PUT' && adminFarmerMatch) {
      const targetUserId = Number(adminFarmerMatch[1]);
      const targetUser = db.prepare('SELECT id, full_name, email, role FROM users WHERE id = ?').get(targetUserId);
      if (!targetUser) {
        return sendError(res, 404, 'Farmer user not found.');
      }

      const body = await parseBody(req);
      const fullName = String(body.full_name ?? targetUser.full_name).trim();
      if (!fullName) {
        return sendError(res, 400, 'Farmer full name is required.');
      }

      const updatedAt = nowIso();
      db.prepare('UPDATE users SET full_name = ? WHERE id = ?').run(fullName, targetUserId);

      const existing = getUserProfile(targetUserId);
      const fields = {
        phone: String(body.phone ?? existing?.phone ?? '').trim(),
        village: String(body.village ?? existing?.village ?? '').trim(),
        district: String(body.district ?? existing?.district ?? '').trim(),
        state: String(body.state ?? existing?.state ?? '').trim(),
        farm_size_acres: Number(body.farm_size_acres ?? existing?.farm_size_acres ?? 0) || 0,
        primary_crop: String(body.primary_crop ?? existing?.primary_crop ?? '').trim(),
        soil_type: String(body.soil_type ?? existing?.soil_type ?? 'Loamy').trim(),
        irrigation_method: String(body.irrigation_method ?? existing?.irrigation_method ?? 'Drip Irrigation').trim(),
        experience_years: parseInt(body.experience_years ?? existing?.experience_years ?? 0, 10) || 0,
        bio: String(body.bio ?? existing?.bio ?? '').trim(),
      };

      if (existing) {
        db.prepare(`
          UPDATE farmer_profiles
          SET phone = ?, village = ?, district = ?, state = ?, farm_size_acres = ?,
              primary_crop = ?, soil_type = ?, irrigation_method = ?, experience_years = ?,
              bio = ?, updated_at = ?
          WHERE user_id = ?
        `).run(
          fields.phone,
          fields.village,
          fields.district,
          fields.state,
          fields.farm_size_acres,
          fields.primary_crop,
          fields.soil_type,
          fields.irrigation_method,
          fields.experience_years,
          fields.bio,
          updatedAt,
          targetUserId
        );
      } else {
        db.prepare(`
          INSERT INTO farmer_profiles (
            user_id, phone, village, district, state, farm_size_acres,
            primary_crop, soil_type, irrigation_method, experience_years, bio, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          targetUserId,
          fields.phone,
          fields.village,
          fields.district,
          fields.state,
          fields.farm_size_acres,
          fields.primary_crop,
          fields.soil_type,
          fields.irrigation_method,
          fields.experience_years,
          fields.bio,
          updatedAt
        );
      }

      const refreshed = db.prepare(`
        SELECT u.id AS user_id, u.full_name, u.email, u.role, u.created_at,
               fp.phone, fp.village, fp.district, fp.state, fp.farm_size_acres,
               fp.primary_crop, fp.soil_type, fp.irrigation_method,
               fp.experience_years, fp.bio, fp.updated_at
        FROM users u
        LEFT JOIN farmer_profiles fp ON fp.user_id = u.id
        WHERE u.id = ?
      `).get(targetUserId);

      return sendJson(res, 200, { farmer: refreshed });
    }

    if (method === 'GET' && pathname === '/api/admin/users') {
      const rows = db.prepare(`
        SELECT u.id, u.full_name, u.email, u.role, u.created_at,
               (SELECT COUNT(*) FROM login_history lh WHERE lh.user_id = u.id AND lh.status IN ('SUCCESS', 'SIGNUP')) AS login_count
        FROM users u
        ORDER BY u.id DESC
      `).all();
      return sendJson(res, 200, { users: rows });
    }

    const exportMatch = pathname.match(/^\/api\/admin\/export\/([a-z_]+)$/);
    if (method === 'GET' && exportMatch) {
      const table = exportMatch[1];
      const format = (urlObj.searchParams.get('format') || 'json').toLowerCase();
      const queries = {
        login_history: 'SELECT * FROM login_history ORDER BY id DESC',
        users: 'SELECT id, full_name, email, role, created_at FROM users ORDER BY id DESC',
        farmer_profiles: `
          SELECT fp.*, u.full_name, u.email
          FROM farmer_profiles fp
          JOIN users u ON u.id = fp.user_id
          ORDER BY fp.id DESC
        `,
        soil_tests: `
          SELECT st.*, u.full_name AS farmer_name, u.email AS farmer_email
          FROM soil_tests st
          JOIN users u ON u.id = st.farmer_id
          ORDER BY st.id DESC
        `,
        crop_records: `
          SELECT cr.*, u.full_name AS farmer_name, u.email AS farmer_email
          FROM crop_records cr
          JOIN users u ON u.id = cr.farmer_id
          ORDER BY cr.id DESC
        `,
        marketplace_listings: 'SELECT * FROM marketplace_listings ORDER BY id DESC',
        marketplace_orders: 'SELECT * FROM marketplace_orders ORDER BY id DESC',
      };

      const sql = queries[table];
      if (!sql) {
        return sendError(res, 404, 'Unknown export table.');
      }

      const rows = db.prepare(sql).all();
      if (format === 'csv') {
        const csv = toCsv(rows);
        res.writeHead(200, {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${table}.csv"`,
        });
        res.end(csv);
        return;
      }

      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${table}.json"`,
      });
      res.end(JSON.stringify(rows, null, 2));
      return;
    }
  }

  return sendError(res, 404, 'API endpoint not found.');
}

function serveStatic(req, res, urlObj) {
  let reqPath = decodeURIComponent(urlObj.pathname);
  if (reqPath === '/') reqPath = '/index.html';

  const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.join(PUBLIC_DIR, safePath);

  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(fullPath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        // Fallback to index.html for SPA routes
        fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (idxErr, idxContent) => {
          if (idxErr) {
            res.writeHead(404);
            res.end('Not Found');
            return;
          }
          res.writeHead(200, {
            'Content-Type': 'text/html; charset=utf-8',
            ...buildSecurityHeaders(req),
          });
          res.end(idxContent);
        });
        return;
      }
      res.writeHead(500);
      res.end('Internal Server Error');
      return;
    }

    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      ...buildSecurityHeaders(req),
    });
    res.end(content);
  });
}

async function requestHandler(req, res) {
  const proto = isHttpsRequest(req) ? 'https' : 'http';
  const urlObj = new URL(req.url, `${proto}://${req.headers.host || 'localhost'}`);
  try {
    if (urlObj.pathname.startsWith('/api/')) {
      await handleApi(req, res, urlObj);
    } else {
      serveStatic(req, res, urlObj);
    }
  } catch (err) {
    console.error('Server error:', err);
    if (!res.headersSent) {
      sendError(res, 500, err.message || 'Internal server error.');
    }
  }
}

const server = http.createServer(requestHandler);

function getLanAddresses() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const list of Object.values(nets)) {
    for (const info of list || []) {
      if (info.family === 'IPv4' && !info.internal) {
        ips.push(info.address);
      }
    }
  }
  return ips;
}

if (require.main === module) {
  const certPath = process.env.SSL_CERT_PATH;
  const keyPath = process.env.SSL_KEY_PATH;

  if (certPath && keyPath && fs.existsSync(certPath) && fs.existsSync(keyPath)) {
    const tlsOptions = {
      cert: fs.readFileSync(certPath),
      key: fs.readFileSync(keyPath),
    };
    const httpsServer = https.createServer(tlsOptions, requestHandler);
    httpsServer.listen(HTTPS_PORT, HOST, () => {
      console.log(`Soil Testing Portal HTTPS running at https://localhost:${HTTPS_PORT}`);
      for (const ip of getLanAddresses()) {
        console.log(`Mobile LAN HTTPS: https://${ip}:${HTTPS_PORT}`);
      }
    });

    if (process.env.HTTPS_REDIRECT === 'true') {
      http.createServer((req, res) => {
        const host = (req.headers.host || 'localhost').split(':')[0];
        res.writeHead(301, { Location: `https://${host}:${HTTPS_PORT}${req.url}` });
        res.end();
      }).listen(PORT, HOST);
    }
  } else {
    server.listen(PORT, HOST, () => {
      console.log(`Soil Testing Portal running at http://localhost:${PORT}`);
      for (const ip of getLanAddresses()) {
        console.log(`Mobile LAN URL: http://${ip}:${PORT}`);
      }
    });
  }
}

module.exports = { server, isHttpsRequest, buildSessionCookie };
