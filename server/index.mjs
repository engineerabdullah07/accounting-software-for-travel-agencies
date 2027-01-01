import { randomBytes } from 'node:crypto';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, initSchema } from './db.mjs';
import { seedIfEmpty } from './seed.mjs';
import { hashPassword, verifyPassword, signToken, verifyToken, ROLE_PRESETS } from './auth.mjs';

initSchema();
seedIfEmpty();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const DEFAULT_CORS_ORIGINS = [
  'https://travel.abdullahailab.com',
  'https://travelledger-app-production.up.railway.app',
];
const configuredOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
const allowedOrigins = new Set([...DEFAULT_CORS_ORIGINS, ...configuredOrigins]);
const isProd = process.env.NODE_ENV === 'production';

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.has(origin)) return callback(null, true);
      if (!isProd && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
  }),
);

// Defense-in-depth HTTP security headers
app.use((_req, res, next) => {
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
  );
  next();
});

// Bounded in-memory rate limiter for auth and public portal endpoints
const rateLimitStore = new Map();
const RATE_LIMIT_MAX_KEYS = 10000;
const RATE_LIMIT_WINDOW_MS = 60_000;
function checkRateLimit(req, res, bucket, maxReq) {
  if (process.env.TRAVELLEDGER_DISABLE_RATE_LIMIT === '1') return true;
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const key = `${ip}:${bucket}`;
  const now = Date.now();
  if (!rateLimitStore.has(key) && rateLimitStore.size >= RATE_LIMIT_MAX_KEYS) {
    for (const [k, v] of rateLimitStore.entries()) {
      if (now > v.resetAt) rateLimitStore.delete(k);
    }
    while (rateLimitStore.size >= RATE_LIMIT_MAX_KEYS) {
      const oldest = rateLimitStore.keys().next().value;
      if (!oldest) break;
      rateLimitStore.delete(oldest);
    }
  }
  let entry = rateLimitStore.get(key);
  if (!entry || now > entry.resetAt) {
    entry = { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS };
    rateLimitStore.set(key, entry);
  } else {
    entry.count += 1;
  }
  const remaining = Math.max(0, maxReq - entry.count);
  const resetSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
  res.setHeader('X-RateLimit-Limit', String(maxReq));
  res.setHeader('X-RateLimit-Remaining', String(remaining));
  res.setHeader('X-RateLimit-Reset', String(resetSec));
  if (entry.count > maxReq) {
    res.setHeader('Retry-After', String(resetSec));
    res.status(429).json({ error: `Too many requests. Try again in ${resetSec}s.` });
    return false;
  }
  return true;
}

app.use((req, res, next) => {
  if (req.method === 'POST' && (req.path === '/api/auth/login' || req.path === '/api/auth/change-password' || req.path === '/api/auth/verify-pin')) {
    if (!checkRateLimit(req, res, 'auth', 10)) return;
  } else if (req.method === 'GET' && req.path === '/api/portal/track') {
    if (!checkRateLimit(req, res, 'track', 25)) return;
  } else if (req.method === 'POST' && (req.path === '/api/portal/book' || req.path === '/api/portal/bookings')) {
    if (!checkRateLimit(req, res, 'book', 15)) return;
  }
  next();
});

app.use(express.json({ limit: '10mb' }));

const uid = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const todayStr = () => new Date().toISOString().split('T')[0];
const generateRef = (prefix) => `${prefix}-${new Date().getFullYear()}-${randomBytes(8).toString('hex').toUpperCase()}`;

