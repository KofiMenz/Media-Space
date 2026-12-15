import express from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { db } from './db.js';
import { openapi } from './openapi.js';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

try { process.loadEnvFile?.(); } catch { /* no .env */ }

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'mediaspace-dev-secret-change-me';
const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY || '';
const PAYSTACK_BASE = 'https://api.paystack.co';
const LISTING_FEE_GHS = Number(process.env.LISTING_FEE_GHS || 50);
const LISTING_FEE_COMMISSION_PERCENT = Number(process.env.LISTING_FEE_COMMISSION_PERCENT ?? 10);
const COMMISSION_PERCENT = Number(process.env.COMMISSION_PERCENT || 15);
const PUBLIC_URL = process.env.PUBLIC_URL || 'http://localhost:5173';
// Listing fee total = base fee + commission % on top (e.g. GH₵50 + 10% = GH₵55)
const listingFeeTotalGhs = () => Math.round(LISTING_FEE_GHS * (1 + LISTING_FEE_COMMISSION_PERCENT / 100) * 100) / 100;

// Paystack webhook needs the raw body for HMAC verification — register before express.json()
app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  if (!PAYSTACK_SECRET) return res.status(200).json({ ok: true }); // mock mode: no-op
  const signature = req.headers['x-paystack-signature'] || '';
  const expected = crypto.createHmac('sha512', PAYSTACK_SECRET).update(req.body).digest('hex');
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    return res.status(401).json({ error: 'Invalid signature' });
  }
  const event = JSON.parse(req.body.toString());
  if (event.event === 'charge.success') {
    await settlePayment(event.data.reference, event.data.channel);
    await settleBookingPayment(event.data.reference, event.data.channel);
    await settleListingPayment(event.data.reference, event.data.channel);
  }
  res.status(200).json({ ok: true });
});

app.use(express.json());

