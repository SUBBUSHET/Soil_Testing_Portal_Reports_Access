const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const DB_PATH = path.join(__dirname, 'agri.db');
const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

function nowIso() {
  return new Date().toISOString();
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'farmer' CHECK (role IN ('farmer', 'admin', 'testing_center')),
      verification_status TEXT NOT NULL DEFAULT 'Verified' CHECK (verification_status IN ('Pending', 'Verified', 'Rejected')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS login_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      email TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('SUCCESS', 'FAILED', 'SIGNUP')),
      ip_address TEXT NOT NULL,
      user_agent TEXT NOT NULL,
      logged_in_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS farmer_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      village TEXT NOT NULL DEFAULT '',
      district TEXT NOT NULL DEFAULT '',
      state TEXT NOT NULL DEFAULT '',
      farm_size_acres REAL NOT NULL DEFAULT 0,
      primary_crop TEXT NOT NULL DEFAULT '',
      soil_type TEXT NOT NULL DEFAULT 'Loamy',
      irrigation_method TEXT NOT NULL DEFAULT 'Drip Irrigation',
      experience_years INTEGER NOT NULL DEFAULT 0,
      bio TEXT NOT NULL DEFAULT '',
      lab_name TEXT NOT NULL DEFAULT '',
      preferred_language TEXT NOT NULL DEFAULT 'en',
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS soil_tests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_id INTEGER NOT NULL,
      sample_code TEXT NOT NULL UNIQUE,
      field_name TEXT NOT NULL,
      ph_level REAL,
      nitrogen_n REAL,
      phosphorus_p REAL,
      potassium_k REAL,
      organic_carbon REAL,
      moisture_pct REAL,
      ec_ds_m REAL,
      soil_texture TEXT NOT NULL DEFAULT 'Clay Loam',
      recommendation TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Sample Collected', 'Testing In Progress', 'Completed', 'Action Needed')),
      collected_by TEXT NOT NULL DEFAULT '',
      tested_by TEXT NOT NULL DEFAULT '',
      testing_center_id INTEGER,
      testing_center_name TEXT NOT NULL DEFAULT '',
      tested_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (farmer_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (testing_center_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS crop_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_id INTEGER NOT NULL,
      crop_name TEXT NOT NULL,
      season TEXT NOT NULL,
      area_acres REAL NOT NULL DEFAULT 1,
      sowing_date TEXT NOT NULL,
      expected_harvest TEXT NOT NULL DEFAULT '',
      health_status TEXT NOT NULL DEFAULT 'Healthy' CHECK (health_status IN ('Healthy', 'Needs Water', 'Pest Alert', 'Harvested')),
      notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      FOREIGN KEY (farmer_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS marketplace_listings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_id INTEGER,
      listing_type TEXT NOT NULL CHECK (listing_type IN ('supply', 'produce', 'wholesale')),
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      seller_name TEXT NOT NULL,
      price REAL NOT NULL,
      unit TEXT NOT NULL DEFAULT 'per Bag',
      rating REAL NOT NULL DEFAULT 4.8,
      stock_qty INTEGER NOT NULL DEFAULT 20,
      in_stock INTEGER NOT NULL DEFAULT 1,
      location TEXT NOT NULL DEFAULT 'Bengaluru Rural',
      created_at TEXT NOT NULL,
      FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS marketplace_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      buyer_id INTEGER NOT NULL,
      buyer_name TEXT NOT NULL,
      items_json TEXT NOT NULL,
      total_amount REAL NOT NULL,
      delivery_address TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Confirmed',
      created_at TEXT NOT NULL,
      FOREIGN KEY (buyer_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  migrateExistingTables();

  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM users').get();
  if (countRow.cnt === 0) {
    seedInitialData();
  } else {
    ensureTestingCenterSeed();
  }
  ensureMarketplaceSeed();
}

function migrateExistingTables() {
  const usersMeta = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'").get();
  if (usersMeta && !usersMeta.sql.includes('testing_center')) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec(`
      BEGIN;
      CREATE TABLE users_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'farmer' CHECK (role IN ('farmer', 'admin', 'testing_center')),
        created_at TEXT NOT NULL
      );
      INSERT INTO users_new (id, full_name, email, password_hash, role, created_at)
      SELECT id, full_name, email, password_hash, role, created_at FROM users;
      DROP TABLE users;
      ALTER TABLE users_new RENAME TO users;
      COMMIT;
    `);
    db.exec('PRAGMA foreign_keys = ON;');
  }

  const soilMeta = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'soil_tests'").get();
  if (soilMeta && (!soilMeta.sql.includes('Sample Collected') || !soilMeta.sql.includes('collected_by'))) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec(`
      BEGIN;
      CREATE TABLE soil_tests_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        farmer_id INTEGER NOT NULL,
        sample_code TEXT NOT NULL UNIQUE,
        field_name TEXT NOT NULL,
        ph_level REAL,
        nitrogen_n REAL,
        phosphorus_p REAL,
        potassium_k REAL,
        organic_carbon REAL,
        moisture_pct REAL,
        ec_ds_m REAL,
        soil_texture TEXT NOT NULL DEFAULT 'Clay Loam',
        recommendation TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Sample Collected', 'Testing In Progress', 'Completed', 'Action Needed')),
        collected_by TEXT NOT NULL DEFAULT '',
        tested_by TEXT NOT NULL DEFAULT '',
        tested_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (farmer_id) REFERENCES users(id) ON DELETE CASCADE
      );
      INSERT INTO soil_tests_new (
        id, farmer_id, sample_code, field_name, ph_level, nitrogen_n, phosphorus_p,
        potassium_k, organic_carbon, moisture_pct, ec_ds_m, soil_texture,
        recommendation, status, collected_by, tested_by, tested_at, updated_at
      )
      SELECT id, farmer_id, sample_code, field_name, ph_level, nitrogen_n, phosphorus_p,
        potassium_k, organic_carbon, moisture_pct, ec_ds_m, soil_texture,
        recommendation, status, '', '', tested_at, updated_at
      FROM soil_tests;
      DROP TABLE soil_tests;
      ALTER TABLE soil_tests_new RENAME TO soil_tests;
      COMMIT;
    `);
    db.exec('PRAGMA foreign_keys = ON;');
  }

  const fpCols = db.prepare('PRAGMA table_info(farmer_profiles)').all().map((c) => c.name);
  if (!fpCols.includes('lab_name')) {
    db.exec("ALTER TABLE farmer_profiles ADD COLUMN lab_name TEXT NOT NULL DEFAULT ''");
  }
  if (!fpCols.includes('preferred_language')) {
    db.exec("ALTER TABLE farmer_profiles ADD COLUMN preferred_language TEXT NOT NULL DEFAULT 'en'");
  }

  const userCols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  if (!userCols.includes('verification_status')) {
    db.exec("ALTER TABLE users ADD COLUMN verification_status TEXT NOT NULL DEFAULT 'Verified'");
  }

  const stCols = db.prepare('PRAGMA table_info(soil_tests)').all().map((c) => c.name);
  if (!stCols.includes('testing_center_id')) {
    db.exec('ALTER TABLE soil_tests ADD COLUMN testing_center_id INTEGER');
  }
  if (!stCols.includes('testing_center_name')) {
    db.exec("ALTER TABLE soil_tests ADD COLUMN testing_center_name TEXT NOT NULL DEFAULT ''");
  }
}

function ensureMarketplaceSeed() {
  const cnt = db.prepare('SELECT COUNT(*) AS cnt FROM marketplace_listings').get().cnt;
  if (cnt > 0) return;

  const created = nowIso();
  const farmer = db.prepare("SELECT id, full_name FROM users WHERE role = 'farmer' ORDER BY id ASC LIMIT 1").get();
  const farmerId = farmer ? farmer.id : null;

  const insertItem = db.prepare(`
    INSERT INTO marketplace_listings (
      seller_id, listing_type, category, title, description, seller_name,
      price, unit, rating, stock_qty, in_stock, location, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const items = [
    [null, 'supply', 'Fertilizers', 'Organic NPK Bio-Fertilizer (50 kg)', 'Enriched microbial NPK formulation improving root vigor and soil organic carbon.', 'Karnataka Agro Supplies', 780, 'per Bag', 4.8, 45, 1, 'Devanahalli, Bengaluru Rural'],
    [null, 'supply', 'Equipment', 'Drip Irrigation Kit (1 Acre)', 'Complete inline drip system with pressure-compensating emitters and filter.', 'GreenDrop Systems', 11500, 'per Set', 4.9, 12, 1, 'Yelahanka Agri Hub'],
    [null, 'supply', 'Seeds', 'Hybrid Ragi Seed (GPU-28, 10 kg)', 'High-yielding drought-tolerant finger millet variety suited for red loamy soil.', 'UAS Seed Center', 620, 'per Pack', 4.7, 60, 1, 'GKVK Bengaluru'],
    [null, 'supply', 'Fertilizers', 'Neem Cake Organic Manure (40 kg)', 'Natural pest-repellent soil conditioner rich in organic nitrogen.', 'Sahyadri Bio Inputs', 540, 'per Bag', 4.6, 0, 0, 'Tumakuru'],
    [farmerId, 'produce', 'Farmer Produce', 'Fresh Sona Masoori Paddy (Direct Farm)', 'Pesticide-free freshly harvested paddy direct from certified farm.', 'Ravi Kumar Farms', 2650, 'per Quintal', 4.9, 35, 1, 'Nandigama, Kolar'],
    [farmerId, 'wholesale', 'Wholesale', 'Wholesale Groundnut Bulk Lot (50 Quintals)', 'Grade-A sun-dried groundnut pods ready for mandi or oil mill trade.', 'Lakshmi Agro Collective', 5800, 'per Quintal', 4.8, 50, 1, 'Devanahalli, Bengaluru Rural'],
    [null, 'supply', 'Equipment', 'Digital Soil pH & Moisture Meter', 'Instant 3-in-1 field probe for pH, moisture, and sunlight checks.', 'AgriSense Tools', 1890, 'per Unit', 4.7, 18, 1, 'Bengaluru City'],
    [farmerId, 'wholesale', 'Wholesale', 'Bulk Red Onion Harvest Lot (30 Quintals)', 'Sorted export-grade red onions packed in 50 kg breathable mesh sacks.', 'Kolar Farmers FPO', 1950, 'per Quintal', 4.8, 30, 1, 'Kolar Mandi'],
  ];

  for (const row of items) {
    insertItem.run(...row, created);
  }
}

function ensureTestingCenterSeed() {
  let existingLab = db.prepare("SELECT id, full_name FROM users WHERE email = 'lab@agripulse.com'").get();
  const created = nowIso();
  if (!existingLab) {
    const labRes = db.prepare(`
      INSERT INTO users (full_name, email, password_hash, role, verification_status, created_at)
      VALUES ('AgriLab Soil Testing Center', 'lab@agripulse.com', ?, 'testing_center', 'Verified', ?)
    `).run(hashPassword('Lab@123'), created);
    const labId = Number(labRes.lastInsertRowid);
    existingLab = { id: labId, full_name: 'AgriLab Soil Testing Center' };
    db.prepare(`
      INSERT INTO login_history (
        user_id, email, full_name, role, status, ip_address, user_agent, logged_in_at
      ) VALUES (?, 'lab@agripulse.com', 'AgriLab Soil Testing Center', 'testing_center', 'SUCCESS', '127.0.0.1', 'Seeded Testing Center', ?)
    `).run(labId, created);
  }

  const labProf = db.prepare('SELECT id FROM farmer_profiles WHERE user_id = ?').get(existingLab.id);
  if (!labProf) {
    db.prepare(`
      INSERT INTO farmer_profiles (
        user_id, phone, village, district, state, lab_name, preferred_language, updated_at
      ) VALUES (?, '+91 80 2768 1100', 'Devanahalli', 'Bengaluru Rural', 'Karnataka', 'AgriLab Soil Testing Center', 'en', ?)
    `).run(existingLab.id, created);
  }

  let kolarLab = db.prepare("SELECT id FROM users WHERE email = 'kolarlab@agripulse.com'").get();
  if (!kolarLab) {
    const kRes = db.prepare(`
      INSERT INTO users (full_name, email, password_hash, role, verification_status, created_at)
      VALUES ('Kolar District Soil Health Lab', 'kolarlab@agripulse.com', ?, 'testing_center', 'Verified', ?)
    `).run(hashPassword('Lab@123'), created);
    const kId = Number(kRes.lastInsertRowid);
    db.prepare(`
      INSERT INTO farmer_profiles (
        user_id, phone, village, district, state, lab_name, preferred_language, updated_at
      ) VALUES (?, '+91 8152 224455', 'Kolar Town', 'Kolar', 'Karnataka', 'Kolar District Soil Health Lab', 'en', ?)
    `).run(kId, created);
  }

  db.prepare(`
    UPDATE soil_tests
    SET testing_center_id = ?, testing_center_name = ?
    WHERE testing_center_id IS NULL
  `).run(existingLab.id, existingLab.full_name);

  const sample104 = db.prepare("SELECT id FROM soil_tests WHERE sample_code = 'SOIL-2026-104'").get();
  if (!sample104) {
    const farmer = db.prepare("SELECT id FROM users WHERE role = 'farmer' ORDER BY id ASC LIMIT 1").get();
    if (farmer) {
      db.prepare(`
        INSERT INTO soil_tests (
          farmer_id, sample_code, field_name, soil_texture, moisture_pct,
          recommendation, status, collected_by, tested_by, testing_center_id, testing_center_name, tested_at, updated_at
        ) VALUES (?, 'SOIL-2026-104', 'South Canal Field', 'Clay Loam', 29.0, '', 'Sample Collected', 'AgriLab Soil Testing Center', '', ?, ?, ?, ?)
      `).run(farmer.id, existingLab.id, existingLab.full_name, created, created);
    }
  }
}

function seedInitialData() {
  const created = nowIso();

  const insertUser = db.prepare(`
    INSERT INTO users (full_name, email, password_hash, role, created_at)
    VALUES (?, ?, ?, ?, ?)
  `);

  const adminRes = insertUser.run(
    'Dr. Arjun Verma',
    'admin@agripulse.com',
    hashPassword('Admin@123'),
    'admin',
    created
  );
  const farmer1Res = insertUser.run(
    'Ravi Kumar',
    'ravi@agripulse.com',
    hashPassword('Farmer@123'),
    'farmer',
    created
  );
  const farmer2Res = insertUser.run(
    'Lakshmi Devi',
    'lakshmi@agripulse.com',
    hashPassword('Farmer@123'),
    'farmer',
    created
  );
  const labRes = insertUser.run(
    'AgriLab Soil Testing Center',
    'lab@agripulse.com',
    hashPassword('Lab@123'),
    'testing_center',
    created
  );

  const adminId = Number(adminRes.lastInsertRowid);
  const farmer1Id = Number(farmer1Res.lastInsertRowid);
  const farmer2Id = Number(farmer2Res.lastInsertRowid);
  const labId = Number(labRes.lastInsertRowid);

  const insertProfile = db.prepare(`
    INSERT INTO farmer_profiles (
      user_id, phone, village, district, state, farm_size_acres,
      primary_crop, soil_type, irrigation_method, experience_years, bio, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertProfile.run(
    farmer1Id,
    '+91 98450 11223',
    'Nandigama',
    'Kolar',
    'Karnataka',
    6.5,
    'Paddy & Tomato',
    'Red Loamy',
    'Drip Irrigation',
    12,
    'Practicing integrated nutrient management and seasonal crop rotation.',
    created
  );

  insertProfile.run(
    farmer2Id,
    '+91 97310 44556',
    'Devanahalli',
    'Bengaluru Rural',
    'Karnataka',
    4.2,
    'Ragi & Groundnut',
    'Sandy Loam',
    'Sprinkler',
    8,
    'Focused on organic compost enrichment and rainwater harvesting.',
    created
  );

  const insertSoil = db.prepare(`
    INSERT INTO soil_tests (
      farmer_id, sample_code, field_name, ph_level, nitrogen_n, phosphorus_p,
      potassium_k, organic_carbon, moisture_pct, ec_ds_m, soil_texture,
      recommendation, status, collected_by, tested_by, tested_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertSoil.run(
    farmer1Id,
    'SOIL-2026-101',
    'North Paddy Plot',
    6.6,
    265,
    24.5,
    190,
    0.72,
    34.2,
    0.42,
    'Red Loam',
    'Balanced NPK. Apply 25 kg/acre neem-coated urea before tillering stage.',
    'Completed',
    'AgriLab Soil Testing Center',
    'AgriLab Soil Testing Center',
    '2026-12-01T09:30:00.000Z',
    created
  );

  insertSoil.run(
    farmer1Id,
    'SOIL-2026-102',
    'East Tomato Terrace',
    5.4,
    185,
    14.0,
    142,
    0.48,
    22.8,
    0.38,
    'Clay Loam',
    'Slightly acidic soil. Apply agricultural lime (150 kg/acre) + vermicompost.',
    'Action Needed',
    'AgriLab Soil Testing Center',
    'AgriLab Soil Testing Center',
    '2026-12-04T11:15:00.000Z',
    created
  );

  insertSoil.run(
    farmer2Id,
    'SOIL-2026-103',
    'West Millet Block',
    7.1,
    240,
    21.0,
    210,
    0.64,
    26.5,
    0.31,
    'Sandy Loam',
    'Optimal pH for Ragi and Groundnut. Maintain organic mulch cover.',
    'Completed',
    'AgriLab Soil Testing Center',
    'AgriLab Soil Testing Center',
    '2026-12-05T14:20:00.000Z',
    created
  );

  insertSoil.run(
    farmer1Id,
    'SOIL-2026-104',
    'South Canal Field',
    null,
    null,
    null,
    null,
    null,
    29.0,
    null,
    'Clay Loam',
    '',
    'Sample Collected',
    'AgriLab Soil Testing Center',
    '',
    '2026-12-08T09:00:00.000Z',
    created
  );

  const insertCrop = db.prepare(`
    INSERT INTO crop_records (
      farmer_id, crop_name, season, area_acres, sowing_date, expected_harvest,
      health_status, notes, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertCrop.run(
    farmer1Id,
    'Sona Masoori Paddy',
    'Rabi 2026',
    4.0,
    '2026-11-10',
    '2027-03-05',
    'Healthy',
    'Drip lines checked; uniform germination observed.',
    created
  );

  insertCrop.run(
    farmer1Id,
    'Hybrid Tomato',
    'Rabi 2026',
    2.5,
    '2026-11-22',
    '2027-02-18',
    'Needs Water',
    'Scheduled evening irrigation cycle and lime dressing.',
    created
  );

  insertCrop.run(
    farmer2Id,
    'Finger Millet (Ragi)',
    'Rabi 2026',
    3.0,
    '2026-11-15',
    '2027-02-25',
    'Healthy',
    'Zero-chemical pest control applied.',
    created
  );

  const insertHistory = db.prepare(`
    INSERT INTO login_history (
      user_id, email, full_name, role, status, ip_address, user_agent, logged_in_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertHistory.run(
    farmer1Id,
    'ravi@agripulse.com',
    'Ravi Kumar',
    'farmer',
    'SUCCESS',
    '127.0.0.1',
    'Seeded Demo Session',
    '2026-12-08T08:15:00.000Z'
  );
  insertHistory.run(
    farmer2Id,
    'lakshmi@agripulse.com',
    'Lakshmi Devi',
    'farmer',
    'SUCCESS',
    '127.0.0.1',
    'Seeded Demo Session',
    '2026-12-08T09:42:00.000Z'
  );
  insertHistory.run(
    adminId,
    'admin@agripulse.com',
    'Dr. Arjun Verma',
    'admin',
    'SUCCESS',
    '127.0.0.1',
    'Seeded Admin Console',
    '2026-12-08T10:05:00.000Z'
  );
  insertHistory.run(
    labId,
    'lab@agripulse.com',
    'AgriLab Soil Testing Center',
    'testing_center',
    'SUCCESS',
    '127.0.0.1',
    'Seeded Testing Center',
    '2026-12-08T10:20:00.000Z'
  );

  ensureTestingCenterSeed();
}

initDatabase();

module.exports = {
  db,
  DB_PATH,
  nowIso,
  hashPassword,
  verifyPassword,
};