function logActivity(req, action, entityType = '', entityId = '', details = '', branchId = 'ALL') {
  const user = req.user || {};
  db.prepare(`
    INSERT INTO activity_logs (id, branch_id, user_id, username, action, entity_type, entity_id, details, ip_address, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    uid('log'),
    branchId || user.branchId || 'ALL',
    user.id || 'system',
    user.username || 'system',
    action,
    entityType,
    entityId,
    details,
    req.ip || '127.0.0.1',
    new Date().toISOString()
  );
}

function addNotification(type, title, message, linkTab = 'dashboard', refId = '', branchId = 'ALL') {
  db.prepare(`
    INSERT INTO notifications (id, branch_id, type, title, message, link_tab, ref_id, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
  `).run(uid('ntf'), branchId, type, title, message, linkTab, refId, new Date().toISOString());
}

function sanitizeUser(row) {
  if (!row) return null;
  let permissions = ROLE_PRESETS.VIEW_ONLY;
  try {
    permissions = JSON.parse(row.permissions_json);
  } catch {}
  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    role: row.role,
    branchId: row.branch_id,
    permissions,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
  };
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const userRow = db.prepare('SELECT * FROM users WHERE id = ? AND is_active = 1').get(decoded.sub);
  if (!userRow) {
    return res.status(401).json({ error: 'User account inactive or missing' });
  }
  req.user = sanitizeUser(userRow);
  next();
}

function requirePerm(permKey) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
    if (req.user.role === 'ADMIN' || req.user.permissions?.[permKey]) {
      return next();
    }
    return res.status(403).json({ error: `Permission denied: requires '${permKey}'` });
  };
}

function postVoucherBalances(vch) {
  if (vch.type === 'RV' || vch.type === 'CRV' || vch.type === 'BRV') {
    if (vch.partyId) {
      db.prepare('UPDATE parties SET current_balance = MAX(0, current_balance - ?) WHERE id = ?').run(vch.amount, vch.partyId);
    }
  } else if (vch.type === 'PV' || vch.type === 'CPV' || vch.type === 'BPV') {
    if (vch.partyId) {
      db.prepare('UPDATE parties SET current_balance = MAX(0, current_balance - ?) WHERE id = ?').run(vch.amount, vch.partyId);
    }
  }

  const debitAcc = db.prepare('SELECT * FROM accounts WHERE id = ?').get(vch.debitAccountId);
  if (debitAcc) {
    const delta = debitAcc.category === 'ASSET' || debitAcc.category === 'EXPENSE' ? vch.amount : -vch.amount;
    db.prepare('UPDATE accounts SET balance = balance + ? WHERE id = ?').run(delta, debitAcc.id);
  }

  const creditAcc = db.prepare('SELECT * FROM accounts WHERE id = ?').get(vch.creditAccountId);
  if (creditAcc) {
    const delta =
      creditAcc.category === 'LIABILITY' || creditAcc.category === 'INCOME' || creditAcc.category === 'EQUITY'
        ? vch.amount
        : -vch.amount;
    db.prepare('UPDATE accounts SET balance = balance + ? WHERE id = ?').run(delta, creditAcc.id);
  }
}

function mapParty(r) {
  return {
    id: r.id,
    type: r.type,
    segment: r.segment,
    name: r.name,
    companyName: r.company_name,
    phone: r.phone,
    email: r.email,
    address: r.address,
    cnic: r.cnic,
    ntn: r.ntn,
    creditLimit: r.credit_limit,
    creditDays: r.credit_days,
    openingBalance: r.opening_balance,
    openingBalanceType: r.opening_balance_type,
    currentBalance: r.current_balance,
    branchId: r.branch_id,
    createdAt: r.created_at,
  };
}

function mapBooking(r) {
  return {
    id: r.id,
    bookingNumber: r.booking_number,
    branchId: r.branch_id,
    customerId: r.customer_id,
    customerName: r.customer_name,
    customerPhone: r.customer_phone,
    category: r.category,
    packageId: r.package_id,
    packageTitle: r.package_title,
    status: r.status,
    source: r.source,
    destination: r.destination,
    travelDate: r.travel_date,
    returnDate: r.return_date,
    airline: r.airline,
    flightNo: r.flight_no,
    pnr: r.pnr,
    hotelMakkah: r.hotel_makkah,
    hotelMadinah: r.hotel_madinah,
    totalAmount: r.total_amount,
    totalCost: r.total_cost,
    paidAmount: r.paid_amount,
    balanceDue: r.balance_due,
    notes: r.notes,
    createdBy: r.created_by,
    createdAt: r.created_at,
  };
}

function mapPilgrim(r) {
  return {
    id: r.id,
    bookingId: r.booking_id,
    branchId: r.branch_id,
    fullName: r.full_name,
    gender: r.gender,
    ageGroup: r.age_group,
    passportNo: r.passport_no,
    passportExpiry: r.passport_expiry,
    dob: r.dob,
    cnic: r.cnic,
    mahram: r.mahram,
    relation: r.relation,
    visaStatus: r.visa_status,
    notes: r.notes,
    createdAt: r.created_at,
  };
}

function mapTicket(r) {
  return {
    id: r.id,
    ticketRef: r.ticket_ref,
    branchId: r.branch_id,
    bookingId: r.booking_id,
    customerId: r.customer_id,
    customerName: r.customer_name,
    supplierId: r.supplier_id,
    supplierName: r.supplier_name,
    pnr: r.pnr,
    airline: r.airline,
    airlinePnr: r.airline_pnr,
    gds: r.gds,
    status: r.status,
    issueDate: r.issue_date,
    timeLimit: r.time_limit,
    tripType: r.trip_type,
    cabin: r.cabin,
    baggage: r.baggage,
    farePackage: r.fare_package,
    refundPolicy: r.refund_policy,
    refundCharges: r.refund_charges,
    dateChangeFee: r.date_change_fee,
    totalCost: r.total_cost,
    totalSale: r.total_sale,
    profit: r.profit,
    paidAmount: r.paid_amount,
    balanceDue: r.balance_due,
    segments: JSON.parse(r.segments_json || '[]'),
    passengers: JSON.parse(r.passengers_json || '[]'),
    notes: r.notes,
    createdBy: r.created_by,
    createdAt: r.created_at,
  };
}

function mapVoucher(r) {
  return {
    id: r.id,
    voucherNumber: r.voucher_number,
    branchId: r.branch_id,
    bookingId: r.booking_id,
    type: r.type,
    date: r.date,
    partyId: r.party_id,
    partyName: r.party_name,
    debitAccountId: r.debit_account_id,
    debitAccountName: r.debit_account_name,
    creditAccountId: r.credit_account_id,
    creditAccountName: r.credit_account_name,
    amount: r.amount,
    paymentMethod: r.payment_method,
    chequeOrRefNo: r.cheque_or_ref_no,
    narration: r.narration,
    approvalStatus: r.approval_status,
    approvedBy: r.approved_by,
    approvedAt: r.approved_at,
    createdBy: r.created_by,
    createdAt: r.created_at,
  };
}

// ==================== PUBLIC ROUTES ====================
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'TravelLedger ERP API', time: new Date().toISOString() });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }
  const userRow = db.prepare('SELECT * FROM users WHERE lower(username) = lower(?)').get(String(username).trim());
  if (!userRow || !userRow.is_active || !verifyPassword(String(password), userRow.password_hash)) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }
  const user = sanitizeUser(userRow);
  const token = signToken({ sub: user.id, username: user.username, role: user.role });
  req.user = user;
  logActivity(req, 'LOGIN', 'USER', user.id, `Signed in as ${user.username} (${user.role})`, user.branchId || 'ALL');
  res.json({ token, user });
});

app.get('/api/portal/packages', (_req, res) => {
  const settings = db.prepare('SELECT agency_name, tagline, phone, email, address FROM agency_settings WHERE id = 1').get();
  const pkgs = db.prepare('SELECT * FROM packages WHERE is_active = 1 AND show_online = 1 ORDER BY created_at DESC').all();
  res.json({
    agency: {
      agencyName: settings.agency_name,
      tagline: settings.tagline,
      phone: settings.phone,
      email: settings.email,
      address: settings.address,
    },
    packages: pkgs.map(p => ({
      id: p.id,
      title: p.title,
      category: p.category,
      durationDays: p.duration_days,
      priceAdult: p.price_adult,
      priceChild: p.price_child,
      priceInfant: p.price_infant,
      airline: p.airline,
      hotelMakkah: p.hotel_makkah,
      hotelMadinah: p.hotel_madinah,
      description: p.description,
    })),
  });
});

function handlePortalBook(req, res) {
  const { customerName, phone, email, packageId, travelDate, adults = 1, children = 0, infants = 0, notes = '', travellers = [] } = req.body || {};
  const invalid = message => res.status(400).json({ error: message });
  if (typeof customerName !== 'string' || !customerName.trim() || typeof phone !== 'string' || !phone.replace(/\D/g, '')) {
    return invalid('Name and mobile number are required');
  }
  const counts = { ADULT: adults, CHILD: children, INFANT: infants };
  const size = Number(adults) + Number(children) + Number(infants);
  if (!Object.values(counts).every(n => Number.isSafeInteger(n) && n >= 0) || adults < 1 || size > 500) {
    return invalid('Enter whole passenger counts including at least one adult. Contact the agency for groups larger than 500.');
  }
  if (!Array.isArray(travellers) || (travellers.length && travellers.length !== size)) {
    return invalid('Traveller details must match the party size');
  }
  const paxList = travellers.length ? travellers : Object.entries(counts).flatMap(([ageGroup, n]) =>
    Array.from({length: n}, (_, i) => ({ ageGroup, fullName: ageGroup === 'ADULT' && i === 0 ? customerName.trim() : 'Name pending' }))
  );
  for (const person of paxList) {
    if (!person || !Object.hasOwn(counts, person.ageGroup) || --counts[person.ageGroup] < 0 ||
        (person.gender && !['MALE', 'FEMALE', 'PENDING'].includes(person.gender)) ||
        (person.fullName != null && typeof person.fullName !== 'string')) {
      return invalid('Check traveller names, ages and counts');
    }
  }
  const pkg = typeof packageId === 'string' && db.prepare('SELECT * FROM packages WHERE id = ? AND is_active = 1 AND show_online = 1').get(packageId);
  if (!pkg) return invalid('Select an available online package');

  const rawIdemKey = req.get('Idempotency-Key');
  const idempotencyKey = typeof rawIdemKey === 'string' && rawIdemKey.trim() ? rawIdemKey.trim().slice(0, 128) : null;

  const destination = ['UMRAH', 'HAJJ'].includes(pkg.category) ? 'Makkah & Madinah' : pkg.title;
  const now = new Date().toISOString();
  let bookingNumber = generateRef('BKG');

  const totalAmount = adults * pkg.price_adult + children * pkg.price_child + infants * pkg.price_infant;
  db.exec('BEGIN IMMEDIATE');
  try {
    if (idempotencyKey) {
      const existing = db.prepare('SELECT booking_number, status, total_amount FROM bookings WHERE idempotency_key = ?').get(idempotencyKey);
      if (existing) {
        db.exec('ROLLBACK');
        return res.json({ bookingNumber: existing.booking_number, status: existing.status, totalAmount: existing.total_amount, idempotentReplay: true });
      }
    }

    let party = db.prepare('SELECT * FROM parties WHERE type = ? AND phone = ?').get('CUSTOMER', phone.trim());
    if (!party) {
      const partyId = uid('pty');
      db.prepare(`
        INSERT INTO parties (id, type, segment, name, company_name, phone, email, address, credit_limit, credit_days, opening_balance, opening_balance_type, current_balance, branch_id, created_at)
        VALUES (?, 'CUSTOMER', 'B2C', ?, 'Online Portal Client', ?, ?, '', 0, 7, 0, 'DR', 0, 'br-ho', ?)
      `).run(partyId, customerName.trim(), phone.trim(), email || '', now);
      party = db.prepare('SELECT * FROM parties WHERE id = ?').get(partyId);
    }

    const bookingId = uid('bkg');
    db.prepare(`
      INSERT INTO bookings (id, booking_number, branch_id, customer_id, customer_name, customer_phone, category, package_id, package_title, status, source, destination, travel_date, airline, hotel_makkah, hotel_madinah, total_amount, total_cost, paid_amount, balance_due, notes, idempotency_key, created_by, created_at)
      VALUES (?, ?, 'br-ho', ?, ?, ?, ?, ?, ?, 'PENDING', 'ONLINE', ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, 'online-portal', ?)
    `).run(
      bookingId,
      bookingNumber,
      party.id,
      customerName.trim(),
      phone.trim(),
      pkg.category, pkg.id, pkg.title,
      destination,
      travelDate || todayStr(),
      pkg.airline, pkg.hotel_makkah, pkg.hotel_madinah,
      totalAmount,
      totalAmount,
      notes || `Online booking: ${adults} Adult, ${children} Child, ${infants} Infant`,
      idempotencyKey,
      now
    );

    paxList.forEach(t => {
      db.prepare(`
        INSERT INTO pilgrims (id, booking_id, branch_id, full_name, gender, age_group, passport_no, visa_status, created_at)
        VALUES (?, ?, 'br-ho', ?, ?, ?, ?, 'NOT_APPLIED', ?)
      `).run(uid('pil'), bookingId, (t.fullName?.trim() || 'Name pending').toUpperCase(), t.gender || 'PENDING', t.ageGroup || 'ADULT', t.passportNo || '', now);
    });

    addNotification('ONLINE_BOOKING', 'New Online Booking Request', `${customerName} submitted ${bookingNumber} (${pkg ? pkg.title : 'Inquiry'}).`, 'bookings', bookingId, 'br-ho');
    logActivity(req, 'PORTAL_BOOKING', 'BOOKING', bookingId, `Online booking ${bookingNumber} submitted by ${customerName}`, 'br-ho');
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    if (idempotencyKey && String(error.message || '').includes('UNIQUE constraint failed')) {
      const existing = db.prepare('SELECT booking_number, status, total_amount FROM bookings WHERE idempotency_key = ?').get(idempotencyKey);
      if (existing) {
        return res.json({ bookingNumber: existing.booking_number, status: existing.status, totalAmount: existing.total_amount, idempotentReplay: true });
      }
    }
    console.error('Failed to save booking', error.message);
    return res.status(500).json({ error: 'Unable to save booking' });
  }

  res.json({ bookingNumber, status: 'PENDING', totalAmount });
}

app.post('/api/portal/book', handlePortalBook);
app.post('/api/portal/bookings', handlePortalBook);

app.get('/api/portal/track', (req, res) => {
  const { bookingNumber, phone } = req.query;
  if (!bookingNumber || !phone) {
    return res.status(400).json({ error: 'Booking number and mobile number are required' });
  }
  const normPhone = String(phone).replace(/\D/g, '');
  const bkg = db.prepare('SELECT * FROM bookings WHERE upper(booking_number) = upper(?)').get(String(bookingNumber).trim());
  if (!bkg || !normPhone || String(bkg.customer_phone || '').replace(/\D/g, '') !== normPhone) {
    return res.status(404).json({ error: 'No matching booking found for those details' });
  }
  const pilgrims = db.prepare('SELECT full_name, age_group, visa_status FROM pilgrims WHERE booking_id = ?').all(bkg.id);
  res.json({
    booking: {
      bookingNumber: bkg.booking_number, packageTitle: bkg.package_title,
      travelDate: bkg.travel_date, totalAmount: bkg.total_amount,
      balanceDue: bkg.balance_due, status: bkg.status,
    },
    pilgrims: pilgrims.map((p, index) => ({
      id: index + 1,
      fullName: p.full_name,
      ageGroup: p.age_group,
      visaStatus: p.visa_status,
    })),
  });
});

// ==================== AUTHENTICATED ROUTES ====================
app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

app.post('/api/auth/change-password', requireAuth, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword || String(newPassword).length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters' });
  }
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!verifyPassword(String(currentPassword), row.password_hash)) {
    return res.status(400).json({ error: 'Current password is incorrect' });
  }
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(String(newPassword)), req.user.id);
  logActivity(req, 'CHANGE_PASSWORD', 'USER', req.user.id, 'User updated password');
  res.json({ ok: true });
});

app.post('/api/auth/verify-pin', requireAuth, (req, res) => {
  const pin = String(req.body?.pin || '');
  const row = db.prepare('SELECT pin_code, pin_hash FROM agency_settings WHERE id = 1').get();
  let ok = false;
  if (/^\d{4}$/.test(pin) && row) {
    if (row.pin_hash) {
      ok = verifyPassword(pin, row.pin_hash);
    } else if (row.pin_code) {
      ok = pin === String(row.pin_code);
      if (ok) {
        db.prepare("UPDATE agency_settings SET pin_hash = ?, pin_code = '' WHERE id = 1").run(hashPassword(pin));
      }
    }
  }
  if (!ok) return res.status(403).json({ error: 'Incorrect PIN' });
  res.json({ ok: true });
});

app.get('/api/bootstrap', requireAuth, (req, res) => {
  const requestedBranch = req.query.branchId && req.query.branchId !== 'ALL' ? String(req.query.branchId) : null;
  const effectiveBranch = req.user.branchId || requestedBranch;

  const settingsRow = db.prepare('SELECT * FROM agency_settings WHERE id = 1').get();
  const branches = db.prepare('SELECT * FROM branches ORDER BY created_at ASC').all().map(b => ({
    id: b.id,
    code: b.code,
    name: b.name,
    city: b.city,
    phone: b.phone,
    address: b.address,
    isActive: Boolean(b.is_active),
    createdAt: b.created_at,
  }));

  const branchClause = effectiveBranch ? 'WHERE branch_id = ?' : '';
  const branchParams = effectiveBranch ? [effectiveBranch] : [];

  const accounts = db.prepare('SELECT * FROM accounts ORDER BY code ASC').all().map(a => ({
    id: a.id,
    code: a.code,
    name: a.name,
    category: a.category,
    subCategory: a.sub_category,
    branchId: a.branch_id,
    balance: a.balance,
    isSystem: Boolean(a.is_system),
  }));

  const parties = db.prepare(`SELECT * FROM parties ${branchClause} ORDER BY name ASC`).all(...branchParams).map(mapParty);
  const packages = db.prepare('SELECT * FROM packages ORDER BY created_at DESC').all().map(p => ({
    id: p.id,
    title: p.title,
    category: p.category,
    durationDays: p.duration_days,
    priceAdult: p.price_adult,
    priceChild: p.price_child,
    priceInfant: p.price_infant,
    airline: p.airline,
    hotelMakkah: p.hotel_makkah,
    hotelMadinah: p.hotel_madinah,
    description: p.description,
    showOnline: Boolean(p.show_online),
    isActive: Boolean(p.is_active),
    createdAt: p.created_at,
  }));

  const bookings = db.prepare(`SELECT * FROM bookings ${branchClause} ORDER BY created_at DESC`).all(...branchParams).map(mapBooking);
  const pilgrims = db.prepare(`SELECT * FROM pilgrims ${branchClause} ORDER BY created_at DESC`).all(...branchParams).map(mapPilgrim);
  const airTickets = db.prepare(`SELECT * FROM air_tickets ${branchClause} ORDER BY created_at DESC`).all(...branchParams).map(mapTicket);
  const salesInvoices = db.prepare(`SELECT * FROM sales_invoices ${branchClause} ORDER BY date DESC, created_at DESC`).all(...branchParams).map(r => ({
    id: r.id,
    invoiceNumber: r.invoice_number,
    branchId: r.branch_id,
    bookingId: r.booking_id,
    date: r.date,
    dueDate: r.due_date,
    customerId: r.customer_id,
    customerName: r.customer_name,
    paymentType: r.payment_type,
    depositAccountId: r.deposit_account_id,
    items: JSON.parse(r.items_json || '[]'),
    totalCost: r.total_cost,
    totalSale: r.total_sale,
    totalProfit: r.total_profit,
    paidAmount: r.paid_amount,
    balanceDue: r.balance_due,
    status: r.status,
    notes: r.notes,
    createdBy: r.created_by,
  }));
  const supplierBills = db.prepare(`SELECT * FROM supplier_bills ${branchClause} ORDER BY date DESC, created_at DESC`).all(...branchParams).map(r => ({
    id: r.id,
    billNumber: r.bill_number,
    branchId: r.branch_id,
    date: r.date,
    dueDate: r.due_date,
    supplierId: r.supplier_id,
    supplierName: r.supplier_name,
    description: r.description,
    amount: r.amount,
    paidAmount: r.paid_amount,
    balanceDue: r.balance_due,
    status: r.status,
    billMode: r.bill_mode || 'EXPENSE',
    expenseAccountId: r.expense_account_id || '',
    paymentAccountId: r.payment_account_id || '',
  }));
  const vouchers = db.prepare(`SELECT * FROM vouchers ${branchClause} ORDER BY date DESC, created_at DESC`).all(...branchParams).map(mapVoucher);
  const leads = db.prepare(`SELECT * FROM leads ${branchClause} ORDER BY created_at DESC`).all(...branchParams).map(r => ({
    id: r.id,
    branchId: r.branch_id,
    name: r.name,
    phone: r.phone,
    email: r.email,
    source: r.source,
    category: r.category,
    stage: r.stage,
    temperature: r.temperature,
    estimatedValue: r.estimated_value,
    nextFollowUp: r.next_follow_up,
    assignedTo: r.assigned_to,
    notes: r.notes,
    activities: JSON.parse(r.activities_json || '[]'),
    convertedBookingId: r.converted_booking_id,
    convertedPartyId: r.converted_party_id,
    createdAt: r.created_at,
  }));
  const employees = db.prepare(`SELECT * FROM employees ${branchClause} ORDER BY full_name ASC`).all(...branchParams).map(r => ({
    id: r.id,
    branchId: r.branch_id,
    fullName: r.full_name,
    designation: r.designation,
    phone: r.phone,
    email: r.email,
    baseSalary: r.base_salary,
    joinDate: r.join_date,
    isActive: Boolean(r.is_active),
    createdAt: r.created_at,
  }));
  const attendance = db.prepare(`SELECT * FROM attendance ${branchClause} ORDER BY date DESC`).all(...branchParams).map(r => ({
    id: r.id,
    employeeId: r.employee_id,
    branchId: r.branch_id,
    date: r.date,
    status: r.status,
    checkIn: r.check_in,
    checkOut: r.check_out,
    notes: r.notes,
  }));
  const notifications = db.prepare('SELECT * FROM notifications ORDER BY created_at DESC LIMIT 40').all().map(n => ({
    id: n.id,
    branchId: n.branch_id,
    type: n.type,
    title: n.title,
    message: n.message,
    linkTab: n.link_tab,
    refId: n.ref_id,
    isRead: Boolean(n.is_read),
    createdAt: n.created_at,
  }));
  const activityLogs = db.prepare('SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT 800').all().map(l => ({
    id: l.id,
    branchId: l.branch_id,
    userId: l.user_id,
    username: l.username,
    action: l.action,
    entityType: l.entity_type,
    entityId: l.entity_id,
    details: l.details,
    ipAddress: l.ip_address,
    createdAt: l.created_at,
  }));
  const users = db.prepare('SELECT * FROM users ORDER BY created_at ASC').all().map(sanitizeUser);

  res.json({
    agencyProfile: {
      agencyName: settingsRow.agency_name,
      tagline: settingsRow.tagline,
      licenseNo: settingsRow.license_no,
      ntn: settingsRow.ntn,
      phone: settingsRow.phone,
      email: settingsRow.email,
      address: settingsRow.address,
      bankDetails: settingsRow.bank_details,
      invoiceTerms: settingsRow.invoice_terms,
      pinCode: '',
      isLockEnabled: Boolean(settingsRow.is_lock_enabled),
      whatsappMode: settingsRow.whatsapp_mode,
      whatsappApiUrl: settingsRow.whatsapp_api_url,
      whatsappApiToken: '',
      reminderTemplate: settingsRow.reminder_template,
      officeStartTime: settingsRow.office_start_time,
      officeEndTime: settingsRow.office_end_time,
      weeklyOff: settingsRow.weekly_off,
      customize: JSON.parse(settingsRow.customize_json || '{}'),
    },
    branches,
    accounts,
    parties,
    packages,
    bookings,
    pilgrims,
    airTickets,
    salesInvoices,
    supplierBills,
    vouchers,
    leads,
    employees,
    attendance,
    notifications,
    activityLogs,
    users,
  });
});

app.get('/api/search', requireAuth, (req, res) => {
  const q = `%${String(req.query.q || '').trim()}%`;
  if (q === '%%') return res.json({ results: [] });

  const bookings = db.prepare('SELECT id, booking_number AS title, customer_name AS sub FROM bookings WHERE booking_number LIKE ? OR customer_name LIKE ? OR pnr LIKE ? LIMIT 5').all(q, q, q)
    .map(r => ({ ...r, category: 'Booking', tab: 'bookings' }));
  const tickets = db.prepare('SELECT id, pnr AS title, customer_name AS sub FROM air_tickets WHERE pnr LIKE ? OR ticket_ref LIKE ? OR customer_name LIKE ? LIMIT 5').all(q, q, q)
    .map(r => ({ ...r, category: 'Air Ticket', tab: 'tickets' }));
  const pilgrims = db.prepare('SELECT id, full_name AS title, passport_no AS sub FROM pilgrims WHERE full_name LIKE ? OR passport_no LIKE ? OR cnic LIKE ? LIMIT 5').all(q, q, q)
    .map(r => ({ ...r, category: 'Pilgrim', tab: 'pilgrims' }));
  const parties = db.prepare('SELECT id, name AS title, phone AS sub, type FROM parties WHERE name LIKE ? OR phone LIKE ? LIMIT 5').all(q, q)
    .map(r => ({ id: r.id, title: r.title, sub: r.sub, category: r.type === 'SUPPLIER' ? 'Supplier' : 'Client', tab: r.type === 'SUPPLIER' ? 'supplierLedgers' : 'clientLedgers' }));
  const vouchers = db.prepare('SELECT id, voucher_number AS title, narration AS sub FROM vouchers WHERE voucher_number LIKE ? OR party_name LIKE ? OR narration LIKE ? LIMIT 5').all(q, q, q)
    .map(r => ({ ...r, category: 'Voucher', tab: 'vouchers' }));
  const leads = db.prepare('SELECT id, name AS title, phone AS sub FROM leads WHERE name LIKE ? OR phone LIKE ? LIMIT 5').all(q, q)
    .map(r => ({ ...r, category: 'Lead', tab: 'leads' }));

  res.json({ results: [...bookings, ...tickets, ...pilgrims, ...parties, ...vouchers, ...leads] });
});

// ==================== NOTIFICATIONS ====================
app.post('/api/notifications/read-all', requireAuth, (_req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1').run();
  res.json({ ok: true });
});

app.post('/api/notifications/:id/read', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ==================== BRANCHES & USERS ====================
app.post('/api/branches', requireAuth, requirePerm('settings'), (req, res) => {
  const { code, name, city, phone, address } = req.body || {};
  if (!code || !name) return res.status(400).json({ error: 'Branch code and name required' });
  const id = uid('br');
  const now = new Date().toISOString();
  db.prepare('INSERT INTO branches (id, code, name, city, phone, address, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)').run(
    id, String(code).toUpperCase(), name, city || '', phone || '', address || '', now
  );
  // Auto-create branch cash account
  const cashCode = `10${Math.floor(21 + Math.random() * 75)}`;
  db.prepare(`INSERT INTO accounts (id, code, name, category, sub_category, branch_id, balance, is_system) VALUES (?, ?, ?, 'ASSET', 'Cash & Cash Equivalents', ?, 0, 1)`).run(
    uid('acc'), cashCode, `Cash in Hand (${name})`, id
  );
  logActivity(req, 'CREATE_BRANCH', 'BRANCH', id, `Created branch ${code} - ${name}`, id);
  res.json({ id, code: String(code).toUpperCase(), name, city, phone, address, isActive: true, createdAt: now });
});

app.get('/api/users', requireAuth, requirePerm('settings'), (_req, res) => {
  const rows = db.prepare('SELECT * FROM users ORDER BY created_at ASC').all();
  res.json({ users: rows.map(sanitizeUser) });
});

app.post('/api/users', requireAuth, requirePerm('settings'), (req, res) => {
  const { username, fullName, role, branchId, password } = req.body || {};
  if (!username || !fullName || !password) return res.status(400).json({ error: 'Username, full name, and password required' });
  const id = uid('usr');
  const now = new Date().toISOString();
  const perms = ROLE_PRESETS[role] || ROLE_PRESETS.OFFICE_STAFF;
  db.prepare('INSERT INTO users (id, username, full_name, role, branch_id, password_hash, permissions_json, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)').run(
    id, String(username).trim(), fullName.trim(), role || 'OFFICE_STAFF', branchId || null, hashPassword(String(password)), JSON.stringify(perms), now
  );
  logActivity(req, 'CREATE_USER', 'USER', id, `Created staff login ${username} (${role})`, branchId || 'ALL');
  res.json({ user: sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id)) });
});

app.patch('/api/users/:id/rights', requireAuth, requirePerm('settings'), (req, res) => {
  const { role, branchId, permissions, isActive } = req.body || {};
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'User not found' });
  db.prepare('UPDATE users SET role = ?, branch_id = ?, permissions_json = ?, is_active = ? WHERE id = ?').run(
    role || existing.role,
    branchId === undefined ? existing.branch_id : branchId || null,
    permissions ? JSON.stringify(permissions) : existing.permissions_json,
    isActive === undefined ? existing.is_active : isActive ? 1 : 0,
    req.params.id
  );
  logActivity(req, 'UPDATE_USER_RIGHTS', 'USER', req.params.id, `Updated permissions for ${existing.username}`);
  res.json({ user: sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id)) });
});

// ==================== SETTINGS & DATA BACKUP ====================
app.patch('/api/settings', requireAuth, requirePerm('settings'), (req, res) => {
  const p = req.body || {};
  if (p.pinCode && !/^\d{4}$/.test(String(p.pinCode))) {
    return res.status(400).json({ error: 'PIN must be exactly 4 digits' });
  }
  const cur = db.prepare('SELECT * FROM agency_settings WHERE id = 1').get();
  db.prepare(`
    UPDATE agency_settings SET
      agency_name = ?, tagline = ?, license_no = ?, ntn = ?, phone = ?, email = ?, address = ?,
      bank_details = ?, invoice_terms = ?, pin_code = '', pin_hash = ?, is_lock_enabled = ?,
      whatsapp_mode = ?, whatsapp_api_url = ?, whatsapp_api_token = ?, reminder_template = ?,
      office_start_time = ?, office_end_time = ?, weekly_off = ?, customize_json = ?
    WHERE id = 1
  `).run(
    p.agencyName ?? cur.agency_name,
    p.tagline ?? cur.tagline,
    p.licenseNo ?? cur.license_no,
    p.ntn ?? cur.ntn,
    p.phone ?? cur.phone,
    p.email ?? cur.email,
    p.address ?? cur.address,
    p.bankDetails ?? cur.bank_details,
    p.invoiceTerms ?? cur.invoice_terms,
    p.pinCode ? hashPassword(String(p.pinCode)) : cur.pin_hash,
    p.isLockEnabled === undefined ? cur.is_lock_enabled : p.isLockEnabled ? 1 : 0,
    p.whatsappMode ?? cur.whatsapp_mode,
    p.whatsappApiUrl ?? cur.whatsapp_api_url,
    p.whatsappApiToken ? p.whatsappApiToken : cur.whatsapp_api_token,
    p.reminderTemplate ?? cur.reminder_template,
    p.officeStartTime ?? cur.office_start_time,
    p.officeEndTime ?? cur.office_end_time,
    p.weeklyOff ?? cur.weekly_off,
    p.customize ? JSON.stringify(p.customize) : cur.customize_json
  );
  logActivity(req, 'UPDATE_SETTINGS', 'SETTINGS', '1', 'Updated agency settings & customization');
  res.json({ ok: true });
});

app.post('/api/data/reset-agency', requireAuth, requirePerm('settings'), (req, res) => {
  const { agencyName, pinCode } = req.body || {};
  if (!/^\d{4}$/.test(String(pinCode || ''))) {
    return res.status(400).json({ error: 'A 4-digit security PIN is required' });
  }
  db.exec(`
    DELETE FROM pilgrims;
    DELETE FROM bookings;
    DELETE FROM air_tickets;
    DELETE FROM sales_invoices;
    DELETE FROM supplier_bills;
    DELETE FROM vouchers;
    DELETE FROM parties;
    DELETE FROM leads;
    DELETE FROM attendance;
    DELETE FROM notifications;
    UPDATE accounts SET balance = 0;
  `);
  db.prepare("UPDATE agency_settings SET agency_name = ?, pin_code = '', pin_hash = ? WHERE id = 1").run(
    agencyName || 'My Travel Agency',
    hashPassword(String(pinCode))
  );
  logActivity(req, 'RESET_AGENCY', 'SYSTEM', 'reset', `Initialized fresh workspace for ${agencyName}`);
  res.json({ ok: true });
});

// ==================== ACCOUNTS & PARTIES ====================
app.post('/api/accounts', requireAuth, requirePerm('addEdit'), (req, res) => {
  const { code, name, category, subCategory, branchId } = req.body || {};
  const id = uid('acc');
  db.prepare('INSERT INTO accounts (id, code, name, category, sub_category, branch_id, balance, is_system) VALUES (?, ?, ?, ?, ?, ?, 0, 0)').run(
    id, code, name, category, subCategory || 'General', branchId || null
  );
  logActivity(req, 'CREATE_ACCOUNT', 'ACCOUNT', id, `Added COA ${code} - ${name}`);
  res.json({ id, code, name, category, subCategory, branchId: branchId || null, balance: 0, isSystem: false });
});

app.post('/api/parties', requireAuth, requirePerm('addEdit'), (req, res) => {
  const d = req.body || {};
  const id = uid('pty');
  const now = new Date().toISOString();
  const branchId = d.branchId || req.user.branchId || 'br-ho';
  const opening = Number(d.openingBalance || 0);
  const seg = d.type === 'SUPPLIER' ? 'SUPPLIER' : d.segment || 'B2C';
  db.prepare(`
    INSERT INTO parties (id, type, segment, name, company_name, phone, email, address, cnic, ntn, credit_limit, credit_days, opening_balance, opening_balance_type, current_balance, branch_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, d.type || 'CUSTOMER', seg, d.name, d.companyName || '', d.phone || '', d.email || '', d.address || '',
    d.cnic || '', d.ntn || '', Number(d.creditLimit || 0), Number(d.creditDays || 15),
    opening, d.openingBalanceType || (d.type === 'SUPPLIER' ? 'CR' : 'DR'), opening, branchId, now
  );
  logActivity(req, 'CREATE_PARTY', 'PARTY', id, `Added ${d.type} (${seg}): ${d.name}`, branchId);
  res.json({ party: mapParty(db.prepare('SELECT * FROM parties WHERE id = ?').get(id)) });
});

// ==================== PACKAGES ====================
app.post('/api/packages', requireAuth, requirePerm('addEdit'), (req, res) => {
  const d = req.body || {};
  const id = uid('pkg');
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO packages (id, title, category, duration_days, price_adult, price_child, price_infant, airline, hotel_makkah, hotel_madinah, description, show_online, is_active, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, d.title, d.category || 'UMRAH', Number(d.durationDays || 14),
    Number(d.priceAdult || 0), Number(d.priceChild || 0), Number(d.priceInfant || 0),
    d.airline || '', d.hotelMakkah || '', d.hotelMadinah || '', d.description || '',
    d.showOnline === false ? 0 : 1, d.isActive === false ? 0 : 1, now
  );
  logActivity(req, 'CREATE_PACKAGE', 'PACKAGE', id, `Created package ${d.title}`);
  res.json({ id });
});

app.patch('/api/packages/:id', requireAuth, requirePerm('addEdit'), (req, res) => {
  const d = req.body || {};
  const cur = db.prepare('SELECT * FROM packages WHERE id = ?').get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'Package not found' });
  db.prepare(`
    UPDATE packages SET title=?, category=?, duration_days=?, price_adult=?, price_child=?, price_infant=?, airline=?, hotel_makkah=?, hotel_madinah=?, description=?, show_online=?, is_active=?
    WHERE id=?
  `).run(
    d.title ?? cur.title, d.category ?? cur.category, Number(d.durationDays ?? cur.duration_days),
    Number(d.priceAdult ?? cur.price_adult), Number(d.priceChild ?? cur.price_child), Number(d.priceInfant ?? cur.price_infant),
    d.airline ?? cur.airline, d.hotelMakkah ?? cur.hotel_makkah, d.hotelMadinah ?? cur.hotel_madinah, d.description ?? cur.description,
    d.showOnline === undefined ? cur.show_online : d.showOnline ? 1 : 0,
    d.isActive === undefined ? cur.is_active : d.isActive ? 1 : 0,
    req.params.id
  );
  logActivity(req, 'UPDATE_PACKAGE', 'PACKAGE', req.params.id, `Updated package ${d.title ?? cur.title}`);
  res.json({ ok: true });
});