// ---------- Auth helpers ----------
function sign(user) {
  return jwt.sign({ uid: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
}
function publicUser(u) {
  return { id: u.id, name: u.name, email: u.email, role: u.role, company: u.company, phone: u.phone, subaccountCode: u.subaccount_code || null, isAdmin: !!u.is_admin, termsAccepted: !!u.terms_accepted_at };
}
// Owners (non-admin) must accept the Terms & Owner Agreement before using owner features
const needsTerms = (u) => u.role === 'owner' && !u.is_admin && !u.terms_accepted_at;
async function auth(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    const claims = jwt.verify(token, JWT_SECRET);
    const user = await db.get('SELECT * FROM users WHERE id = ?', claims.uid);
    if (!user) return res.status(401).json({ error: 'User not found' });
    if (!user.is_active) return res.status(403).json({ error: 'Account suspended' });
    req.user = { ...user, uid: user.id };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}
const requireOwner = (req, res, next) => {
  if (req.user?.role !== 'owner') return res.status(403).json({ error: 'Billboard owner account required' });
  if (needsTerms(req.user)) return res.status(403).json({ error: 'terms_required', message: 'You must accept the Terms & Conditions and Owner Agreement first' });
  next();
};
const requireAdmin = (req, res, next) =>
  req.user?.is_admin ? next() : res.status(403).json({ error: 'Admin access required' });

// ---------- Auth routes ----------
app.post('/api/auth/register', async (req, res) => {
  const { name, password, role, company, phone } = req.body || {};
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required' });
  if (!['advertiser', 'owner'].includes(role)) return res.status(400).json({ error: 'Role must be advertiser or owner' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
  if (role === 'owner' && !company) return res.status(400).json({ error: 'Company name is required for billboard owners' });
  if (role === 'owner' && req.body.acceptTerms !== true) {
    return res.status(400).json({ error: 'Billboard owners must accept the Terms & Conditions and Owner Agreement' });
  }
  const exists = await db.get('SELECT id FROM users WHERE email = ?', email);
  if (exists) return res.status(409).json({ error: 'An account with this email already exists' });
  const hash = bcrypt.hashSync(password, 10);
  const info = await db.run('INSERT INTO users (name, email, password_hash, role, company, phone, terms_accepted_at) VALUES (?,?,?,?,?,?,?)', name, email, hash, role, role === 'owner' ? company : null, phone || null,
    role === 'owner' ? new Date().toISOString() : null);
  const user = await db.get('SELECT * FROM users WHERE id = ?', info.lastInsertRowid);
  res.status(201).json({ token: sign(user), user: publicUser(user) });
});

app.post('/api/auth/login', async (req, res) => {
  const { password } = req.body || {};
  const email = String(req.body?.email || '').trim().toLowerCase();
  const user = await db.get('SELECT * FROM users WHERE email = ?', email);
  if (!user || !bcrypt.compareSync(password || '', user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  if (!user.is_active) return res.status(403).json({ error: 'This account has been suspended. Contact support.' });
  res.json({ token: sign(user), user: publicUser(user) });
});

app.post('/api/auth/accept-terms', auth, async (req, res) => {
  await db.run(`UPDATE users SET terms_accepted_at = COALESCE(terms_accepted_at, datetime('now')) WHERE id = ?`, req.user.id);
  const user = await db.get('SELECT * FROM users WHERE id = ?', req.user.id);
  res.json({ user: publicUser(user) });
});

app.get('/api/auth/me', auth, async (req, res) => {
  const user = await db.get('SELECT * FROM users WHERE id = ?', req.user.uid);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user: publicUser(user) });
});

// ---------- Boards ----------
const boardSelect = `
  SELECT b.*, u.company AS owner_company, u.name AS owner_name
  FROM boards b JOIN users u ON u.id = b.owner_id
`;

app.get('/api/boards', async (req, res) => {
  const { city, area, type, maxPrice, q, sort } = req.query;
  const where = [`b.status = 'active'`];
  const params = [];
  if (city && city !== 'All') { where.push('b.city = ?'); params.push(city); }
  if (area && area !== 'All') { where.push('b.area = ?'); params.push(area); }
  if (type && type !== 'All') { where.push('b.type = ?'); params.push(type); }
  if (maxPrice) { where.push('b.price <= ?'); params.push(Number(maxPrice)); }
  if (q) {
    where.push('(b.company LIKE ? OR b.area LIKE ? OR b.city LIKE ? OR b.description LIKE ? OR b.size LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like, like, like);
  }
  const order = {
    'price-asc': 'b.price ASC', 'price-desc': 'b.price DESC',
    'impressions': 'b.impressions DESC', 'area': 'b.city ASC, b.area ASC',
  }[sort] || 'b.featured DESC, b.created_at DESC';
  const sql = `${boardSelect} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ${order}`;
  res.json({ boards: await db.all(sql, ...params) });
});

app.get('/api/boards/mine', auth, requireOwner, async (req, res) => {
  res.json({ boards: await db.all(`${boardSelect} WHERE b.owner_id = ? ORDER BY b.created_at DESC`, req.user.uid) });
});

app.get('/api/boards/:id', async (req, res) => {
  const board = await db.get(`${boardSelect} WHERE b.id = ?`, req.params.id);
  if (!board) return res.status(404).json({ error: 'Board not found' });
  res.json({ board });
});

const boardFields = ['company','contact_name','phone','whatsapp','email','city','area','type','size','impressions','price','period','available_from','description','image','lat','lng','featured'];
function readBoard(body) {
  const b = {};
  for (const f of boardFields) if (body[f] !== undefined) b[f] = body[f];
  return b;
}

async function insertBoard(ownerId, b, status) {
  const cols = ['owner_id', ...Object.keys(b), 'status'];
  const vals = [ownerId, ...Object.values(b), status];
  const info = await db.run(`INSERT INTO boards (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, ...vals);
  return await db.get(`${boardSelect} WHERE b.id = ?`, info.lastInsertRowid);
}

app.post('/api/boards', auth, requireOwner, async (req, res) => {
  const b = readBoard(req.body || {});
  const required = ['company','contact_name','phone','email','city','area','type','size','price'];
  for (const f of required) if (!b[f]) return res.status(400).json({ error: `Missing field: ${f}` });
  const board = await insertBoard(req.user.uid, b, 'pending_payment');
  res.status(201).json({ board });
});

app.patch('/api/boards/:id', auth, requireOwner, async (req, res) => {
  const existing = await db.get('SELECT * FROM boards WHERE id = ?', req.params.id);
  if (!existing) return res.status(404).json({ error: 'Board not found' });
  if (existing.owner_id !== req.user.uid) return res.status(403).json({ error: 'You can only edit your own boards' });
  const b = readBoard(req.body || {});
  const keys = Object.keys(b);
  if (!keys.length) return res.status(400).json({ error: 'Nothing to update' });
  const sets = keys.map((k) => `${k} = ?`).join(', ');
  await db.run(`UPDATE boards SET ${sets}, updated_at = datetime('now') WHERE id = ?`, ...Object.values(b), existing.id);
  const board = await db.get(`${boardSelect} WHERE b.id = ?`, existing.id);
  res.json({ board });
});

app.delete('/api/boards/:id', auth, requireOwner, async (req, res) => {
  const existing = await db.get('SELECT * FROM boards WHERE id = ?', req.params.id);
  if (!existing) return res.status(404).json({ error: 'Board not found' });
  if (existing.owner_id !== req.user.uid) return res.status(403).json({ error: 'You can only delete your own boards' });
  await db.run('DELETE FROM boards WHERE id = ?', existing.id);
  res.json({ ok: true });
});

// ---------- Inquiries ----------
app.post('/api/inquiries', auth, async (req, res) => {
  const { boardId, name, email, phone, message } = req.body || {};
  if (!boardId || !name || !email || !message) {
    return res.status(400).json({ error: 'boardId, name, email and message are required' });
  }
  const board = await db.get('SELECT id FROM boards WHERE id = ?', boardId);
  if (!board) return res.status(404).json({ error: 'Board not found' });
  const info = await db.run('INSERT INTO inquiries (board_id, advertiser_id, name, email, phone, message) VALUES (?,?,?,?,?,?)', boardId, req.user.uid, name, email, phone || null, message);
  res.status(201).json({ id: info.lastInsertRowid });
});

app.get('/api/inquiries/mine', auth, requireOwner, async (req, res) => {
  const rows = await db.all(`
    SELECT i.*, b.company AS board_company, b.area, b.city, b.size
    FROM inquiries i JOIN boards b ON b.id = i.board_id
    WHERE b.owner_id = ?
    ORDER BY CASE i.status WHEN 'new' THEN 0 ELSE 1 END, i.created_at DESC
  `, req.user.uid);
  res.json({ inquiries: rows });
});

app.get('/api/inquiries/sent', auth, async (req, res) => {
  const rows = await db.all(`
    SELECT i.*, b.company AS board_company, b.area, b.city, b.size
    FROM inquiries i JOIN boards b ON b.id = i.board_id
    WHERE i.advertiser_id = ?
    ORDER BY i.created_at DESC
  `, req.user.uid);
  res.json({ inquiries: rows });
});

app.patch('/api/inquiries/:id/status', auth, requireOwner, async (req, res) => {
  const { status } = req.body || {};
  if (!['new', 'read', 'archived'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
  const inq = await db.get(`
    SELECT i.id FROM inquiries i JOIN boards b ON b.id = i.board_id
    WHERE i.id = ? AND b.owner_id = ?
  `, req.params.id, req.user.uid);
  if (!inq) return res.status(404).json({ error: 'Inquiry not found' });
  await db.run('UPDATE inquiries SET status = ? WHERE id = ?', status, req.params.id);
  res.json({ ok: true });
});

// ---------- Payments (Paystack) ----------
async function settlePayment(reference, channel) {
  const pay = await db.get('SELECT * FROM payments WHERE reference = ?', reference);
  if (!pay || pay.status === 'paid') return;
  if (PAYSTACK_SECRET) {
    try {
      const v = await fetch(`${PAYSTACK_BASE}/transaction/verify/${reference}`, {
        headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` },
      });
      const vd = await v.json();
      if (vd.data?.status !== 'success') return;
    } catch { return; }
  }
  await db.run(`UPDATE payments SET status='paid', channel=COALESCE(?, channel), paid_at=datetime('now') WHERE id=?`, channel || null, pay.id);
  await db.run(`UPDATE boards SET status='active', updated_at=datetime('now') WHERE id=?`, pay.board_id);
}

// Pay-first listing flow: payment is collected BEFORE the board record exists.
// On successful settlement the board is created (status 'active') and a payments
// row is written for revenue/transaction reporting.
async function settleListingPayment(reference, channel) {
  const intent = await db.get('SELECT * FROM listing_intents WHERE reference = ?', reference);
  if (!intent || intent.status === 'paid') return;
  if (PAYSTACK_SECRET) {
    try {
      const v = await fetch(`${PAYSTACK_BASE}/transaction/verify/${reference}`, {
        headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` },
      });
      const vd = await v.json();
      if (vd.data?.status !== 'success') return;
    } catch { return; }
  }
  const payload = JSON.parse(intent.payload);
  const board = await insertBoard(intent.owner_id, payload, 'active');
  await db.run('INSERT INTO payments (reference, board_id, owner_id, email, amount, fee_amount, commission_amount, status, channel, paid_at) VALUES (?,?,?,?,?,?,?,?,?,datetime(\'now\'))', reference, board.id, intent.owner_id, intent.email, intent.amount, intent.fee_amount, intent.commission_amount, 'paid', channel || null);
  await db.run(`UPDATE listing_intents SET status='paid', board_id=?, channel=COALESCE(?, channel), paid_at=datetime('now') WHERE id=?`, board.id, channel || null, intent.id);
}

app.get('/api/config', async (req, res) => {
  res.json({
    listingFeeGhs: LISTING_FEE_GHS,
    listingFeeTotalGhs: listingFeeTotalGhs(),
    listingFeeCommissionPercent: LISTING_FEE_COMMISSION_PERCENT,
    paymentsEnabled: !!PAYSTACK_SECRET,
    commissionPercent: COMMISSION_PERCENT,
  });
});

// ---------- Bookings (rental commissions) ----------
const bookingSelect = `
  SELECT bk.*, b.company AS board_company, b.area, b.city, b.size, b.price AS board_price,
         u.name AS advertiser_name, u.email AS advertiser_email
  FROM bookings bk
  JOIN boards b ON b.id = bk.board_id
  JOIN users u ON u.id = bk.advertiser_id
`;

function datesOverlap(startA, endA, startB, endB) {
  return startA <= endB && endA >= startB;
}

app.get('/api/boards/:id/availability', async (req, res) => {
  const { start, end } = req.query;
  if (!start || !end) return res.status(400).json({ error: 'start and end dates required' });
  const conflicts = await db.all(`
    SELECT id FROM bookings
    WHERE board_id = ? AND status IN ('pending','approved','paid')
      AND start_date <= ? AND end_date >= ?
  `, req.params.id, end, start);
  res.json({ available: conflicts.length === 0, conflicts: conflicts.length });
});

app.post('/api/bookings', auth, async (req, res) => {
  const { boardId, startDate, endDate } = req.body || {};
  const board = await db.get(`SELECT * FROM boards WHERE id = ? AND status = 'active'`, boardId);
  if (!board) return res.status(404).json({ error: 'Board not found or not active' });
  const start = new Date(startDate), end = new Date(endDate);
  if (isNaN(start) || isNaN(end) || end <= start) return res.status(400).json({ error: 'Invalid date range' });
  const days = Math.ceil((end - start) / 86400000);
  const months = Math.max(0.5, Math.round((days / 30) * 10) / 10);
  const amount = Math.round(board.price * 100 * months); // pesewas

  const conflict = await db.get(`
    SELECT id FROM bookings
    WHERE board_id = ? AND status IN ('pending','approved','paid')
      AND start_date <= ? AND end_date >= ?
  `, board.id, endDate, startDate);
  if (conflict) return res.status(409).json({ error: 'Those dates are already booked' });

  const info = await db.run(`
    INSERT INTO bookings (board_id, advertiser_id, start_date, end_date, months, amount, commission_percent)
    VALUES (?,?,?,?,?,?,?)
  `, board.id, req.user.uid, startDate, endDate, months, amount, COMMISSION_PERCENT);
  const booking = await db.get(`${bookingSelect} WHERE bk.id = ?`, info.lastInsertRowid);
  res.status(201).json({ booking });
});

app.get('/api/bookings/mine', auth, async (req, res) => {
  res.json({ bookings: await db.all(`${bookingSelect} WHERE bk.advertiser_id = ? ORDER BY bk.created_at DESC`, req.user.uid) });
});

app.get('/api/bookings/owner', auth, requireOwner, async (req, res) => {
  res.json({ bookings: await db.all(`
    ${bookingSelect} WHERE b.owner_id = ? ORDER BY bk.created_at DESC
  `, req.user.uid) });
});

app.patch('/api/bookings/:id', auth, async (req, res) => {
  const { action } = req.body || {};
  const booking = await db.get(`
    SELECT bk.*, b.owner_id FROM bookings bk JOIN boards b ON b.id = bk.board_id WHERE bk.id = ?
  `, req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  if (booking.owner_id !== req.user.uid) return res.status(403).json({ error: 'Not your booking request' });
  if (booking.status !== 'pending') return res.status(400).json({ error: `Booking is already ${booking.status}` });
  const status = action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : null;
  if (!status) return res.status(400).json({ error: 'action must be approve or reject' });
  await db.run(`UPDATE bookings SET status = ?, updated_at = datetime('now') WHERE id = ?`, status, booking.id);
  res.json({ booking: await db.get(`${bookingSelect} WHERE bk.id = ?`, booking.id) });
});

async function settleBookingPayment(reference, channel) {
  const pay = await db.get('SELECT * FROM booking_payments WHERE reference = ?', reference);
  if (!pay || pay.status === 'paid') return;
  if (PAYSTACK_SECRET) {
    try {
      const v = await fetch(`${PAYSTACK_BASE}/transaction/verify/${reference}`, {
        headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` },
      });
      const vd = await v.json();
      if (vd.data?.status !== 'success') return;
    } catch { return; }
  }
  await db.run(`UPDATE booking_payments SET status='paid', channel=COALESCE(?, channel), paid_at=datetime('now') WHERE id=?`, channel || null, pay.id);
  await db.run(`UPDATE bookings SET status='paid', updated_at=datetime('now') WHERE id=?`, pay.booking_id);
}

