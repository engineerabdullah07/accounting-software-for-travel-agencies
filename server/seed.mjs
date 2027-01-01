import { db } from './db.mjs';
import { hashPassword, ROLE_PRESETS } from './auth.mjs';

export function ensureSystemAccounts() {
  const existing5020 = db.prepare("SELECT id FROM accounts WHERE code = '5020'").get();
  if (!existing5020) {
    db.prepare(`
      INSERT INTO accounts (id, code, name, category, sub_category, branch_id, balance, is_system)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run('acc-5020', '5020', 'Ticket / Vendor Cost (COGS)', 'EXPENSE', 'Cost of Services', null, 0, 1);
  }
}

export function seedIfEmpty() {
  const userCount = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;
  if (userCount > 0) {
    ensureSystemAccounts();
    return;
  }

  const now = new Date().toISOString();
  const today = now.split('T')[0];

  // 1. Branches (Original TravelLedger Branches)
  const insertBranch = db.prepare(`
    INSERT INTO branches (id, code, name, city, phone, address, is_active, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const branches = [
    ['br-ho', 'HQ', 'Main Office (Lahore)', 'Lahore', '042-35710011', 'Office #1, Commercial Area, Gulberg III, Lahore', 1, now],
    ['br-isb', 'ISB', 'Islamabad Blue Area', 'Islamabad', '051-2800022', 'Jinnah Avenue, Blue Area, Islamabad', 1, now],
    ['br-khi', 'KHI', 'Karachi Clifton Desk', 'Karachi', '021-35840033', 'Block 4, Clifton, Karachi', 1, now],
  ];
  branches.forEach(b => insertBranch.run(...b));

  // 2. Users (Initial seed password: Travel@2026)
  const insertUser = db.prepare(`
    INSERT INTO users (id, username, full_name, role, branch_id, password_hash, permissions_json, is_active, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const demoPass = hashPassword('Travel@2026');
  const users = [
    ['usr-admin', 'admin', 'Abdullah', 'ADMIN', null, demoPass, JSON.stringify(ROLE_PRESETS.ADMIN), 1, now],
    ['usr-mgr', 'manager', 'Usman Tariq', 'MANAGER', 'br-ho', demoPass, JSON.stringify(ROLE_PRESETS.MANAGER), 1, now],
    ['usr-acc', 'accountant', 'Saad Malik', 'ACCOUNTANT', null, demoPass, JSON.stringify(ROLE_PRESETS.ACCOUNTANT), 1, now],
    ['usr-bkg', 'booking', 'Zainab Noor', 'BOOKING_STAFF', 'br-isb', demoPass, JSON.stringify(ROLE_PRESETS.BOOKING_STAFF), 1, now],
    ['usr-stf', 'staff', 'Kamran Ali', 'OFFICE_STAFF', 'br-khi', demoPass, JSON.stringify(ROLE_PRESETS.OFFICE_STAFF), 1, now],
    ['usr-view', 'viewer', 'Audit Reviewer', 'VIEW_ONLY', null, demoPass, JSON.stringify(ROLE_PRESETS.VIEW_ONLY), 1, now],
  ];
  users.forEach(u => insertUser.run(...u));

  // 3. Agency Settings (Original TravelLedger ERP Brand)
  db.prepare(`
    INSERT INTO agency_settings (
      id, agency_name, tagline, license_no, ntn, phone, email, address,
      bank_details, invoice_terms, pin_code, pin_hash, is_lock_enabled, whatsapp_mode,
      reminder_template, office_start_time, office_end_time, weekly_off, customize_json
    ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'My Travel Agency',
    'Complete Travel & Tourism Accounting',
    'IATA-LIC-001',
    'NTN-4491028-4',
    '+92 300 0000000',
    'accounts@travelagency.com',
    'Office #1, Commercial Area, Gulberg III, Lahore',
    'Meezan Bank Ltd · A/C: 0214-0105948210 · IBAN: PK88MEZN0002140105948210',
    '1. Tickets once issued are subject to airline fare & refund rules. 2. Visa approval is solely at Embassy discretion. 3. Please settle credit balances before due date.',
    '',
    hashPassword('1234'),
    0,
    'LINK',
    'Hello {name}, friendly reminder regarding your pending balance of {amount} for {ref}. Please arrange settlement before the due date. Thank you!',
    '09:30',
    '18:30',
    'Sunday',
    JSON.stringify({
      modules: {
        bookings: true,
        pilgrims: true,
        tickets: true,
        packages: true,
        leads: true,
        followups: true,
        reminders: true,
        hr: true,
      },
      dashboardWidgets: {
        chart: true,
        visaStats: true,
        departures: true,
        approvals: true,
        followups: true,
        onHoldTickets: true,
      },
    })
  );

  // 4. Chart of Accounts
  const insertAcc = db.prepare(`
    INSERT INTO accounts (id, code, name, category, sub_category, branch_id, balance, is_system)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const accounts = [
    ['acc-1010', '1010', 'Cash in Hand (Main Safe Vault)', 'ASSET', 'Cash & Cash Equivalents', 'br-ho', 385000, 1],
    ['acc-1015', '1015', 'Cash in Hand (Islamabad Desk)', 'ASSET', 'Cash & Cash Equivalents', 'br-isb', 145000, 1],
    ['acc-1018', '1018', 'Cash in Hand (Karachi Desk)', 'ASSET', 'Cash & Cash Equivalents', 'br-khi', 210000, 1],
    ['acc-1020', '1020', 'Petty Cash (Front Counter)', 'ASSET', 'Cash & Cash Equivalents', 'br-ho', 35000, 1],
    ['acc-1030', '1030', 'Meezan Bank (Current A/c)', 'ASSET', 'Bank Accounts', null, 1840000, 1],
    ['acc-1035', '1035', 'HBL Operating Account', 'ASSET', 'Bank Accounts', null, 950000, 1],
    ['acc-1040', '1040', 'Standard Chartered USD A/c', 'ASSET', 'Bank Accounts', null, 620000, 1],
    ['acc-1100', '1100', 'Accounts Receivable (Clients Control)', 'ASSET', 'Receivables', null, 1345000, 1],
    ['acc-1200', '1200', 'Airline Security Deposits / IATA Float', 'ASSET', 'Prepayments & Deposits', null, 800000, 1],
    ['acc-1300', '1300', 'Office Furniture & IT Equipment', 'ASSET', 'Fixed Assets', null, 450000, 1],

    ['acc-2010', '2010', 'Accounts Payable (Airlines / IATA / Consolidators)', 'LIABILITY', 'Payables', null, 1290000, 1],
    ['acc-2020', '2020', 'Accounts Payable (Makkah & Madinah Hotels)', 'LIABILITY', 'Payables', null, 610000, 1],
    ['acc-2030', '2030', 'Accounts Payable (Visa & Moafa Agents)', 'LIABILITY', 'Payables', null, 245000, 1],
    ['acc-2100', '2100', 'Client Advance Deposits', 'LIABILITY', 'Current Liabilities', null, 220000, 1],
    ['acc-2200', '2200', 'Accrued Staff Salaries', 'LIABILITY', 'Current Liabilities', null, 165000, 1],

    ['acc-3010', '3010', 'Proprietor / Partner Capital', 'EQUITY', 'Equity', null, 2500000, 1],
    ['acc-3020', '3020', 'Retained Earnings', 'EQUITY', 'Equity', null, 783000, 1],

    ['acc-4010', '4010', 'Air Ticket Sales & Commission Revenue', 'INCOME', 'Travel Operating Revenue', null, 610000, 1],
    ['acc-4020', '4020', 'Hotel Booking Markup Margin', 'INCOME', 'Travel Operating Revenue', null, 245000, 1],
    ['acc-4030', '4030', 'Umrah & Hajj Packages Profit', 'INCOME', 'Travel Operating Revenue', null, 480000, 1],
    ['acc-4040', '4040', 'Visa Processing & Service Fees', 'INCOME', 'Travel Operating Revenue', null, 195000, 1],
    ['acc-4050', '4050', 'Ticket Refund & Date Change Charges', 'INCOME', 'Travel Operating Revenue', null, 65000, 1],

    ['acc-5020', '5020', 'Ticket / Vendor Cost (COGS)', 'EXPENSE', 'Cost of Services', null, 0, 1],

    ['acc-6010', '6010', 'Office Rent & Utilities', 'EXPENSE', 'Operating Expenses', null, 195000, 1],
    ['acc-6020', '6020', 'Staff Salaries & Incentives', 'EXPENSE', 'Operating Expenses', null, 345000, 1],
    ['acc-6030', '6030', 'Internet, Phone & GDS Subscriptions', 'EXPENSE', 'Operating Expenses', null, 42000, 1],
    ['acc-6040', '6040', 'Bank Charges & Transfer Fees', 'EXPENSE', 'Financial Expenses', null, 18000, 1],
    ['acc-6050', '6050', 'Hospitality, Tea & Office Maintenance', 'EXPENSE', 'Office Expenses', null, 28000, 1],
  ];
  accounts.forEach(a => insertAcc.run(...a));

  // 5. Parties (B2C, B2B, Suppliers — from TravelLedger's original parties + 1 B2C)
  const insertParty = db.prepare(`
    INSERT INTO parties (id, type, segment, name, company_name, phone, email, address, cnic, ntn, credit_limit, credit_days, opening_balance, opening_balance_type, current_balance, branch_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const parties = [
    ['pty-c1', 'CUSTOMER', 'B2B', 'Al-Baraka Logistics Ltd', 'Al-Baraka Group', '0300-8491029', 'accounts@albaraka.com', 'Gulberg III, Lahore', '35202-1192019-1', 'NTN-882910', 500000, 30, 0, 'DR', 345000, 'br-ho', now],
    ['pty-c2', 'CUSTOMER', 'B2C', 'Dr. Zeeshan Akhtar', 'Private Individual', '0321-4492019', 'dr.zeeshan@gmail.com', 'DHA Phase 5, Lahore', '35201-8839201-3', '', 200000, 15, 0, 'DR', 195000, 'br-isb', now],
    ['pty-c3', 'CUSTOMER', 'B2B', 'Falcon Sub-Agency (Haji Naeem)', 'Falcon Travel & Tours', '0333-8910294', 'falcon.tours@yahoo.com', 'Mall Road, Rawalpindi', '37405-7738291-5', 'NTN-449012', 600000, 7, 0, 'DR', 685000, 'br-ho', now],
    ['pty-c4', 'CUSTOMER', 'B2C', 'Mrs. Nadia Waqar', 'Family Umrah Group', '0345-2219044', 'nadia.waqar@gmail.com', 'Clifton Block 4, Karachi', '42201-5529104-2', '', 150000, 10, 0, 'DR', 120000, 'br-khi', now],
    ['pty-s1', 'SUPPLIER', 'SUPPLIER', 'IATA BSP Clearing Center', 'IATA Pakistan Billing', '021-35849201', 'bsppk@iata.org', 'IATA Karachi Hub', '', 'NTN-100291', 0, 15, 0, 'CR', 680000, 'br-ho', now],
    ['pty-s2', 'SUPPLIER', 'SUPPLIER', 'Fly365 Global Consolidators', 'Fly365 Ticketing Ltd', '042-35718900', 'billing@fly365.com', 'Davis Road, Lahore', '', 'NTN-200391', 0, 15, 0, 'CR', 310000, 'br-ho', now],
    ['pty-s3', 'SUPPLIER', 'SUPPLIER', 'Hotelbeds & Direct Hotels Makkah', 'Hotelbeds Saudi Bedbank', '0300-5554400', 'makkah@hotelbeds.com', 'Clock Tower, Makkah', '', '', 0, 30, 0, 'CR', 610000, 'br-ho', now],
    ['pty-s4', 'SUPPLIER', 'SUPPLIER', 'Al-Moafa Visa Consultancy Hub', 'Moafa Drop Box Services', '0301-9920194', 'visas@moafa.com', 'Blue Area, Islamabad', '', '', 0, 15, 0, 'CR', 245000, 'br-ho', now],
  ];
  parties.forEach(p => insertParty.run(...p));

  // 6. Packages
  const insertPkg = db.prepare(`
    INSERT INTO packages (id, title, category, duration_days, price_adult, price_child, price_infant, airline, hotel_makkah, hotel_madinah, description, show_online, is_active, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const packages = [
    ['pkg-1', '14 Days Economy Umrah Package (Direct Saudi)', 'UMRAH', 14, 245000, 205000, 75000, 'Saudia (SV)', 'Kiswah Towers (Shuttle)', 'Dar Al Eiman Al Noor', 'Includes Umrah Visa, Return Direct Flight, Makkah & Madinah Hotels, and AC Bus Transport.', 1, 1, now],
    ['pkg-2', '10 Days 5-Star Executive Umrah Package', 'UMRAH', 10, 445000, 365000, 95000, 'Emirates (EK)', 'Swissotel Makkah (Haram View)', 'Oberoi Madinah', '5-Star Haram-front hotels with daily buffet breakfast, private GMC transport & Umrah Visa.', 1, 1, now],
    ['pkg-3', 'Dubai 5 Days Family Tour + 30D Visa', 'TOUR', 5, 185000, 145000, 45000, 'Flydubai (FZ)', 'Rove Downtown Dubai', 'N/A', '30 Days UAE Tourist Visa, Return Air Ticket, 4-Star Hotel, Desert Safari & City Tour.', 1, 1, now],
    ['pkg-4', 'UK / Schengen Visit Visa File Processing', 'VISA', 15, 65000, 45000, 25000, 'Flexible', 'Hotel Reservation Included', 'N/A', 'Complete embassy file preparation, cover letter, travel insurance, flight & hotel reservations.', 1, 1, now],
  ];
  packages.forEach(pk => insertPkg.run(...pk));

  // 7. Bookings + Pilgrims
  const insertBooking = db.prepare(`
    INSERT INTO bookings (id, booking_number, branch_id, customer_id, customer_name, customer_phone, category, package_id, package_title, status, source, destination, travel_date, return_date, airline, flight_no, pnr, hotel_makkah, hotel_madinah, total_amount, total_cost, paid_amount, balance_due, notes, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const bookings = [
    ['bkg-1', 'BKG-2026-101', 'br-isb', 'pty-c2', 'Dr. Zeeshan Akhtar', '0321-4492019', 'UMRAH', 'pkg-2', '10 Days 5-Star Executive Umrah Package', 'CONFIRMED', 'OFFICE', 'Jeddah / Makkah / Madinah', '2026-12-18', '2026-12-28', 'Emirates (EK)', 'EK-625', 'EK77UM', 'Swissotel Makkah', 'Oberoi Madinah', 890000, 760000, 695000, 195000, 'Wheelchair request for mother', 'booking', now],
    ['bkg-2', 'BKG-2026-102', 'br-khi', 'pty-c4', 'Mrs. Nadia Waqar', '0345-2219044', 'UMRAH', 'pkg-1', '14 Days Economy Umrah Package (Direct Saudi)', 'CONFIRMED', 'ONLINE', 'Jeddah / Makkah / Madinah', '2026-12-22', '2027-01-05', 'Saudia (SV)', 'SV-701', 'SV44KM', 'Kiswah Towers', 'Dar Al Eiman', 490000, 420000, 370000, 120000, 'Online family booking (2 adults)', 'online-portal', now],
    ['bkg-3', 'BKG-2026-103', 'br-ho', 'pty-c3', 'Falcon Sub-Agency (Haji Naeem)', '0333-8910294', 'UMRAH', 'pkg-1', '14 Days Economy Umrah Package (Direct Saudi)', 'PENDING', 'OFFICE', 'Jeddah', '2026-12-29', '2027-01-12', 'Saudia (SV)', 'SV-705', 'SV91FL', 'Kiswah Towers', 'Dar Al Eiman', 735000, 645000, 50000, 685000, 'B2B sub-agent group of 3 pax', 'manager', now],
  ];
  bookings.forEach(b => insertBooking.run(...b));

  const insertPilgrim = db.prepare(`
    INSERT INTO pilgrims (id, booking_id, branch_id, full_name, gender, age_group, passport_no, passport_expiry, dob, cnic, mahram, relation, visa_status, notes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const pilgrims = [
    ['pil-1', 'bkg-1', 'br-isb', 'ZEESHAN AKHTAR DR', 'MALE', 'ADULT', 'AB9482910', '2030-05-14', '1983-04-12', '35201-8839201-3', 'Self', 'Self', 'ISSUED', 'Mofa # 9918273', now],
    ['pil-2', 'bkg-1', 'br-isb', 'ZAHIDA AKHTAR MRS', 'FEMALE', 'ADULT', 'AB9482911', '2029-11-20', '1957-08-03', '35201-4429102-8', 'ZEESHAN AKHTAR DR', 'Mother', 'ISSUED', 'Wheelchair confirmed', now],
    ['pil-3', 'bkg-2', 'br-khi', 'NADIA WAQAR MRS', 'FEMALE', 'ADULT', 'CD7729104', '2031-01-18', '1979-02-19', '42201-5529104-2', 'WAQAR AHMED MR', 'Wife', 'APPLIED', 'Biometrics completed', now],
    ['pil-4', 'bkg-2', 'br-khi', 'WAQAR AHMED MR', 'MALE', 'ADULT', 'CD7729105', '2031-01-18', '1975-09-25', '42201-5529103-1', 'Self', 'Husband', 'APPLIED', 'Submitted to E-Umrah', now],
    ['pil-5', 'bkg-3', 'br-ho', 'ABDUL REHMAN HAJI', 'MALE', 'ADULT', 'EF1192837', '2028-07-09', '1968-11-11', '37405-1192837-9', 'Self', 'Self', 'NOT_APPLIED', 'Awaiting passport scan', now],
  ];
  pilgrims.forEach(pl => insertPilgrim.run(...pl));

  // 8. Air Tickets
  const insertTicket = db.prepare(`
    INSERT INTO air_tickets (id, ticket_ref, branch_id, booking_id, customer_id, customer_name, supplier_id, supplier_name, pnr, airline, airline_pnr, gds, status, issue_date, time_limit, trip_type, cabin, baggage, fare_package, refund_policy, refund_charges, date_change_fee, total_cost, total_sale, profit, paid_amount, balance_due, segments_json, passengers_json, notes, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const tickets = [
    [
      'tkt-1', 'TKT-2026-401', 'br-ho', null, 'pty-c1', 'Al-Baraka Logistics Ltd', 'pty-s1', 'IATA BSP Clearing Center',
      'EK89QP', 'Emirates (EK)', 'E89QPL', 'SABRE', 'ISSUED', '2026-11-18', '', 'ROUND_TRIP', 'BUSINESS', '40 KG', 'FLEX',
      'Refundable with AED 450 fee', 34000, 18000, 420000, 465000, 45000, 120000, 345000,
      JSON.stringify([
        { from: 'LHE', to: 'DXB', flight: 'EK625', date: '2026-12-10', dep: '09:40', arr: '12:15', rbd: 'J' },
        { from: 'DXB', to: 'LHR', flight: 'EK003', date: '2026-12-10', dep: '14:30', arr: '18:20', rbd: 'J' },
      ]),
      JSON.stringify([
        { name: 'MR TARIQ / MANSOOR', type: 'ADT', passport: 'PK9910284', eticket: '176-2948192034', fare: 340000, tax: 80000, cost: 420000, sell: 465000 },
      ]),
      'Corporate Executive Return Ticket', 'admin', now,
    ],
    [
      'tkt-2', 'TKT-2026-402', 'br-isb', 'bkg-1', 'pty-c2', 'Dr. Zeeshan Akhtar', 'pty-s2', 'Fly365 Global Consolidators',
      'SV66HT', 'Saudia (SV)', 'SV6610', 'AMADEUS', 'ON_HOLD', today, `${today} 23:00`, 'ROUND_TRIP', 'ECONOMY', '23 KG x 2', 'VALUE',
      'Date change free 72h prior', 22000, 12000, 178000, 196000, 18000, 0, 196000,
      JSON.stringify([
        { from: 'ISB', to: 'JED', flight: 'SV723', date: '2026-12-18', dep: '04:15', arr: '08:05', rbd: 'K' },
        { from: 'MED', to: 'ISB', flight: 'SV726', date: '2026-12-28', dep: '16:10', arr: '23:15', rbd: 'K' },
      ]),
      JSON.stringify([
        { name: 'MR ZEESHAN AKHTAR', type: 'ADT', passport: 'AB9482910', eticket: 'HOLD', fare: 132000, tax: 46000, cost: 178000, sell: 196000 },
      ]),
      'Urgent Time Limit tonight 11:00 PM', 'booking', now,
    ],
  ];
  tickets.forEach(t => insertTicket.run(...t));

  // 9. Sales Invoices
  const insertInv = db.prepare(`
    INSERT INTO sales_invoices (id, invoice_number, branch_id, booking_id, date, due_date, customer_id, customer_name, payment_type, deposit_account_id, items_json, total_cost, total_sale, total_profit, paid_amount, balance_due, status, notes, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertInv.run(
    'inv-101', 'INV-2026-101', 'br-ho', null, '2026-11-18', '2026-12-18', 'pty-c1', 'Al-Baraka Logistics Ltd', 'CREDIT', 'acc-1030',
    JSON.stringify([{ id: 'item-1', serviceType: 'AIR_TICKET', description: 'Emirates Business Return (LHE-DXB-LHR)', pnr: 'EK89QP', ticketNumber: '176-2948192034', passengerName: 'MR TARIQ / MANSOOR', sector: 'LHE-DXB-LHR-LHE', travelDate: '2026-12-10', supplierId: 'pty-s1', costPrice: 420000, salePrice: 465000, margin: 45000 }]),
    420000, 465000, 45000, 120000, 345000, 'PARTIAL', 'Corporate credit billing', 'admin', now
  );
  insertInv.run(
    'inv-102', 'INV-2026-102', 'br-isb', 'bkg-1', '2026-11-24', '2026-12-10', 'pty-c2', 'Dr. Zeeshan Akhtar', 'BANK', 'acc-1030',
    JSON.stringify([{ id: 'item-2', serviceType: 'UMRAH_HAJJ', description: '5-Star Executive Umrah Package (2 Pax)', pnr: 'EK77UM', passengerName: 'ZEESHAN AKHTAR + 1', sector: 'ISB-JED-MED-ISB', travelDate: '2026-12-18', supplierId: 'pty-s3', costPrice: 760000, salePrice: 890000, margin: 130000 }]),
    760000, 890000, 130000, 695000, 195000, 'PARTIAL', 'Balance due before departure', 'booking', now
  );

  // 10. Supplier Bills
  const insertBill = db.prepare(`
    INSERT INTO supplier_bills (id, bill_number, branch_id, date, due_date, supplier_id, supplier_name, description, amount, paid_amount, balance_due, status, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertBill.run('bill-1', 'BILL-2026-501', 'br-ho', '2026-11-20', '2026-12-05', 'pty-s1', 'IATA BSP Clearing Center', 'Fortnightly BSP Ticketing Settlement', 680000, 0, 680000, 'UNPAID', 'accountant', now);
  insertBill.run('bill-2', 'BILL-2026-502', 'br-ho', '2026-11-22', '2026-12-15', 'pty-s3', 'Hotelbeds & Direct Hotels Makkah', 'December Umrah Hotel Allotment', 610000, 0, 610000, 'UNPAID', 'accountant', now);

  // 11. Vouchers (Including APPROVED & PENDING approval items)
  const insertVch = db.prepare(`
    INSERT INTO vouchers (id, voucher_number, branch_id, booking_id, type, date, party_id, party_name, debit_account_id, debit_account_name, credit_account_id, credit_account_name, amount, payment_method, cheque_or_ref_no, narration, approval_status, approved_by, approved_at, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertVch.run('vch-1', 'RV-2026-001', 'br-ho', null, 'RV', '2026-11-19', 'pty-c1', 'Al-Baraka Logistics Ltd', 'acc-1030', 'Meezan Bank (Current A/c)', 'acc-1100', 'Accounts Receivable (Clients Control)', 120000, 'BANK_TRANSFER', 'IBFT-992018', 'Part payment against INV-2026-101', 'APPROVED', 'admin', now, 'accountant', now);
  insertVch.run('vch-2', 'RV-2026-002', 'br-isb', 'bkg-1', 'RV', '2026-11-25', 'pty-c2', 'Dr. Zeeshan Akhtar', 'acc-1030', 'Meezan Bank (Current A/c)', 'acc-1100', 'Accounts Receivable (Clients Control)', 695000, 'BANK_TRANSFER', 'MZN-881209', 'Advance for 5-Star Umrah BKG-2026-101', 'APPROVED', 'admin', now, 'booking', now);
  insertVch.run('vch-3', 'PV-2026-001', 'br-ho', null, 'PV', '2026-11-28', 'pty-s2', 'Fly365 Global Consolidators', 'acc-2010', 'Accounts Payable (Airlines / IATA / Consolidators)', 'acc-1035', 'HBL Operating Account', 150000, 'CHEQUE', 'CHQ-441029', 'Partial settlement to Fly365 Consolidators', 'PENDING', '', '', 'staff', now);
  insertVch.run('vch-4', 'PV-2026-002', 'br-ho', null, 'PV', today, null, 'Office Rent (Gulberg)', 'acc-6010', 'Office Rent & Utilities', 'acc-1010', 'Cash in Hand (Main Safe Vault)', 75000, 'CASH', 'RENT-DEC', 'December Main Office Rent', 'PENDING', '', '', 'accountant', now);

  // 12. CRM Leads
  const insertLead = db.prepare(`
    INSERT INTO leads (id, branch_id, name, phone, email, source, category, stage, temperature, estimated_value, next_follow_up, assigned_to, notes, activities_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const leads = [
    ['ld-1', 'br-ho', 'Haji Muhammad Ilyas (Family of 6)', '0300-4119283', '', 'WhatsApp', 'UMRAH', 'QUOTED', 'HOT', 1470000, today, 'Zainab Noor', 'Quoted 14D Economy Direct package for January', JSON.stringify([{ date: today, note: 'Sent Umrah quote PDF on WhatsApp', by: 'Zainab Noor' }]), now],
    ['ld-2', 'br-isb', 'Engr. Suleman Raza', '0322-9102938', 'suleman@eng.pk', 'Instagram', 'TOUR', 'FOLLOW_UP', 'WARM', 555000, today, 'Zainab Noor', 'Dubai 5D tour for 3 adults', JSON.stringify([{ date: today, note: 'Asked to call back after 4 PM', by: 'Zainab Noor' }]), now],
    ['ld-3', 'br-khi', 'Crescent Textile Corporate', '0331-8291029', '', 'Referral', 'AIR_TICKET', 'NEW', 'HOT', 420000, today, 'Kamran Ali', 'Needs 4 Karachi-London return tickets', JSON.stringify([]), now],
    ['ld-4', 'br-ho', 'Chaudhry Aslam', '0301-7728192', '', 'Walk-in', 'VISA', 'CONTACTED', 'COLD', 130000, '2026-12-06', 'Usman Tariq', 'UK Visit Visa inquiry for 2 applicants', JSON.stringify([]), now],
  ];
  leads.forEach(l => insertLead.run(...l));

  // 13. Employees & Attendance
  const insertEmp = db.prepare(`
    INSERT INTO employees (id, branch_id, full_name, designation, phone, email, base_salary, join_date, is_active, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const employees = [
    ['emp-1', 'br-ho', 'Usman Tariq', 'Branch Manager', '0300-1112233', 'usman@travelagency.com', 120000, '2024-01-15', 1, now],
    ['emp-2', 'br-ho', 'Saad Malik', 'Senior Accountant', '0321-2223344', 'saad@travelagency.com', 95000, '2024-03-01', 1, now],
    ['emp-3', 'br-isb', 'Zainab Noor', 'Umrah & Ticketing Executive', '0333-3334455', 'zainab@travelagency.com', 75000, '2025-02-10', 1, now],
    ['emp-4', 'br-khi', 'Kamran Ali', 'Visa & Sales Officer', '0345-4445566', 'kamran@travelagency.com', 65000, '2025-06-01', 1, now],
  ];
  employees.forEach(e => insertEmp.run(...e));

  const insertAtt = db.prepare(`
    INSERT INTO attendance (id, employee_id, branch_id, date, status, check_in, check_out, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertAtt.run('att-1', 'emp-1', 'br-ho', today, 'PRESENT', '09:22', '', 'On time');
  insertAtt.run('att-2', 'emp-2', 'br-ho', today, 'PRESENT', '09:28', '', '');
  insertAtt.run('att-3', 'emp-3', 'br-isb', today, 'LATE', '09:52', '', 'Traffic delay');
  insertAtt.run('att-4', 'emp-4', 'br-khi', today, 'PRESENT', '09:30', '', '');

  // 14. Notifications & Activity Logs
  const insertNotif = db.prepare(`
    INSERT INTO notifications (id, branch_id, type, title, message, link_tab, ref_id, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertNotif.run('ntf-1', 'br-khi', 'ONLINE_BOOKING', 'New Online Umrah Booking', 'Mrs. Nadia Waqar submitted BKG-2026-102 via Online Portal.', 'bookings', 'bkg-2', 0, now);
  insertNotif.run('ntf-2', 'br-ho', 'APPROVAL', '2 Vouchers Awaiting Approval', 'PV-2026-001 & PV-2026-002 require manager/accountant approval.', 'vouchers', 'vch-3', 0, now);
  insertNotif.run('ntf-3', 'br-isb', 'PNR_HOLD', 'On-Hold PNR Time Limit', 'PNR SV66HT (Dr. Zeeshan Akhtar) expires tonight at 23:00.', 'tickets', 'tkt-2', 0, now);

  db.prepare(`
    INSERT INTO activity_logs (id, branch_id, user_id, username, action, entity_type, entity_id, details, ip_address, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run('log-1', 'ALL', 'usr-admin', 'admin', 'SYSTEM_SEED', 'SYSTEM', 'init', 'Initialized TravelLedger ERP SQLite workspace', '127.0.0.1', now);
}