// ==================== BOOKINGS & PILGRIMS ====================
app.post('/api/bookings', requireAuth, requirePerm('addEdit'), (req, res) => {
  const d = req.body || {};
  const id = uid('bkg');
  const now = new Date().toISOString();
  const branchId = d.branchId || req.user.branchId || 'br-ho';
  const bookingNumber = `BKG-${new Date().getFullYear()}-${randomBytes(8).toString('hex').toUpperCase()}`;
  const totalAmount = Number(d.totalAmount || 0);
  const totalCost = Number(d.totalCost || 0);
  const paidAmount = Number(d.paidAmount || 0);
  const balanceDue = Math.max(0, totalAmount - paidAmount);

  const party = d.customerId ? db.prepare('SELECT * FROM parties WHERE id = ?').get(d.customerId) : null;

  db.prepare(`
    INSERT INTO bookings (id, booking_number, branch_id, customer_id, customer_name, customer_phone, category, package_id, package_title, status, source, destination, travel_date, return_date, airline, flight_no, pnr, hotel_makkah, hotel_madinah, total_amount, total_cost, paid_amount, balance_due, notes, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, bookingNumber, branchId, party?.id || null, party?.name || d.customerName || 'Walk-in Client',
    party?.phone || d.customerPhone || '', d.category || 'UMRAH', d.packageId || null, d.packageTitle || '',
    d.status || 'CONFIRMED', d.source || 'OFFICE', d.destination || '', d.travelDate || '', d.returnDate || '',
    d.airline || '', d.flightNo || '', d.pnr || '', d.hotelMakkah || '', d.hotelMadinah || '',
    totalAmount, totalCost, paidAmount, balanceDue, d.notes || '', req.user.username, now
  );

  // Add travellers/pilgrims
  if (Array.isArray(d.travellers)) {
    d.travellers.forEach(t => {
      if (!t.fullName) return;
      db.prepare(`
        INSERT INTO pilgrims (id, booking_id, branch_id, full_name, gender, age_group, passport_no, passport_expiry, dob, cnic, mahram, relation, visa_status, notes, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        uid('pil'), id, branchId, t.fullName.toUpperCase(), t.gender || 'MALE', t.ageGroup || 'ADULT',
        t.passportNo || '', t.passportExpiry || '', t.dob || '', t.cnic || '', t.mahram || '', t.relation || 'Self',
        t.visaStatus || 'NOT_APPLIED', t.notes || '', now
      );
    });
  }

  // Update customer receivable & GL if balanceDue > 0
  if (party && balanceDue > 0) {
    db.prepare('UPDATE parties SET current_balance = current_balance + ? WHERE id = ?').run(balanceDue, party.id);
    db.prepare("UPDATE accounts SET balance = balance + ? WHERE code = '1100'").run(balanceDue);
  }
  const margin = totalAmount - totalCost;
  if (margin > 0) {
    const revCode = d.category === 'UMRAH' || d.category === 'HAJJ' ? '4030' : d.category === 'VISA' ? '4040' : '4010';
    db.prepare('UPDATE accounts SET balance = balance + ? WHERE code = ?').run(margin, revCode);
  }

  // Record advance payment voucher if paidAmount > 0
  if (paidAmount > 0) {
    const depAccId = d.depositAccountId || 'acc-1010';
    const depAcc = db.prepare('SELECT * FROM accounts WHERE id = ?').get(depAccId);
    const recvAcc = db.prepare("SELECT * FROM accounts WHERE code = '1100'").get();
    const vchId = uid('vch');
    const vchNo = `RV-${new Date().getFullYear()}-${randomBytes(8).toString('hex').toUpperCase()}`;
    db.prepare(`
      INSERT INTO vouchers (id, voucher_number, branch_id, booking_id, type, date, party_id, party_name, debit_account_id, debit_account_name, credit_account_id, credit_account_name, amount, payment_method, cheque_or_ref_no, narration, approval_status, approved_by, approved_at, created_by, created_at)
      VALUES (?, ?, ?, ?, 'RV', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'APPROVED', ?, ?, ?, ?)
    `).run(
      vchId, vchNo, branchId, id, todayStr(), party?.id || null, party?.name || d.customerName,
      depAcc.id, depAcc.name, recvAcc.id, recvAcc.name, paidAmount, d.paymentMethod || 'CASH',
      d.paymentRef || bookingNumber, `Advance received for Booking ${bookingNumber}`, req.user.username, now, req.user.username, now
    );
    db.prepare('UPDATE accounts SET balance = balance + ? WHERE id = ?').run(paidAmount, depAcc.id);
  }

  logActivity(req, 'CREATE_BOOKING', 'BOOKING', id, `Created booking ${bookingNumber} for ${party?.name || d.customerName}`, branchId);
  res.json({ booking: mapBooking(db.prepare('SELECT * FROM bookings WHERE id = ?').get(id)) });
});