app.post('/api/bookings/:id/pay', auth, async (req, res) => {
  const booking = await db.get(`
    SELECT bk.*, b.owner_id AS board_owner FROM bookings bk JOIN boards b ON b.id = bk.board_id WHERE bk.id = ?
  `, req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  if (booking.advertiser_id !== req.user.uid) return res.status(403).json({ error: 'Not your booking' });
  if (booking.status !== 'approved') return res.status(400).json({ error: 'Booking must be approved before payment' });

  const existing = await db.get(`SELECT * FROM booking_payments WHERE booking_id = ? AND status = 'pending'`, booking.id);
  if (existing) return res.json({ reference: existing.reference, mock: !PAYSTACK_SECRET });

  const owner = await db.get('SELECT * FROM users WHERE id = ?', booking.board_owner);
  const payer = await db.get('SELECT email FROM users WHERE id = ?', req.user.uid);

  if (!PAYSTACK_SECRET) {
    const reference = `MSB-${booking.id}-${Date.now().toString(36).toUpperCase()}`;
    await db.run('INSERT INTO booking_payments (reference, booking_id, payer_id, email, amount) VALUES (?,?,?,?,?)', reference, booking.id, req.user.uid, payer.email, booking.amount);
    return res.json({ reference, mock: true });
  }

  if (!owner.subaccount_code) {
    return res.status(400).json({ error: 'The board owner has not set up payout details yet' });
  }

  const init = await fetch(`${PAYSTACK_BASE}/transaction/initialize`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${PAYSTACK_SECRET}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: payer.email,
      amount: booking.amount,
      currency: 'GHS',
      subaccount: owner.subaccount_code,
      bearer: 'subaccount',
      percentage_charge: booking.commission_percent,
      callback_url: `${PUBLIC_URL}/?booking_payment=verify`,
      metadata: { booking_id: booking.id, board_id: booking.board_id },
    }),
  }).then((r) => r.json());

  if (!init.status) return res.status(502).json({ error: init.message || 'Paystack initialization failed' });
  await db.run('INSERT INTO booking_payments (reference, booking_id, payer_id, email, amount) VALUES (?,?,?,?,?)', init.data.reference, booking.id, req.user.uid, payer.email, booking.amount);
  res.json({ reference: init.data.reference, authorizationUrl: init.data.authorization_url, mock: false });
});

