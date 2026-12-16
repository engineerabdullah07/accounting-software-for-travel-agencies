import crypto from 'node:crypto';

const RAW_SECRET = (process.env.TRAVELLEDGER_SECRET || '').trim();
if (process.env.NODE_ENV === 'production' && RAW_SECRET.length < 24) {
  throw new Error('FATAL: TRAVELLEDGER_SECRET must be configured (>= 24 chars) in production.');
}
const TOKEN_SECRET = RAW_SECRET || 'travelledger-erp-cream-gold-secret-2026';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

export function signToken(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(
    JSON.stringify({
      ...payload,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  try {
    const parsedHeader = JSON.parse(Buffer.from(header, 'base64url').toString('utf8'));
    if (!parsedHeader || parsedHeader.alg !== 'HS256') return null;
  } catch {
    return null;
  }
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(`${header}.${body}`).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (parsed.exp && parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export const ROLE_PRESETS = {
  ADMIN: {
    see: true,
    addEdit: true,
    delete: true,
    approve: true,
    accountsReports: true,
    paySalary: true,
    sendReminders: true,
    settings: true,
  },
  MANAGER: {
    see: true,
    addEdit: true,
    delete: false,
    approve: true,
    accountsReports: true,
    paySalary: true,
    sendReminders: true,
    settings: false,
  },
  ACCOUNTANT: {
    see: true,
    addEdit: true,
    delete: false,
    approve: true,
    accountsReports: true,
    paySalary: true,
    sendReminders: true,
    settings: false,
  },
  BOOKING_STAFF: {
    see: true,
    addEdit: true,
    delete: false,
    approve: false,
    accountsReports: false,
    paySalary: false,
    sendReminders: true,
    settings: false,
  },
  OFFICE_STAFF: {
    see: true,
    addEdit: true,
    delete: false,
    approve: false,
    accountsReports: false,
    paySalary: false,
    sendReminders: false,
    settings: false,
  },
  VIEW_ONLY: {
    see: true,
    addEdit: false,
    delete: false,
    approve: false,
    accountsReports: true,
    paySalary: false,
    sendReminders: false,
    settings: false,
  },
};
