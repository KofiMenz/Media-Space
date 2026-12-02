import { DatabaseSync } from 'node:sqlite';
import { SEED_BILLBOARDS, AREA_COORDS } from '../src/data/billboards.js';
import bcrypt from 'bcryptjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'media-space.db');

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('advertiser', 'owner')),
    company TEXT,
    phone TEXT,
    subaccount_code TEXT,
    is_admin INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    terms_accepted_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS boards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    company TEXT NOT NULL,
    contact_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    whatsapp TEXT,
    email TEXT NOT NULL,
    city TEXT NOT NULL,
    area TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('static','digital','mobile','banner')),
    size TEXT NOT NULL,
    impressions INTEGER NOT NULL DEFAULT 0,
    price INTEGER NOT NULL,
    period TEXT NOT NULL DEFAULT 'per month',
    available_from TEXT,
    description TEXT,
    image TEXT,
    lat REAL,
    lng REAL,
    featured INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending_payment' CHECK (status IN ('pending_payment','active','suspended')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_boards_city ON boards(city);
  CREATE INDEX IF NOT EXISTS idx_boards_owner ON boards(owner_id);

  CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reference TEXT NOT NULL UNIQUE,
    board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
    owner_id INTEGER NOT NULL REFERENCES users(id),
    email TEXT NOT NULL,
    amount INTEGER NOT NULL,
    fee_amount INTEGER,
    commission_amount INTEGER,
    currency TEXT NOT NULL DEFAULT 'GHS',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','failed')),
    channel TEXT,
    paid_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS inquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
    advertiser_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','read','archived')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_inquiries_board ON inquiries(board_id);

  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
    advertiser_id INTEGER NOT NULL REFERENCES users(id),
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    months REAL NOT NULL,
    amount INTEGER NOT NULL,
    commission_percent REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','paid','cancelled')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_bookings_board ON bookings(board_id);
  CREATE INDEX IF NOT EXISTS idx_bookings_advertiser ON bookings(advertiser_id);

  CREATE TABLE IF NOT EXISTS listing_intents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reference TEXT NOT NULL UNIQUE,
    owner_id INTEGER NOT NULL REFERENCES users(id),
    email TEXT NOT NULL,
    amount INTEGER NOT NULL,
    fee_amount INTEGER,
    commission_amount INTEGER,
    payload TEXT NOT NULL,
    board_id INTEGER REFERENCES boards(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','failed')),
    channel TEXT,
    paid_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS booking_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reference TEXT NOT NULL UNIQUE,
    booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    payer_id INTEGER NOT NULL REFERENCES users(id),
    email TEXT NOT NULL,
    amount INTEGER NOT NULL,
    currency TEXT NOT NULL DEFAULT 'GHS',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','failed')),
    channel TEXT,
    paid_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// Migration: add status column to boards created before payments existed
const boardCols = db.prepare(`PRAGMA table_info(boards)`).all().map((c) => c.name);
if (!boardCols.includes('status')) {
  db.exec(`ALTER TABLE boards ADD COLUMN status TEXT NOT NULL DEFAULT 'active'`);
}
const userCols = db.prepare(`PRAGMA table_info(users)`).all().map((c) => c.name);
if (!userCols.includes('subaccount_code')) {
  db.exec(`ALTER TABLE users ADD COLUMN subaccount_code TEXT`);
}
if (!userCols.includes('is_admin')) {
  db.exec(`ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0`);
}
if (!userCols.includes('is_active')) {
  db.exec(`ALTER TABLE users ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1`);
}
if (!userCols.includes('terms_accepted_at')) {
  db.exec(`ALTER TABLE users ADD COLUMN terms_accepted_at TEXT`);
}
// Migration: GPS coordinates on boards
const boardColsNow = db.prepare(`PRAGMA table_info(boards)`).all().map((c) => c.name);
if (!boardColsNow.includes('lat')) db.exec(`ALTER TABLE boards ADD COLUMN lat REAL`);
if (!boardColsNow.includes('lng')) db.exec(`ALTER TABLE boards ADD COLUMN lng REAL`);

// Migration: fee/commission breakdown on payments
const payCols = db.prepare(`PRAGMA table_info(payments)`).all().map((c) => c.name);
if (!payCols.includes('fee_amount')) db.exec(`ALTER TABLE payments ADD COLUMN fee_amount INTEGER`);
if (!payCols.includes('commission_amount')) db.exec(`ALTER TABLE payments ADD COLUMN commission_amount INTEGER`);

// Backfill coordinates for known city|area combos
{
  const upd = db.prepare('UPDATE boards SET lat = ?, lng = ? WHERE city = ? AND area = ? AND lat IS NULL');
  for (const [key, [lat, lng]] of Object.entries(AREA_COORDS)) {
    const [city, area] = key.split('|');
    upd.run(lat, lng, city, area);
  }
}
db.prepare(`UPDATE users SET is_admin = 1 WHERE email = 'admin@mediaspace.gh'`).run();

// ---------- Seed ----------
const userCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
if (userCount === 0) {
  const insUser = db.prepare(
    'INSERT INTO users (name, email, password_hash, role, company, phone) VALUES (?,?,?,?,?,?)'
  );
  const demoHash = bcrypt.hashSync('password123', 10);
  const demo = insUser.run('Demo Billboard Co.', 'demo@mediaspace.gh', demoHash, 'owner', 'Demo Billboard Co.', '+233 24 000 0000');
  insUser.run('MediaSpace Admin', 'admin@mediaspace.gh', bcrypt.hashSync('admin123', 10), 'owner', 'MindsEYE Cr8tive Limited', '+233 30 000 0000');
  insUser.run('Kofi Advertiser', 'advertiser@mediaspace.gh', bcrypt.hashSync('advertiser123', 10), 'advertiser', null, null);

  const insBoard = db.prepare(`
    INSERT INTO boards (owner_id, company, contact_name, phone, whatsapp, email, city, area, type,
      size, impressions, price, period, available_from, description, image, featured, status)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  `);
  for (const b of SEED_BILLBOARDS) {
    insBoard.run(
      demo.lastInsertRowid, b.company, b.contactName, b.phone, b.whatsapp, b.email,
      b.city, b.area, b.type, b.size, b.impressions, b.price, b.period,
      b.availableFrom || null, b.description, b.image || null, b.featured ? 1 : 0, 'active'
    );
  }
  console.log(`[db] seeded ${SEED_BILLBOARDS.length} boards, demo login: demo@mediaspace.gh / password123`);
}