app.get('/api/bookings/payments/verify/:reference', auth, async (req, res) => {
  const pay = await db.get(`
    SELECT bp.*, bk.advertiser_id FROM booking_payments bp JOIN bookings bk ON bk.id = bp.booking_id
    WHERE bp.reference = ?
  `, req.params.reference);
  if (!pay) return res.status(404).json({ error: 'Payment not found' });
  if (pay.payer_id !== req.user.uid && pay.advertiser_id !== req.user.uid) {
    return res.status(403).json({ error: 'Not your payment' });
  }
  if (pay.status === 'paid') return res.json({ status: 'paid' });

  if (PAYSTACK_SECRET) {
    const v = await fetch(`${PAYSTACK_BASE}/transaction/verify/${req.params.reference}`, {
      headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` },
    }).then((r) => r.json()).catch(() => null);
    if (v?.data?.status === 'success') {
      await settleBookingPayment(req.params.reference, v.data.channel);
      return res.json({ status: 'paid' });
    }
    return res.json({ status: pay.status });
  }
  await settleBookingPayment(req.params.reference, 'mock');
  res.json({ status: 'paid' });
});

// ---------- Owner payout subaccount (Paystack split payments) ----------
app.post('/api/payments/subaccount', auth, requireOwner, async (req, res) => {
  const { bankCode, accountNumber } = req.body || {};
  if (!bankCode || !accountNumber) return res.status(400).json({ error: 'Bank code and account number required' });
  const me = await db.get('SELECT * FROM users WHERE id = ?', req.user.uid);

  if (!PAYSTACK_SECRET) {
    const code = `MSACCT-${me.id}-${Date.now().toString(36).toUpperCase()}`;
    await db.run('UPDATE users SET subaccount_code = ? WHERE id = ?', code, me.id);
    return res.json({ subaccountCode: code, mock: true });
  }

  const sa = await fetch(`${PAYSTACK_BASE}/subaccount`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${PAYSTACK_SECRET}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      business_name: me.company || me.name,
      settlement_bank: bankCode,
      account_number: accountNumber,
      percentage_charge: COMMISSION_PERCENT,
    }),
  }).then((r) => r.json());

  if (!sa.status) return res.status(502).json({ error: sa.message || 'Subaccount creation failed' });
  await db.run('UPDATE users SET subaccount_code = ? WHERE id = ?', sa.data.subaccount_code, me.id);
  res.json({ subaccountCode: sa.data.subaccount_code });
});

app.post('/api/payments/initialize', auth, requireOwner, async (req, res) => {
  const { boardId } = req.body || {};
  const board = await db.get('SELECT * FROM boards WHERE id = ?', boardId);
  if (!board) return res.status(404).json({ error: 'Board not found' });
  if (board.owner_id !== req.user.uid) return res.status(403).json({ error: 'Not your board' });
  if (board.status === 'active') return res.status(400).json({ error: 'Board is already active' });

  const existing = await db.get(`SELECT * FROM payments WHERE board_id = ? AND status = 'pending'`, board.id);
  if (existing) {
    return res.json({ reference: existing.reference, mock: !PAYSTACK_SECRET });
  }

  const amount = Math.round(listingFeeTotalGhs() * 100); // pesewas
  const feeAmount = Math.round(LISTING_FEE_GHS * 100);
  const commissionAmount = amount - feeAmount;
  const email = await db.get('SELECT email FROM users WHERE id = ?', req.user.uid).email;

  if (!PAYSTACK_SECRET) {
    // Mock mode — no Paystack keys configured
    const reference = `MS-${board.id}-${Date.now().toString(36).toUpperCase()}`;
    await db.run('INSERT INTO payments (reference, board_id, owner_id, email, amount, fee_amount, commission_amount) VALUES (?,?,?,?,?,?,?)', reference, board.id, req.user.uid, email, amount, feeAmount, commissionAmount);
    return res.json({ reference, mock: true });
  }

  const init = await fetch(`${PAYSTACK_BASE}/transaction/initialize`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${PAYSTACK_SECRET}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      amount,
      currency: 'GHS',
      callback_url: `${PUBLIC_URL}/?payment=verify`,
      metadata: { board_id: board.id, owner_id: req.user.uid, custom_fields: [{ display_name: 'Board', variable_name: 'board', value: `${board.area}, ${board.city}` }] },
    }),
  }).then((r) => r.json());

  if (!init.status) return res.status(502).json({ error: init.message || 'Paystack initialization failed' });

  await db.run('INSERT INTO payments (reference, board_id, owner_id, email, amount, fee_amount, commission_amount) VALUES (?,?,?,?,?,?,?)', init.data.reference, board.id, req.user.uid, email, amount, feeAmount, commissionAmount);
  res.json({ reference: init.data.reference, authorizationUrl: init.data.authorization_url, mock: false });
});

// Pay-first listing: charge the fee BEFORE creating the board record.
// The board payload is stored on the intent and only inserted after payment settles.
app.post('/api/payments/initialize-listing', auth, requireOwner, async (req, res) => {
  const b = readBoard(req.body || {});
  const required = ['company','contact_name','phone','email','city','area','type','size','price'];
  for (const f of required) if (!b[f]) return res.status(400).json({ error: `Missing field: ${f}` });

  const amount = Math.round(listingFeeTotalGhs() * 100);
  const feeAmount = Math.round(LISTING_FEE_GHS * 100);
  const email = await db.get('SELECT email FROM users WHERE id = ?', req.user.uid).email;
  const reference = `MSL-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

  const existing = await db.get(`SELECT * FROM listing_intents WHERE owner_id = ? AND status = 'pending' ORDER BY id DESC`, req.user.uid);
  if (existing) {
    return res.json({ reference: existing.reference, mock: !PAYSTACK_SECRET });
  }

  await db.run('INSERT INTO listing_intents (reference, owner_id, email, amount, fee_amount, commission_amount, payload) VALUES (?,?,?,?,?,?,?)', reference, req.user.uid, email, amount, feeAmount, amount - feeAmount, JSON.stringify(b));

  if (!PAYSTACK_SECRET) {
    return res.json({ reference, mock: true });
  }

  const init = await fetch(`${PAYSTACK_BASE}/transaction/initialize`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${PAYSTACK_SECRET}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      amount,
      currency: 'GHS',
      callback_url: `${PUBLIC_URL}/?payment=verify`,
      metadata: { listing: true, area: `${b.area}, ${b.city}` },
    }),
  }).then((r) => r.json());

  if (!init.status) {
    await db.run(`UPDATE listing_intents SET status='failed' WHERE reference = ?`, reference);
    return res.status(502).json({ error: init.message || 'Paystack initialization failed' });
  }
  // Paystack assigns its own reference — keep ours in metadata and update the row
  await db.run('UPDATE listing_intents SET reference = ? WHERE reference = ?', init.data.reference, reference);
  res.json({ reference: init.data.reference, authorizationUrl: init.data.authorization_url, mock: false });
});