app.patch('/api/bookings/:id', requireAuth, requirePerm('addEdit'), (req, res) => {
  const d = req.body || {};
  const cur = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'Booking not found' });
  const paidAmount = d.paidAmount === undefined ? cur.paid_amount : Number(d.paidAmount);
  const totalAmount = d.totalAmount === undefined ? cur.total_amount : Number(d.totalAmount);
  const balanceDue = Math.max(0, totalAmount - paidAmount);

  db.prepare(`
    UPDATE bookings SET status=?, hotel_makkah=?, hotel_madinah=?, airline=?, flight_no=?, pnr=?, travel_date=?, return_date=?, total_amount=?, paid_amount=?, balance_due=?, notes=?
    WHERE id=?
  `).run(
    d.status ?? cur.status, d.hotelMakkah ?? cur.hotel_makkah, d.hotelMadinah ?? cur.hotel_madinah,
    d.airline ?? cur.airline, d.flightNo ?? cur.flight_no, d.pnr ?? cur.pnr,
    d.travelDate ?? cur.travel_date, d.returnDate ?? cur.return_date,
    totalAmount, paidAmount, balanceDue, d.notes ?? cur.notes, req.params.id
  );
  logActivity(req, 'UPDATE_BOOKING', 'BOOKING', req.params.id, `Updated booking ${cur.booking_number} (${d.status ?? cur.status})`, cur.branch_id);
  res.json({ booking: mapBooking(db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id)) });
});

