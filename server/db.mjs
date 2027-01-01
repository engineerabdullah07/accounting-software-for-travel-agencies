import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './auth.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, 'data');
const dbPath = process.env.DB_PATH || path.join(dataDir, 'travelledger.db');
const dbParentDir = path.dirname(dbPath);
if (!fs.existsSync(dbParentDir)) {
  fs.mkdirSync(dbParentDir, { recursive: true });
}

export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS branches (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      city TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      address TEXT DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL,
      branch_id TEXT,
      password_hash TEXT NOT NULL,
      permissions_json TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS agency_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      agency_name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      license_no TEXT NOT NULL,
      ntn TEXT DEFAULT '',
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      address TEXT NOT NULL,
      bank_details TEXT DEFAULT '',
      invoice_terms TEXT DEFAULT '',
      pin_code TEXT NOT NULL DEFAULT '1234',
      is_lock_enabled INTEGER NOT NULL DEFAULT 0,
      whatsapp_mode TEXT NOT NULL DEFAULT 'LINK',
      whatsapp_api_url TEXT DEFAULT '',
      whatsapp_api_token TEXT DEFAULT '',
      reminder_template TEXT DEFAULT '',
      office_start_time TEXT DEFAULT '09:30',
      office_end_time TEXT DEFAULT '18:30',
      weekly_off TEXT DEFAULT 'Sunday',
      customize_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      sub_category TEXT NOT NULL,
      branch_id TEXT,
      balance REAL NOT NULL DEFAULT 0,
      is_system INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS parties (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      segment TEXT NOT NULL DEFAULT 'B2C',
      name TEXT NOT NULL,
      company_name TEXT DEFAULT '',
      phone TEXT NOT NULL,
      email TEXT DEFAULT '',
      address TEXT DEFAULT '',
      cnic TEXT DEFAULT '',
      ntn TEXT DEFAULT '',
      credit_limit REAL NOT NULL DEFAULT 0,
      credit_days INTEGER NOT NULL DEFAULT 15,
      opening_balance REAL NOT NULL DEFAULT 0,
      opening_balance_type TEXT NOT NULL DEFAULT 'DR',
      current_balance REAL NOT NULL DEFAULT 0,
      branch_id TEXT NOT NULL DEFAULT 'br-ho',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS packages (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      duration_days INTEGER NOT NULL DEFAULT 14,
      price_adult REAL NOT NULL DEFAULT 0,
      price_child REAL NOT NULL DEFAULT 0,
      price_infant REAL NOT NULL DEFAULT 0,
      airline TEXT DEFAULT '',
      hotel_makkah TEXT DEFAULT '',
      hotel_madinah TEXT DEFAULT '',
      description TEXT DEFAULT '',
      show_online INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      booking_number TEXT NOT NULL UNIQUE,
      branch_id TEXT NOT NULL,
      customer_id TEXT,
      customer_name TEXT NOT NULL,
      customer_phone TEXT DEFAULT '',
      category TEXT NOT NULL,
      package_id TEXT,
      package_title TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'PENDING',
      source TEXT NOT NULL DEFAULT 'OFFICE',
      destination TEXT DEFAULT '',
      travel_date TEXT DEFAULT '',
      return_date TEXT DEFAULT '',
      airline TEXT DEFAULT '',
      flight_no TEXT DEFAULT '',
      pnr TEXT DEFAULT '',
      hotel_makkah TEXT DEFAULT '',
      hotel_madinah TEXT DEFAULT '',
      total_amount REAL NOT NULL DEFAULT 0,
      total_cost REAL NOT NULL DEFAULT 0,
      paid_amount REAL NOT NULL DEFAULT 0,
      balance_due REAL NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      idempotency_key TEXT,
      created_by TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pilgrims (
      id TEXT PRIMARY KEY,
      booking_id TEXT NOT NULL,
      branch_id TEXT NOT NULL,
      full_name TEXT NOT NULL,
      gender TEXT NOT NULL DEFAULT 'MALE',
      age_group TEXT NOT NULL DEFAULT 'ADULT',
      passport_no TEXT DEFAULT '',
      passport_expiry TEXT DEFAULT '',
      dob TEXT DEFAULT '',
      cnic TEXT DEFAULT '',
      mahram TEXT DEFAULT '',
      relation TEXT DEFAULT 'Self',
      visa_status TEXT NOT NULL DEFAULT 'NOT_APPLIED',
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS air_tickets (
      id TEXT PRIMARY KEY,
      ticket_ref TEXT NOT NULL UNIQUE,
      branch_id TEXT NOT NULL,
      booking_id TEXT,
      customer_id TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      supplier_id TEXT,
      supplier_name TEXT DEFAULT '',
      pnr TEXT NOT NULL,
      airline TEXT NOT NULL,
      airline_pnr TEXT DEFAULT '',
      gds TEXT DEFAULT 'SABRE',
      status TEXT NOT NULL DEFAULT 'ISSUED',
      issue_date TEXT NOT NULL,
      time_limit TEXT DEFAULT '',
      trip_type TEXT NOT NULL DEFAULT 'ROUND_TRIP',
      cabin TEXT NOT NULL DEFAULT 'ECONOMY',
      baggage TEXT DEFAULT '30 KG',
      fare_package TEXT DEFAULT 'VALUE',
      refund_policy TEXT DEFAULT 'Refundable with fee',
      refund_charges REAL NOT NULL DEFAULT 0,
      date_change_fee REAL NOT NULL DEFAULT 0,
      total_cost REAL NOT NULL DEFAULT 0,
      total_sale REAL NOT NULL DEFAULT 0,
      profit REAL NOT NULL DEFAULT 0,
      paid_amount REAL NOT NULL DEFAULT 0,
      balance_due REAL NOT NULL DEFAULT 0,
      segments_json TEXT NOT NULL DEFAULT '[]',
      passengers_json TEXT NOT NULL DEFAULT '[]',
      notes TEXT DEFAULT '',
      idempotency_key TEXT,
      created_by TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sales_invoices (
      id TEXT PRIMARY KEY,
      invoice_number TEXT NOT NULL UNIQUE,
      branch_id TEXT NOT NULL DEFAULT 'br-ho',
      booking_id TEXT,
      date TEXT NOT NULL,
      due_date TEXT NOT NULL,
      customer_id TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      payment_type TEXT NOT NULL DEFAULT 'CREDIT',
      deposit_account_id TEXT,
      items_json TEXT NOT NULL DEFAULT '[]',
      total_cost REAL NOT NULL DEFAULT 0,
      total_sale REAL NOT NULL DEFAULT 0,
      total_profit REAL NOT NULL DEFAULT 0,
      paid_amount REAL NOT NULL DEFAULT 0,
      balance_due REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'UNPAID',
      notes TEXT DEFAULT '',
      idempotency_key TEXT,
      created_by TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS supplier_bills (
      id TEXT PRIMARY KEY,
      bill_number TEXT NOT NULL UNIQUE,
      branch_id TEXT NOT NULL DEFAULT 'br-ho',
      date TEXT NOT NULL,
      due_date TEXT NOT NULL,
      supplier_id TEXT NOT NULL,
      supplier_name TEXT NOT NULL,
      description TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      paid_amount REAL NOT NULL DEFAULT 0,
      balance_due REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'UNPAID',
      bill_mode TEXT NOT NULL DEFAULT 'EXPENSE',
      expense_account_id TEXT DEFAULT '',
      payment_account_id TEXT DEFAULT '',
      created_by TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vouchers (
      id TEXT PRIMARY KEY,
      voucher_number TEXT NOT NULL UNIQUE,
      branch_id TEXT NOT NULL DEFAULT 'br-ho',
      booking_id TEXT,
      type TEXT NOT NULL,
      date TEXT NOT NULL,
      party_id TEXT,
      party_name TEXT DEFAULT '',
      debit_account_id TEXT NOT NULL,
      debit_account_name TEXT NOT NULL,
      credit_account_id TEXT NOT NULL,
      credit_account_name TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL DEFAULT 'CASH',
      cheque_or_ref_no TEXT DEFAULT '',
      narration TEXT DEFAULT '',
      approval_status TEXT NOT NULL DEFAULT 'APPROVED',
      approved_by TEXT DEFAULT '',
      approved_at TEXT DEFAULT '',
      created_by TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS leads (
      id TEXT PRIMARY KEY,
      branch_id TEXT NOT NULL DEFAULT 'br-ho',
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT DEFAULT '',
      source TEXT NOT NULL DEFAULT 'Walk-in',
      category TEXT NOT NULL DEFAULT 'UMRAH',
      stage TEXT NOT NULL DEFAULT 'NEW',
      temperature TEXT NOT NULL DEFAULT 'WARM',
      estimated_value REAL NOT NULL DEFAULT 0,
      next_follow_up TEXT DEFAULT '',
      assigned_to TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      activities_json TEXT NOT NULL DEFAULT '[]',
      converted_booking_id TEXT,
      converted_party_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS employees (
      id TEXT PRIMARY KEY,
      branch_id TEXT NOT NULL DEFAULT 'br-ho',
      full_name TEXT NOT NULL,
      designation TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT DEFAULT '',
      base_salary REAL NOT NULL DEFAULT 0,
      join_date TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id TEXT PRIMARY KEY,
      employee_id TEXT NOT NULL,
      branch_id TEXT NOT NULL DEFAULT 'br-ho',
      date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PRESENT',
      check_in TEXT DEFAULT '',
      check_out TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      UNIQUE(employee_id, date)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      branch_id TEXT DEFAULT 'ALL',
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link_tab TEXT DEFAULT 'dashboard',
      ref_id TEXT DEFAULT '',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id TEXT PRIMARY KEY,
      branch_id TEXT DEFAULT 'ALL',
      user_id TEXT DEFAULT '',
      username TEXT DEFAULT 'system',
      action TEXT NOT NULL,
      entity_type TEXT DEFAULT '',
      entity_id TEXT DEFAULT '',
      details TEXT DEFAULT '',
      ip_address TEXT DEFAULT '127.0.0.1',
      created_at TEXT NOT NULL
    );
  `);

  const bookingCols = db.prepare('PRAGMA table_info(bookings)').all().map(c => c.name);
  if (!bookingCols.includes('idempotency_key')) {
    db.exec('ALTER TABLE bookings ADD COLUMN idempotency_key TEXT');
  }
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_idempotency_key ON bookings(idempotency_key) WHERE idempotency_key IS NOT NULL');

  const settingsCols = db.prepare('PRAGMA table_info(agency_settings)').all().map(c => c.name);
  if (!settingsCols.includes('pin_hash')) {
    db.exec("ALTER TABLE agency_settings ADD COLUMN pin_hash TEXT DEFAULT ''");
  }
  const pinRow = db.prepare('SELECT pin_code, pin_hash FROM agency_settings WHERE id = 1').get();
  if (pinRow && !pinRow.pin_hash && pinRow.pin_code) {
    db.prepare("UPDATE agency_settings SET pin_hash = ?, pin_code = '' WHERE id = 1").run(hashPassword(String(pinRow.pin_code)));
  }

  const billCols = db.prepare('PRAGMA table_info(supplier_bills)').all().map(c => c.name);
  if (!billCols.includes('bill_mode')) {
    db.exec("ALTER TABLE supplier_bills ADD COLUMN bill_mode TEXT NOT NULL DEFAULT 'EXPENSE'");
  }
  if (!billCols.includes('expense_account_id')) {
    db.exec("ALTER TABLE supplier_bills ADD COLUMN expense_account_id TEXT DEFAULT ''");
  }
  if (!billCols.includes('payment_account_id')) {
    db.exec("ALTER TABLE supplier_bills ADD COLUMN payment_account_id TEXT DEFAULT ''");
  }
}