app.get('/api/payments/verify/:reference', auth, async (req, res) => {
  const pay = await db.get(`
    SELECT p.*, b.owner_id AS board_owner FROM payments p JOIN boards b ON b.id = p.board_id
    WHERE p.reference = ?
  `, req.params.reference);
  if (!pay) {
    // Pay-first listing intents live outside the payments table until settled
    const intent = await db.get('SELECT * FROM listing_intents WHERE reference = ?', req.params.reference);
    if (!intent) return res.status(404).json({ error: 'Payment not found' });
    if (intent.owner_id !== req.user.uid) return res.status(403).json({ error: 'Not your payment' });
    if (intent.status === 'paid') return res.json({ status: 'paid', boardId: intent.board_id });
    if (PAYSTACK_SECRET) {
      const v = await fetch(`${PAYSTACK_BASE}/transaction/verify/${req.params.reference}`, {
        headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` },
      }).then((r) => r.json()).catch(() => null);
      if (v?.data?.status !== 'success') return res.json({ status: intent.status });
    }
    await settleListingPayment(req.params.reference, 'verify');
    const done = await db.get('SELECT board_id FROM listing_intents WHERE reference = ?', req.params.reference);
    return res.json({ status: 'paid', boardId: done.board_id });
  }
  if (pay.owner_id !== req.user.uid && pay.board_owner !== req.user.uid) {
    return res.status(403).json({ error: 'Not your payment' });
  }
  if (pay.status === 'paid') return res.json({ status: 'paid' });

  if (PAYSTACK_SECRET) {
    const v = await fetch(`${PAYSTACK_BASE}/transaction/verify/${req.params.reference}`, {
      headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` },
    }).then((r) => r.json()).catch(() => null);
    if (v?.data?.status === 'success') {
      await settlePayment(req.params.reference, v.data.channel);
      return res.json({ status: 'paid' });
    }
    return res.json({ status: pay.status });
  }

  // Mock mode — treat verify as instant success
  await settlePayment(req.params.reference, 'mock');
  res.json({ status: 'paid' });
});