app.post('/api/pilgrims', requireAuth, requirePerm('addEdit'), (req, res) => {
  const d = req.body || {};
  const id = uid('pil');
  const now = new Date().toISOString();
  const bkg = db.prepare('SELECT * FROM bookings WHERE id = ?').get(d.bookingId);
  const branchId = d.branchId || bkg?.branch_id || req.user.branchId || 'br-ho';
  db.prepare(`
    INSERT INTO pilgrims (id, booking_id, branch_id, full_name, gender, age_group, passport_no, passport_expiry, dob, cnic, mahram, relation, visa_status, notes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, d.bookingId, branchId, String(d.fullName || '').toUpperCase(), d.gender || 'MALE', d.ageGroup || 'ADULT',
    d.passportNo || '', d.passportExpiry || '', d.dob || '', d.cnic || '', d.mahram || '', d.relation || 'Self',
    d.visaStatus || 'NOT_APPLIED', d.notes || '', now
  );
  logActivity(req, 'ADD_PILGRIM', 'PILGRIM', id, `Added pilgrim ${d.fullName}`, branchId);
  res.json({ pilgrim: mapPilgrim(db.prepare('SELECT * FROM pilgrims WHERE id = ?').get(id)) });
});

app.patch('/api/pilgrims/:id', requireAuth, requirePerm('addEdit'), (req, res) => {
  const d = req.body || {};
  const cur = db.prepare('SELECT * FROM pilgrims WHERE id = ?').get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'Pilgrim not found' });
  db.prepare(`
    UPDATE pilgrims SET full_name=?, gender=?, age_group=?, passport_no=?, passport_expiry=?, dob=?, cnic=?, mahram=?, relation=?, visa_status=?, notes=?
    WHERE id=?
  `).run(
    d.fullName ? d.fullName.toUpperCase() : cur.full_name, d.gender ?? cur.gender, d.ageGroup ?? cur.age_group,
    d.passportNo ?? cur.passport_no, d.passportExpiry ?? cur.passport_expiry, d.dob ?? cur.dob,
    d.cnic ?? cur.cnic, d.mahram ?? cur.mahram, d.relation ?? cur.relation,
    d.visaStatus ?? cur.visa_status, d.notes ?? cur.notes, req.params.id
  );
  if (d.visaStatus === 'ISSUED' && cur.visa_status !== 'ISSUED') {
    addNotification('VISA', 'Visa Issued', `Visa marked ISSUED for ${cur.full_name} (Passport: ${cur.passport_no || 'N/A'}).`, 'pilgrims', cur.id, cur.branch_id);
  }
  logActivity(req, 'UPDATE_PILGRIM', 'PILGRIM', cur.id, `Updated ${cur.full_name} visa status to ${d.visaStatus ?? cur.visa_status}`, cur.branch_id);
  res.json({ pilgrim: mapPilgrim(db.prepare('SELECT * FROM pilgrims WHERE id = ?').get(req.params.id)) });
});

// ==================== AIR TICKETS ====================
app.post('/api/tickets', requireAuth, requirePerm('addEdit'), (req, res) => {
  const d = req.body || {};
  const id = uid('tkt');
  const now = new Date().toISOString();
  const branchId = d.branchId || req.user.branchId || 'br-ho';
  const ticketRef = `TKT-${new Date().getFullYear()}-${randomBytes(8).toString('hex').toUpperCase()}`;
  const customer = db.prepare('SELECT * FROM parties WHERE id = ?').get(d.customerId);
  const supplier = d.supplierId ? db.prepare('SELECT * FROM parties WHERE id = ?').get(d.supplierId) : null;

  const passengers = Array.isArray(d.passengers) ? d.passengers : [];
  const totalCost = passengers.length > 0 ? passengers.reduce((s, p) => s + Number(p.cost || 0), 0) : Number(d.totalCost || 0);
  const totalSale = passengers.length > 0 ? passengers.reduce((s, p) => s + Number(p.sell || 0), 0) : Number(d.totalSale || 0);
  const profit = totalSale - totalCost;
  const paidAmount = Number(d.paidAmount || 0);
  const balanceDue = Math.max(0, totalSale - paidAmount);

  db.prepare(`
    INSERT INTO air_tickets (id, ticket_ref, branch_id, booking_id, customer_id, customer_name, supplier_id, supplier_name, pnr, airline, airline_pnr, gds, status, issue_date, time_limit, trip_type, cabin, baggage, fare_package, refund_policy, refund_charges, date_change_fee, total_cost, total_sale, profit, paid_amount, balance_due, segments_json, passengers_json, notes, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, ticketRef, branchId, d.bookingId || null, customer?.id || d.customerId, customer?.name || d.customerName || 'Client',
    supplier?.id || null, supplier?.name || 'Own / Direct', String(d.pnr || '').toUpperCase(), d.airline || 'PIA',
    d.airlinePnr || '', d.gds || 'SABRE', d.status || 'ISSUED', d.issueDate || todayStr(), d.timeLimit || '',
    d.tripType || 'ROUND_TRIP', d.cabin || 'ECONOMY', d.baggage || '30 KG', d.farePackage || 'VALUE',
    d.refundPolicy || 'Refundable with airline charges', Number(d.refundCharges || 0), Number(d.dateChangeFee || 0),
    totalCost, totalSale, profit, paidAmount, balanceDue,
    JSON.stringify(d.segments || []), JSON.stringify(passengers), d.notes || '', req.user.username, now
  );

  if (d.status !== 'VOID' && d.status !== 'CANCELLED') {
    if (customer && balanceDue > 0) {
      db.prepare('UPDATE parties SET current_balance = current_balance + ? WHERE id = ?').run(balanceDue, customer.id);
      db.prepare("UPDATE accounts SET balance = balance + ? WHERE code = '1100'").run(balanceDue);
    }
    if (supplier && totalCost > 0) {
      db.prepare('UPDATE parties SET current_balance = current_balance + ? WHERE id = ?').run(totalCost, supplier.id);
      db.prepare("UPDATE accounts SET balance = balance + ? WHERE code = '2010'").run(totalCost);
    }
    if (profit !== 0) {
      db.prepare("UPDATE accounts SET balance = balance + ? WHERE code = '4010'").run(profit);
    }
  }

  if (d.status === 'ON_HOLD' && d.timeLimit) {
    addNotification('PNR_HOLD', 'On-Hold Ticket Added', `PNR ${String(d.pnr).toUpperCase()} (${d.airline}) expires ${d.timeLimit}.`, 'tickets', id, branchId);
  }
  logActivity(req, 'CREATE_TICKET', 'AIR_TICKET', id, `Created ticket ${ticketRef} (PNR: ${d.pnr})`, branchId);
  res.json({ ticket: mapTicket(db.prepare('SELECT * FROM air_tickets WHERE id = ?').get(id)) });
});

app.patch('/api/tickets/:id', requireAuth, requirePerm('addEdit'), (req, res) => {
  const d = req.body || {};
  const cur = db.prepare('SELECT * FROM air_tickets WHERE id = ?').get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'Ticket not found' });
  db.prepare('UPDATE air_tickets SET status=?, time_limit=?, notes=?, refund_charges=?, date_change_fee=? WHERE id=?').run(
    d.status ?? cur.status, d.timeLimit ?? cur.time_limit, d.notes ?? cur.notes,
    Number(d.refundCharges ?? cur.refund_charges), Number(d.dateChangeFee ?? cur.date_change_fee), req.params.id
  );
  logActivity(req, 'UPDATE_TICKET', 'AIR_TICKET', cur.id, `Ticket ${cur.pnr} status changed to ${d.status ?? cur.status}`, cur.branch_id);
  res.json({ ticket: mapTicket(db.prepare('SELECT * FROM air_tickets WHERE id = ?').get(req.params.id)) });
});