app.get('/api/payments/mine', auth, requireOwner, async (req, res) => {
  res.json({ payments: await db.all(`
    SELECT p.*, b.company AS board_company, b.area, b.city FROM payments p
    JOIN boards b ON b.id = p.board_id WHERE p.owner_id = ? ORDER BY p.created_at DESC
  `, req.user.uid) });
});

// ---------- Admin ----------
app.get('/api/admin/stats', auth, requireAdmin, async (req, res) => {
  const one = async (sql) => (await db.get(sql)) || {};
  const [uT, uA, uO, uS, bT, bA, bP, bS, kT, kP, kD, kR, kC, lR, iT, iN] = await Promise.all([
    one('SELECT CAST(COUNT(*) AS INTEGER) c FROM users'),
    one(`SELECT CAST(COUNT(*) AS INTEGER) c FROM users WHERE role='advertiser'`),
    one(`SELECT CAST(COUNT(*) AS INTEGER) c FROM users WHERE role='owner'`),
    one('SELECT CAST(COUNT(*) AS INTEGER) c FROM users WHERE is_active=0'),
    one('SELECT CAST(COUNT(*) AS INTEGER) c FROM boards'),
    one(`SELECT CAST(COUNT(*) AS INTEGER) c FROM boards WHERE status='active'`),
    one(`SELECT CAST(COUNT(*) AS INTEGER) c FROM boards WHERE status='pending_payment'`),
    one(`SELECT CAST(COUNT(*) AS INTEGER) c FROM boards WHERE status='suspended'`),
    one('SELECT CAST(COUNT(*) AS INTEGER) c FROM bookings'),
    one(`SELECT CAST(COUNT(*) AS INTEGER) c FROM bookings WHERE status='pending'`),
    one(`SELECT CAST(COUNT(*) AS INTEGER) c FROM bookings WHERE status='paid'`),
    one(`SELECT CAST(COALESCE(SUM(amount),0) AS INTEGER) s FROM bookings WHERE status='paid'`),
    one(`SELECT CAST(COALESCE(SUM(bp.amount * bk.commission_percent / 100),0) AS INTEGER) s
         FROM booking_payments bp JOIN bookings bk ON bk.id = bp.booking_id WHERE bp.status = 'paid'`),
    one(`SELECT CAST(COALESCE(SUM(amount),0) AS INTEGER) s FROM payments WHERE status='paid'`),
    one('SELECT CAST(COUNT(*) AS INTEGER) c FROM inquiries'),
    one(`SELECT CAST(COUNT(*) AS INTEGER) c FROM inquiries WHERE status='new'`),
  ]);
  res.json({
    users: { total: uT.c, advertisers: uA.c, owners: uO.c, suspended: uS.c },
    boards: { total: bT.c, active: bA.c, pendingPayment: bP.c, suspended: bS.c },
    bookings: { total: kT.c, pending: kP.c, paid: kD.c, bookingRevenue: kR.s, commissionEarned: kC.s },
    listingRevenue: lR.s,
    inquiries: { total: iT.c, new: iN.c },
  });
});

app.get('/api/admin/users', auth, requireAdmin, async (req, res) => {
  res.json({ users: await db.all(`
    SELECT u.id, u.name, u.email, u.role, u.company, u.phone, u.is_active, u.is_admin,
           u.subaccount_code IS NOT NULL AS has_payout, u.created_at,
           (SELECT COUNT(*) FROM boards b WHERE b.owner_id = u.id) AS board_count
    FROM users u ORDER BY u.created_at DESC
  `) });
});

app.patch('/api/admin/users/:id', auth, requireAdmin, async (req, res) => {
  const { isActive } = req.body || {};
  if (typeof isActive !== 'boolean' && isActive !== 0 && isActive !== 1) {
    return res.status(400).json({ error: 'isActive boolean required' });
  }
  if (Number(req.params.id) === req.user.id) return res.status(400).json({ error: 'Cannot suspend yourself' });
  await db.run('UPDATE users SET is_active = ? WHERE id = ?', isActive ? 1 : 0, req.params.id);
  res.json({ ok: true });
});

app.get('/api/admin/boards', auth, requireAdmin, async (req, res) => {
  res.json({ boards: await db.all(`
    SELECT b.*, u.email AS owner_email, u.name AS owner_name, u.company AS owner_company
    FROM boards b JOIN users u ON u.id = b.owner_id ORDER BY b.created_at DESC
  `) });
});