// ==================== SALES INVOICES & SUPPLIER BILLS ====================
app.post('/api/sales-invoices', requireAuth, requirePerm('addEdit'), (req, res) => {
  const d = req.body || {};
  const id = uid('inv');
  const now = new Date().toISOString();
  const branchId = d.branchId || req.user.branchId || 'br-ho';
  const invoiceNumber = `INV-${new Date().getFullYear()}-${randomBytes(8).toString('hex').toUpperCase()}`;
  const items = Array.isArray(d.items) ? d.items : [];
  const totalSale = items.reduce((s, it) => s + Number(it.salePrice || 0), 0);
  const totalCost = items.reduce((s, it) => s + Number(it.costPrice || 0), 0);
  const totalProfit = totalSale - totalCost;
  const paidAmount = Number(d.paidAmount || 0);
  const balanceDue = Math.max(0, totalSale - paidAmount);
  const status = balanceDue <= 0 ? 'PAID' : paidAmount > 0 ? 'PARTIAL' : 'UNPAID';

  db.prepare(`
    INSERT INTO sales_invoices (id, invoice_number, branch_id, booking_id, date, due_date, customer_id, customer_name, payment_type, deposit_account_id, items_json, total_cost, total_sale, total_profit, paid_amount, balance_due, status, notes, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, invoiceNumber, branchId, d.bookingId || null, d.date || todayStr(), d.dueDate || todayStr(),
    d.customerId, d.customerName, d.paymentType || 'CREDIT', d.depositAccountId || 'acc-1010',
    JSON.stringify(items), totalCost, totalSale, totalProfit, paidAmount, balanceDue, status, d.notes || '', req.user.username, now
  );

  if (balanceDue > 0) {
    db.prepare('UPDATE parties SET current_balance = current_balance + ? WHERE id = ?').run(balanceDue, d.customerId);
    db.prepare("UPDATE accounts SET balance = balance + ? WHERE code = '1100'").run(balanceDue);
  }
  items.forEach(item => {
    if (item.supplierId && Number(item.costPrice) > 0) {
      db.prepare('UPDATE parties SET current_balance = current_balance + ? WHERE id = ?').run(Number(item.costPrice), item.supplierId);
    }
  });
  if (totalCost > 0) db.prepare("UPDATE accounts SET balance = balance + ? WHERE code = '2010'").run(totalCost);
  if (totalProfit !== 0) db.prepare("UPDATE accounts SET balance = balance + ? WHERE code = '4010'").run(totalProfit);
  if (paidAmount > 0) {
    db.prepare('UPDATE accounts SET balance = balance + ? WHERE id = ?').run(paidAmount, d.depositAccountId || 'acc-1010');
  }

  logActivity(req, 'CREATE_INVOICE', 'INVOICE', id, `Created ${invoiceNumber} for ${d.customerName} (${totalSale})`, branchId);
  res.json({
    invoice: {
      id, invoiceNumber, branchId, bookingId: d.bookingId || null, date: d.date || todayStr(), dueDate: d.dueDate || todayStr(),
      customerId: d.customerId, customerName: d.customerName, paymentType: d.paymentType || 'CREDIT',
      depositAccountId: d.depositAccountId, items, totalCost, totalSale, totalProfit, paidAmount, balanceDue, status, notes: d.notes || '',
    },
  });
});

app.post('/api/tickets/import', requireAuth, requirePerm('addEdit'), (req, res) => {
  const d = req.body || {};
  const rows = Array.isArray(d.rows) ? d.rows : null;
  if (!rows || rows.length === 0) {
    return res.status(400).json({ error: 'Provide at least one ticket row to import' });
  }
  const branchId = d.branchId || req.user.branchId || 'br-ho';
  const now = new Date().toISOString();

  const isValidDate = (val) =>
    typeof val === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(val) &&
    Number.isFinite(Date.parse(val)) &&
    new Date(val).toISOString().slice(0, 10) === val;

  db.exec('BEGIN IMMEDIATE');
  try {
    const seenTickets = new Set();
    const existingInvoices = db.prepare('SELECT items_json FROM sales_invoices').all();
    for (const inv of existingInvoices) {
      try {
        const items = JSON.parse(inv.items_json || '[]');
        for (const it of items) {
          if (it?.ticketNumber) seenTickets.add(String(it.ticketNumber).trim().toUpperCase());
        }
      } catch {}
    }
    const existingAirTickets = db.prepare('SELECT ticket_ref, passengers_json FROM air_tickets').all();
    for (const tkt of existingAirTickets) {
      if (tkt?.ticket_ref) seenTickets.add(String(tkt.ticket_ref).trim().toUpperCase());
      try {
        const pax = JSON.parse(tkt.passengers_json || '[]');
        for (const p of pax) {
          if (p?.eticket && p.eticket !== 'HOLD') seenTickets.add(String(p.eticket).trim().toUpperCase());
        }
      } catch {}
    }

    const createdInvoices = [];
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i] || {};
      const rowNum = i + 1;
      const failRow = (msg) => {
        const err = new Error(`Row ${rowNum} — ${msg}`);
        err.status = 400;
        err.rowIndex = i;
        err.rowNumber = rowNum;
        throw err;
      };

      const date = typeof row.date === 'string' ? row.date.trim() : '';
      const pnr = typeof row.pnr === 'string' ? row.pnr.trim() : '';
      const ticketNo = typeof row.ticketNo === 'string' ? row.ticketNo.trim() : '';
      const paxName = typeof row.paxName === 'string' ? row.paxName.trim() : '';
      const sector = typeof row.sector === 'string' ? row.sector.trim() : '';
      const costPrice = row.costPrice;
      const salePrice = row.salePrice;

      if (!isValidDate(date)) failRow('Use a valid YYYY-MM-DD date');
      if (!pnr || !ticketNo || !paxName || !sector) failRow('Missing required ticket fields');
      if (
        typeof costPrice !== 'number' ||
        !Number.isFinite(costPrice) ||
        costPrice < 0 ||
        typeof salePrice !== 'number' ||
        !Number.isFinite(salePrice) ||
        salePrice < 0
      ) {
        failRow('Invalid cost or sale price');
      }

      const ticketKey = ticketNo.toUpperCase();
      if (seenTickets.has(ticketKey)) {
        failRow(`Duplicate ticket ${ticketNo}`);
      }
      seenTickets.add(ticketKey);

      const customer = row.customerId
        ? db.prepare("SELECT * FROM parties WHERE id = ? AND type = 'CUSTOMER'").get(row.customerId)
        : row.customerName
          ? db.prepare("SELECT * FROM parties WHERE lower(trim(name)) = lower(trim(?)) AND type = 'CUSTOMER'").get(String(row.customerName))
          : null;
      if (!customer) failRow('Customer not found');

      const supplier = row.supplierId
        ? db.prepare("SELECT * FROM parties WHERE id = ? AND type = 'SUPPLIER'").get(row.supplierId)
        : row.supplierName
          ? db.prepare("SELECT * FROM parties WHERE lower(trim(name)) = lower(trim(?)) AND type = 'SUPPLIER'").get(String(row.supplierName))
          : null;
      if (!supplier) failRow('Supplier not found');

      const invId = uid('inv');
      const invoiceNumber = generateRef('INV');
      const totalProfit = salePrice - costPrice;
      const status = salePrice <= 0 ? 'PAID' : 'UNPAID';
      const items = [
        {
          id: uid('itm'),
          serviceType: 'AIR_TICKET',
          description: `Flight E-Ticket (${sector})`,
          pnr,
          ticketNumber: ticketNo,
          passengerName: paxName,
          sector,
          supplierId: supplier.id,
          costPrice,
          salePrice,
          margin: totalProfit,
        },
      ];

      db.prepare(`
        INSERT INTO sales_invoices (id, invoice_number, branch_id, booking_id, date, due_date, customer_id, customer_name, payment_type, deposit_account_id, items_json, total_cost, total_sale, total_profit, paid_amount, balance_due, status, notes, created_by, created_at)
        VALUES (?, ?, ?, NULL, ?, ?, ?, ?, 'CREDIT', 'acc-1010', ?, ?, ?, ?, 0, ?, ?, 'Bulk imported from Excel CSV', ?, ?)
      `).run(
        invId, invoiceNumber, branchId, date, date,
        customer.id, customer.name, JSON.stringify(items),
        costPrice, salePrice, totalProfit, salePrice, status, req.user.username, now
      );

      if (salePrice > 0) {
        db.prepare('UPDATE parties SET current_balance = current_balance + ? WHERE id = ?').run(salePrice, customer.id);
        db.prepare("UPDATE accounts SET balance = balance + ? WHERE code = '1100'").run(salePrice);
      }
      if (costPrice > 0) {
        db.prepare('UPDATE parties SET current_balance = current_balance + ? WHERE id = ?').run(costPrice, supplier.id);
        db.prepare("UPDATE accounts SET balance = balance + ? WHERE code = '2010'").run(costPrice);
      }
      if (totalProfit !== 0) {
        db.prepare("UPDATE accounts SET balance = balance + ? WHERE code = '4010'").run(totalProfit);
      }

      createdInvoices.push({
        id: invId,
        invoiceNumber,
        branchId,
        bookingId: null,
        date,
        dueDate: date,
        customerId: customer.id,
        customerName: customer.name,
        paymentType: 'CREDIT',
        depositAccountId: 'acc-1010',
        items,
        totalCost: costPrice,
        totalSale: salePrice,
        totalProfit,
        paidAmount: 0,
        balanceDue: salePrice,
        status,
        notes: 'Bulk imported from Excel CSV',
      });
    }

    logActivity(req, 'IMPORT_TICKETS_CSV', 'INVOICE', 'batch', `Atomically imported ${createdInvoices.length} CSV ticket invoice(s)`, branchId);
    db.exec('COMMIT');
    res.json({ importedCount: createdInvoices.length, invoices: createdInvoices });
  } catch (error) {
    db.exec('ROLLBACK');
    if (error.status === 400) {
      return res.status(400).json({ error: error.message, rowIndex: error.rowIndex, rowNumber: error.rowNumber });
    }
    console.error('CSV batch import failed:', error.message);
    return res.status(500).json({ error: 'Unable to import ticket batch' });
  }
});

app.post('/api/supplier-bills', requireAuth, requirePerm('addEdit'), (req, res) => {
  const d = req.body || {};
  const invalid = (message) => res.status(400).json({ error: message });

  if (typeof d.supplierId !== 'string' || !d.supplierId.trim()) {
    return invalid('Supplier is required');
  }
  const supplier = db.prepare("SELECT * FROM parties WHERE id = ? AND type = 'SUPPLIER'").get(d.supplierId.trim());
  if (!supplier) {
    return invalid('Valid supplier party is required');
  }

  const rawAmount = d.amount !== undefined && d.amount !== null && d.amount !== '' ? d.amount : d.totalAmount;
  const amount = Number(rawAmount);
  const paidAmount = Number(d.paidAmount ?? 0);
  if (!Number.isFinite(amount) || amount <= 0) {
    return invalid('Bill amount must be greater than zero');
  }
  if (!Number.isFinite(paidAmount) || paidAmount < 0 || paidAmount > amount) {
    return invalid('Paid amount must be between 0 and bill amount');
  }

  const billMode = d.billMode === undefined || d.billMode === '' ? 'EXPENSE' : String(d.billMode).toUpperCase();
  if (billMode !== 'EXPENSE' && billMode !== 'SETTLEMENT') {
    return invalid("billMode must be 'EXPENSE' or 'SETTLEMENT'");
  }
  if (billMode === 'SETTLEMENT' && paidAmount <= 0) {
    return invalid('Paid amount must be greater than zero in SETTLEMENT mode');
  }

  const isCashOrBankAsset = (acc) =>
    Boolean(acc) &&
    acc.category === 'ASSET' &&
    (acc.sub_category === 'Cash & Cash Equivalents' || acc.sub_category === 'Bank Accounts');

  let expenseAcc = null;
  if (billMode === 'EXPENSE') {
    const expKey = d.expenseAccountId || d.expenseAccountCode;
    if (expKey !== undefined && expKey !== null && String(expKey).trim() !== '') {
      const k = String(expKey).trim();
      expenseAcc = db.prepare('SELECT * FROM accounts WHERE code = ? OR id = ?').get(k, k);
      if (!expenseAcc || expenseAcc.category !== 'EXPENSE') {
        return invalid('Select a valid EXPENSE account for expense bill mode');
      }
    } else {
      expenseAcc = db.prepare("SELECT * FROM accounts WHERE code = '5020' AND category = 'EXPENSE'").get() ||
        db.prepare("SELECT * FROM accounts WHERE category = 'EXPENSE' ORDER BY code ASC LIMIT 1").get();
      if (!expenseAcc) {
        return invalid('No EXPENSE account available in chart of accounts');
      }
    }
  }

  let paymentAcc = null;
  if (paidAmount > 0) {
    const payKey = d.paymentAccountId || d.paymentAccountCode;
    if (payKey === undefined || payKey === null || String(payKey).trim() === '') {
      return invalid('Payment account (Cash or Bank) is required when paidAmount > 0');
    }
    const k = String(payKey).trim();
    paymentAcc = db.prepare('SELECT * FROM accounts WHERE code = ? OR id = ?').get(k, k);
    if (!isCashOrBankAsset(paymentAcc)) {
      return invalid('Payment account must be a valid Cash or Bank ASSET account');
    }
  }

  const apAcc = db.prepare("SELECT * FROM accounts WHERE code = '2010'").get();
  if (!apAcc) {
    return res.status(500).json({ error: 'Accounts Payable (2010) control account is missing' });
  }

  const id = uid('bill');
  const now = new Date().toISOString();
  const branchId = d.branchId || req.user.branchId || 'br-ho';
  const billNumber = generateRef('BILL');
  const billDate = d.date || todayStr();
  const dueDate = d.dueDate || billDate;
  const description = typeof d.description === 'string' ? d.description.trim() : '';
  const balanceDue = billMode === 'SETTLEMENT' ? 0 : Math.max(0, amount - paidAmount);
  const status = billMode === 'SETTLEMENT' ? 'PAID' : balanceDue <= 0 ? 'PAID' : paidAmount > 0 ? 'PARTIAL' : 'UNPAID';

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`
      INSERT INTO supplier_bills (id, bill_number, branch_id, date, due_date, supplier_id, supplier_name, description, amount, paid_amount, balance_due, status, bill_mode, expense_account_id, payment_account_id, created_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, billNumber, branchId, billDate, dueDate, supplier.id, supplier.name, description,
      amount, paidAmount, balanceDue, status, billMode,
      expenseAcc?.id || '', paymentAcc?.id || '', req.user.username, now
    );

    if (billMode === 'EXPENSE') {
      db.prepare('UPDATE accounts SET balance = balance + ? WHERE id = ?').run(amount, expenseAcc.id);
      if (paidAmount > 0) {
        db.prepare('UPDATE accounts SET balance = balance - ? WHERE id = ?').run(paidAmount, paymentAcc.id);
        const vchId = uid('vch');
        const vchNo = generateRef('PV');
        const payMethod = paymentAcc.sub_category === 'Bank Accounts' ? 'BANK_TRANSFER' : 'CASH';
        db.prepare(`
          INSERT INTO vouchers (id, voucher_number, branch_id, booking_id, type, date, party_id, party_name, debit_account_id, debit_account_name, credit_account_id, credit_account_name, amount, payment_method, cheque_or_ref_no, narration, approval_status, approved_by, approved_at, created_by, created_at)
          VALUES (?, ?, ?, NULL, 'PV', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'APPROVED', ?, ?, ?, ?)
        `).run(
          vchId, vchNo, branchId, billDate, supplier.id, supplier.name,
          apAcc.id, `${apAcc.code} - ${apAcc.name}`,
          paymentAcc.id, `${paymentAcc.code} - ${paymentAcc.name}`,
          paidAmount, payMethod, billNumber,
          `Payment on supplier bill ${billNumber}${description ? ': ' + description : ''}`,
          req.user.username, now, req.user.username, now
        );
      }
      if (balanceDue > 0) {
        db.prepare('UPDATE accounts SET balance = balance + ? WHERE id = ?').run(balanceDue, apAcc.id);
        db.prepare('UPDATE parties SET current_balance = current_balance + ? WHERE id = ?').run(balanceDue, supplier.id);
      }
    } else {
      db.prepare('UPDATE accounts SET balance = balance - ? WHERE id = ?').run(paidAmount, apAcc.id);
      db.prepare('UPDATE accounts SET balance = balance - ? WHERE id = ?').run(paidAmount, paymentAcc.id);
      const vchId = uid('vch');
      const vchNo = generateRef('PV');
      const payMethod = paymentAcc.sub_category === 'Bank Accounts' ? 'BANK_TRANSFER' : 'CASH';
      db.prepare(`
        INSERT INTO vouchers (id, voucher_number, branch_id, booking_id, type, date, party_id, party_name, debit_account_id, debit_account_name, credit_account_id, credit_account_name, amount, payment_method, cheque_or_ref_no, narration, approval_status, approved_by, approved_at, created_by, created_at)
        VALUES (?, ?, ?, NULL, 'PV', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'APPROVED', ?, ?, ?, ?)
      `).run(
        vchId, vchNo, branchId, billDate, supplier.id, supplier.name,
        apAcc.id, `${apAcc.code} - ${apAcc.name}`,
        paymentAcc.id, `${paymentAcc.code} - ${paymentAcc.name}`,
        paidAmount, payMethod, billNumber,
        `Settlement bill ${billNumber}${description ? ': ' + description : ''}`,
        req.user.username, now, req.user.username, now
      );
      db.prepare('UPDATE parties SET current_balance = current_balance - ? WHERE id = ?').run(paidAmount, supplier.id);
    }

    logActivity(req, 'CREATE_BILL', 'BILL', id, `Logged ${billMode} supplier bill ${billNumber} (${amount}, paid ${paidAmount})`, branchId);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    console.error('Failed to create supplier bill:', error.message);
    return res.status(500).json({ error: 'Unable to save supplier bill' });
  }

  res.json({
    bill: {
      id, billNumber, branchId, date: billDate, dueDate,
      supplierId: supplier.id, supplierName: supplier.name, description,
      amount, paidAmount, balanceDue, status, billMode,
      expenseAccountId: expenseAcc?.id || '',
      expenseAccountCode: expenseAcc?.code || '',
      paymentAccountId: paymentAcc?.id || '',
      paymentAccountCode: paymentAcc?.code || '',
    },
  });
});