app.patch('/api/admin/boards/:id', auth, requireAdmin, async (req, res) => {
  const { status } = req.body || {};
  if (!['active', 'suspended', 'pending_payment'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  await db.run(`UPDATE boards SET status = ?, updated_at = datetime('now') WHERE id = ?`, status, req.params.id);
  res.json({ ok: true });
});

app.delete('/api/admin/boards/:id', auth, requireAdmin, async (req, res) => {
  await db.run('DELETE FROM boards WHERE id = ?', req.params.id);
  res.json({ ok: true });
});

app.get('/api/admin/bookings', auth, requireAdmin, async (req, res) => {
  res.json({ bookings: await db.all(`
    SELECT bk.*, b.company AS board_company, b.area, b.city, b.size,
           u.name AS advertiser_name, u.email AS advertiser_email, o.company AS owner_company
    FROM bookings bk
    JOIN boards b ON b.id = bk.board_id
    JOIN users u ON u.id = bk.advertiser_id
    JOIN users o ON o.id = b.owner_id
    ORDER BY bk.created_at DESC
  `) });
});

app.patch('/api/admin/bookings/:id', auth, requireAdmin, async (req, res) => {
  const { action } = req.body || {};
  if (action !== 'cancel') return res.status(400).json({ error: 'Only cancel is supported' });
  await db.run(`UPDATE bookings SET status='cancelled', updated_at=datetime('now') WHERE id=? AND status != 'paid'`, req.params.id);
  res.json({ ok: true });
});

app.get('/api/admin/transactions', auth, requireAdmin, async (req, res) => {
  const listing = await db.all(`
    SELECT p.reference, p.amount, p.commission_amount, p.currency, p.status, p.channel, p.paid_at, p.created_at,
           'listing' AS kind, b.company AS description, u.email AS payer
    FROM payments p JOIN boards b ON b.id = p.board_id JOIN users u ON u.id = p.owner_id
  `);
  const booking = await db.all(`
    SELECT bp.reference, bp.amount, bp.currency, bp.status, bp.channel, bp.paid_at, bp.created_at,
           'booking' AS kind, CONCAT(b.company, ' · ', b.area, ', ', b.city) AS description, bp.email AS payer
    FROM booking_payments bp JOIN bookings bk ON bk.id = bp.booking_id JOIN boards b ON b.id = bk.board_id
  `);
  res.json({ transactions: [...listing, ...booking].sort((a, b) => b.created_at.localeCompare(a.created_at)) });
});

app.get('/api/admin/inquiries', auth, requireAdmin, async (req, res) => {
  res.json({ inquiries: await db.all(`
    SELECT i.*, b.company AS board_company, b.area, b.city, u.email AS advertiser_email
    FROM inquiries i JOIN boards b ON b.id = i.board_id LEFT JOIN users u ON u.id = i.advertiser_id
    ORDER BY i.created_at DESC
  `) });
});

// ---------- API docs ----------
app.get('/api/openapi.json', async (req, res) => res.json(openapi));
app.get('/api/docs', async (req, res) => {
  res.type('html').send(`<!doctype html><html><head><title>Media Space API Docs</title>
<link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css">
</head><body><div id="ui"></div>
<script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
<script>SwaggerUIBundle({url:'/api/openapi.json',dom_id:'#ui',deepLinking:true});</script>
</body></html>`);
});

// ---------- Static frontend (production) ----------
// Board photography lives in public/boards (also copied into dist on build).
// Serve it directly so images work even when dist/ hasn't been built.
app.use('/boards', express.static(path.join(__dirname, '..', 'public', 'boards')));

const dist = path.join(__dirname, '..', 'dist');
app.use(express.static(dist));
app.get(/^(?!\/api).*/, async (req, res) => {
  const indexHtml = path.join(dist, 'index.html');
  if (fs.existsSync(indexHtml)) return res.sendFile(indexHtml);
  res.status(404).json({ error: 'Not found' });
});

// Only start the HTTP listener when run directly (`node server/index.js`).
// When imported as a serverless function handler the app is exported as-is.
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  app.listen(PORT, () => console.log(`[api] Media Space API on http://localhost:${PORT}`));
}

export default app;