// ==================== VOUCHERS & APPROVAL ====================
app.post('/api/vouchers', requireAuth, requirePerm('addEdit'), (req, res) => {
  const d = req.body || {};
  const id = uid('vch');
  const now = new Date().toISOString();
  const branchId = d.branchId || req.user.branchId || 'br-ho';
  const voucherNumber = `${d.type || 'RV'}-${new Date().getFullYear()}-${randomBytes(8).toString('hex').toUpperCase()}`;

  // If user has approve permission and didn't request pending, approve immediately; else queue as PENDING
  const autoApprove = Boolean(req.user.permissions?.approve) && d.requireApproval !== true;
  const approvalStatus = autoApprove ? 'APPROVED' : 'PENDING';

  db.prepare(`
    INSERT INTO vouchers (id, voucher_number, branch_id, booking_id, type, date, party_id, party_name, debit_account_id, debit_account_name, credit_account_id, credit_account_name, amount, payment_method, cheque_or_ref_no, narration, approval_status, approved_by, approved_at, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, voucherNumber, branchId, d.bookingId || null, d.type || 'RV', d.date || todayStr(),
    d.partyId || null, d.partyName || '', d.debitAccountId, d.debitAccountName,
    d.creditAccountId, d.creditAccountName, Number(d.amount || 0),
    d.paymentMethod || 'CASH', d.chequeOrRefNo || '', d.narration || '',
    approvalStatus, autoApprove ? req.user.username : '', autoApprove ? now : '', req.user.username, now
  );

  const created = mapVoucher(db.prepare('SELECT * FROM vouchers WHERE id = ?').get(id));
  if (autoApprove) {
    postVoucherBalances(created);
  } else {
    addNotification('APPROVAL', 'Voucher Awaiting Approval', `${voucherNumber} (${created.amount}) created by ${req.user.username} awaits approval.`, 'vouchers', id, branchId);
  }

  // Update linked booking paid amount if bookingId provided and approved
  if (autoApprove && d.bookingId && (d.type === 'RV' || d.type === 'CRV' || d.type === 'BRV')) {
    db.prepare('UPDATE bookings SET paid_amount = paid_amount + ?, balance_due = MAX(0, total_amount - (paid_amount + ?)) WHERE id = ?').run(created.amount, created.amount, d.bookingId);
  }

  logActivity(req, 'CREATE_VOUCHER', 'VOUCHER', id, `Created ${voucherNumber} (${approvalStatus}) - ${created.amount}`, branchId);
  res.json({ voucher: created });
});

app.post('/api/vouchers/:id/approve', requireAuth, requirePerm('approve'), (req, res) => {
  const row = db.prepare('SELECT * FROM vouchers WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Voucher not found' });
  if (row.approval_status === 'APPROVED') return res.json({ voucher: mapVoucher(row) });
  const now = new Date().toISOString();
  db.prepare("UPDATE vouchers SET approval_status = 'APPROVED', approved_by = ?, approved_at = ? WHERE id = ?").run(req.user.username, now, row.id);
  const vch = mapVoucher(db.prepare('SELECT * FROM vouchers WHERE id = ?').get(row.id));
  postVoucherBalances(vch);
  logActivity(req, 'APPROVE_VOUCHER', 'VOUCHER', row.id, `Approved ${row.voucher_number} (${row.amount})`, row.branch_id);
  res.json({ voucher: vch });
});

app.post('/api/vouchers/approve-bulk', requireAuth, requirePerm('approve'), (req, res) => {
  const { ids = [] } = req.body || {};
  const now = new Date().toISOString();
  let count = 0;
  for (const id of ids) {
    const row = db.prepare('SELECT * FROM vouchers WHERE id = ?').get(id);
    if (row && row.approval_status === 'PENDING') {
      db.prepare("UPDATE vouchers SET approval_status = 'APPROVED', approved_by = ?, approved_at = ? WHERE id = ?").run(req.user.username, now, id);
      postVoucherBalances(mapVoucher(db.prepare('SELECT * FROM vouchers WHERE id = ?').get(id)));
      count++;
    }
  }
  logActivity(req, 'BULK_APPROVE_VOUCHERS', 'VOUCHER', 'bulk', `Approved ${count} pending vouchers`);
  res.json({ approvedCount: count });
});

// ==================== CRM LEADS & FOLLOW-UPS ====================
app.post('/api/leads', requireAuth, requirePerm('addEdit'), (req, res) => {
  const d = req.body || {};
  const id = uid('ld');
  const now = new Date().toISOString();
  const branchId = d.branchId || req.user.branchId || 'br-ho';
  db.prepare(`
    INSERT INTO leads (id, branch_id, name, phone, email, source, category, stage, temperature, estimated_value, next_follow_up, assigned_to, notes, activities_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, branchId, d.name, d.phone, d.email || '', d.source || 'Walk-in', d.category || 'UMRAH',
    d.stage || 'NEW', d.temperature || 'WARM', Number(d.estimatedValue || 0),
    d.nextFollowUp || todayStr(), d.assignedTo || req.user.fullName, d.notes || '',
    JSON.stringify([{ date: todayStr(), note: 'Lead created', by: req.user.fullName }]), now
  );
  logActivity(req, 'CREATE_LEAD', 'LEAD', id, `Added lead ${d.name} (${d.category})`, branchId);
  res.json({ id });
});

app.patch('/api/leads/:id', requireAuth, requirePerm('addEdit'), (req, res) => {
  const d = req.body || {};
  const cur = db.prepare('SELECT * FROM leads WHERE id = ?').get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'Lead not found' });
  const activities = JSON.parse(cur.activities_json || '[]');
  if (d.activityNote) {
    activities.unshift({ date: todayStr(), note: d.activityNote, by: req.user.fullName });
  }
  db.prepare(`
    UPDATE leads SET stage=?, temperature=?, next_follow_up=?, notes=?, activities_json=?, converted_booking_id=?, converted_party_id=?
    WHERE id=?
  `).run(
    d.stage ?? cur.stage, d.temperature ?? cur.temperature, d.nextFollowUp ?? cur.next_follow_up,
    d.notes ?? cur.notes, JSON.stringify(activities),
    d.convertedBookingId ?? cur.converted_booking_id, d.convertedPartyId ?? cur.converted_party_id, req.params.id
  );
  logActivity(req, 'UPDATE_LEAD', 'LEAD', cur.id, `Updated lead ${cur.name} -> ${d.stage ?? cur.stage}`, cur.branch_id);
  res.json({ ok: true });
});

// ==================== HR: EMPLOYEES & ATTENDANCE ====================
app.post('/api/employees', requireAuth, requirePerm('settings'), (req, res) => {
  const d = req.body || {};
  const id = uid('emp');
  const now = new Date().toISOString();
  const branchId = d.branchId || req.user.branchId || 'br-ho';
  db.prepare(`
    INSERT INTO employees (id, branch_id, full_name, designation, phone, email, base_salary, join_date, is_active, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `).run(id, branchId, d.fullName, d.designation || 'Travel Executive', d.phone || '', d.email || '', Number(d.baseSalary || 0), d.joinDate || todayStr(), now);
  logActivity(req, 'CREATE_EMPLOYEE', 'EMPLOYEE', id, `Added employee ${d.fullName}`, branchId);
  res.json({ id });
});

app.post('/api/employees/:id/pay-salary', requireAuth, requirePerm('paySalary'), (req, res) => {
  const emp = db.prepare('SELECT * FROM employees WHERE id = ?').get(req.params.id);
  if (!emp) return res.status(404).json({ error: 'Employee not found' });
  const { amount, payFromAccountId = 'acc-1010', monthLabel = '' } = req.body || {};
  const payAmt = Number(amount || emp.base_salary);
  const salaryAcc = db.prepare("SELECT * FROM accounts WHERE code = '6020'").get();
  const cashAcc = db.prepare('SELECT * FROM accounts WHERE id = ?').get(payFromAccountId);
  if (!salaryAcc || !cashAcc) return res.status(400).json({ error: 'Required salary or cash/bank account missing' });

  const now = new Date().toISOString();
  const vchId = uid('vch');
  const vchNo = `PV-${new Date().getFullYear()}-${randomBytes(8).toString('hex').toUpperCase()}`;
  db.prepare(`
    INSERT INTO vouchers (id, voucher_number, branch_id, type, date, party_id, party_name, debit_account_id, debit_account_name, credit_account_id, credit_account_name, amount, payment_method, cheque_or_ref_no, narration, approval_status, approved_by, approved_at, created_by, created_at)
    VALUES (?, ?, ?, 'PV', ?, NULL, ?, ?, ?, ?, ?, ?, 'BANK_TRANSFER', ?, ?, 'APPROVED', ?, ?, ?, ?)
  `).run(
    vchId, vchNo, emp.branch_id, todayStr(), emp.full_name, salaryAcc.id, salaryAcc.name, cashAcc.id, cashAcc.name,
    payAmt, `SAL-${emp.id}`, `Salary paid to ${emp.full_name} ${monthLabel}`.trim(), req.user.username, now, req.user.username, now
  );
  postVoucherBalances(mapVoucher(db.prepare('SELECT * FROM vouchers WHERE id = ?').get(vchId)));
  logActivity(req, 'PAY_SALARY', 'EMPLOYEE', emp.id, `Paid salary ${payAmt} to ${emp.full_name} via ${vchNo}`, emp.branch_id);
  res.json({ voucherNumber: vchNo });
});

app.post('/api/attendance', requireAuth, requirePerm('addEdit'), (req, res) => {
  const { employeeId, date, status, checkIn = '', checkOut = '', notes = '' } = req.body || {};
  const emp = db.prepare('SELECT * FROM employees WHERE id = ?').get(employeeId);
  if (!emp) return res.status(404).json({ error: 'Employee not found' });
  const attDate = date || todayStr();
  db.prepare(`
    INSERT INTO attendance (id, employee_id, branch_id, date, status, check_in, check_out, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(employee_id, date) DO UPDATE SET status=excluded.status, check_in=excluded.check_in, check_out=excluded.check_out, notes=excluded.notes
  `).run(uid('att'), employeeId, emp.branch_id, attDate, status || 'PRESENT', checkIn, checkOut, notes);
  logActivity(req, 'MARK_ATTENDANCE', 'ATTENDANCE', employeeId, `Marked ${emp.full_name} as ${status} on ${attDate}`, emp.branch_id);
  res.json({ ok: true });
});

// ==================== STATIC PRODUCTION SERVING ====================
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'no-store');
      }
    },
  }));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = Number(process.env.PORT || 4000);
const server = app.listen(PORT, process.env.HOST || '0.0.0.0', () => {
  console.log(`TravelLedger ERP API listening on http://localhost:${server.address().port}`);
});
server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;
