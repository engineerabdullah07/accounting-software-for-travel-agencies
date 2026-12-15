import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { DatabaseSync } from 'node:sqlite';

const folder = mkdtempSync(join(tmpdir(), 'travel-bill-test-'));
const dbPath = join(folder, 'qa.sqlite');
let proc;
let db;
let baseUrl;
let token;

async function startServer() {
  proc = spawn(process.execPath, ['server/index.mjs'], {
    env: { ...process.env, PORT: '0', HOST: '127.0.0.1', DB_PATH: dbPath },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const result = await Promise.race([
    once(proc.stdout, 'data'),
    once(proc, 'exit').then(() => {
      throw new Error('Server exited before ready');
    }),
  ]);
  const port = result[0].toString().match(/localhost:(\d+)/)[1];
  baseUrl = `http://127.0.0.1:${port}`;
}

async function stopServer() {
  if (proc?.exitCode === null && !proc.signalCode) {
    const ended = once(proc, 'exit');
    proc.kill();
    await ended;
  }
}

async function api(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };
  const res = await fetch(baseUrl + path, { ...options, headers });
  const data = await res.json();
  return { status: res.status, data };
}

function assertTrialBalanceBalanced(label) {
  const rows = db.prepare('SELECT category, balance FROM accounts').all();
  let debits = 0;
  let credits = 0;
  for (const r of rows) {
    if (r.category === 'ASSET' || r.category === 'EXPENSE') debits += r.balance;
    else credits += r.balance;
  }
  assert.ok(
    Math.abs(debits - credits) < 0.005,
    `${label}: Trial Balance out of balance (Debits=${debits}, Credits=${credits}, diff=${debits - credits})`
  );
}

function accBalance(code) {
  return db.prepare('SELECT balance FROM accounts WHERE code = ?').get(code).balance;
}

function partyBalance(id) {
  return db.prepare('SELECT current_balance FROM parties WHERE id = ?').get(id).current_balance;
}

try {
  await startServer();
  db = new DatabaseSync(dbPath);

  const loginRes = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username: 'admin', password: 'Travel@2026' }),
  });
  assert.equal(loginRes.status, 200);
  token = loginRes.data.token;

  await test('Seeded database has balanced Trial Balance and seeded 5020 COGS account', () => {
    assertTrialBalanceBalanced('Initial seed');
    const cogs = db.prepare("SELECT * FROM accounts WHERE code = '5020'").get();
    assert.ok(cogs);
    assert.equal(cogs.category, 'EXPENSE');
    assert.equal(cogs.balance, 0);
  });

  await test('EXPENSE mode: full unpaid, partial paid (10k/4k), full paid, and totalAmount fallback keep GL & party ledger balanced', async () => {
    const supplierId = 'pty-s1';
    const startSupBal = partyBalance(supplierId);
    const startAp = accBalance('2010');
    const startCash = accBalance('1010');
    const startBank = accBalance('1030');
    const start5020 = accBalance('5020');
    const start6010 = accBalance('6010');

    // 1. Full unpaid EXPENSE bill (10,000)
    const unpaid = await api('/api/supplier-bills', {
      method: 'POST',
      body: JSON.stringify({
        supplierId,
        description: 'Unpaid COGS statement',
        amount: 10000,
        paidAmount: 0,
        billMode: 'EXPENSE',
        expenseAccountCode: '5020',
      }),
    });
    assert.equal(unpaid.status, 200);
    assert.equal(unpaid.data.bill.status, 'UNPAID');
    assert.equal(unpaid.data.bill.balanceDue, 10000);
    assert.equal(accBalance('5020'), start5020 + 10000);
    assert.equal(accBalance('2010'), startAp + 10000);
    assert.equal(partyBalance(supplierId), startSupBal + 10000);
    assertTrialBalanceBalanced('EXPENSE unpaid');

    // 2. Partial paid EXPENSE bill (10,000 total, 4,000 paid via 1010)
    const partial = await api('/api/supplier-bills', {
      method: 'POST',
      body: JSON.stringify({
        supplierId,
        description: 'Partial COGS statement',
        amount: 10000,
        paidAmount: 4000,
        billMode: 'EXPENSE',
        expenseAccountCode: '5020',
        paymentAccountCode: '1010',
      }),
    });
    assert.equal(partial.status, 200);
    assert.equal(partial.data.bill.status, 'PARTIAL');
    assert.equal(partial.data.bill.balanceDue, 6000);
    assert.equal(accBalance('5020'), start5020 + 20000);
    assert.equal(accBalance('1010'), startCash - 4000);
    assert.equal(accBalance('2010'), startAp + 16000);
    assert.equal(partyBalance(supplierId), startSupBal + 16000);
    const pvPartial = db
      .prepare('SELECT * FROM vouchers WHERE cheque_or_ref_no = ?')
      .get(partial.data.bill.billNumber);
    assert.ok(pvPartial);
    assert.equal(pvPartial.type, 'PV');
    assert.equal(pvPartial.approval_status, 'APPROVED');
    assert.equal(pvPartial.amount, 4000);
    assert.equal(pvPartial.debit_account_id, 'acc-2010');
    assert.equal(pvPartial.credit_account_id, 'acc-1010');
    assertTrialBalanceBalanced('EXPENSE partial 10k/4k');

    // 3. Full paid EXPENSE bill (5,000 via 1030 on 6010) using totalAmount fallback
    const fullPaid = await api('/api/supplier-bills', {
      method: 'POST',
      body: JSON.stringify({
        supplierId,
        description: 'Full paid utility bill',
        totalAmount: 5000,
        paidAmount: 5000,
        expenseAccountCode: '6010',
        paymentAccountCode: '1030',
      }),
    });
    assert.equal(fullPaid.status, 200);
    assert.equal(fullPaid.data.bill.status, 'PAID');
    assert.equal(fullPaid.data.bill.balanceDue, 0);
    assert.equal(accBalance('6010'), start6010 + 5000);
    assert.equal(accBalance('1030'), startBank - 5000);
    assert.equal(accBalance('2010'), startAp + 16000);
    assert.equal(partyBalance(supplierId), startSupBal + 16000);
    assertTrialBalanceBalanced('EXPENSE full paid');
  });

  await test('SETTLEMENT mode settles AP and supplier balance without re-debiting Expense', async () => {
    const supplierId = 'pty-s1';
    const startSupBal = partyBalance(supplierId);
    const startAp = accBalance('2010');
    const startBank = accBalance('1030');
    const start5020 = accBalance('5020');
    const start6010 = accBalance('6010');

    const settle = await api('/api/supplier-bills', {
      method: 'POST',
      body: JSON.stringify({
        supplierId,
        description: 'Fortnightly BSP settlement',
        amount: 6000,
        paidAmount: 4000,
        billMode: 'SETTLEMENT',
        paymentAccountCode: '1030',
      }),
    });
    assert.equal(settle.status, 200);
    assert.equal(settle.data.bill.billMode, 'SETTLEMENT');
    assert.equal(settle.data.bill.status, 'PAID');
    assert.equal(settle.data.bill.balanceDue, 0);
    assert.equal(accBalance('5020'), start5020);
    assert.equal(accBalance('6010'), start6010);
    assert.equal(accBalance('2010'), startAp - 4000);
    assert.equal(accBalance('1030'), startBank - 4000);
    assert.equal(partyBalance(supplierId), startSupBal - 4000);
    assertTrialBalanceBalanced('SETTLEMENT mode');
  });

  await test('Supplier bill validation rejects invalid inputs without partial DB writes', async () => {
    const beforeBills = db.prepare('SELECT COUNT(*) n FROM supplier_bills').get().n;
    const badPayloads = [
      { supplierId: 'pty-c1', amount: 1000, paidAmount: 0 }, // customer, not supplier
      { supplierId: 'pty-s1', amount: 0, paidAmount: 0 }, // zero amount
      { supplierId: 'pty-s1', amount: 1000, paidAmount: -10 }, // negative paid
      { supplierId: 'pty-s1', amount: 1000, paidAmount: 1500, paymentAccountCode: '1010' }, // paid > amount
      { supplierId: 'pty-s1', amount: 1000, paidAmount: 500 }, // missing payment account
      { supplierId: 'pty-s1', amount: 1000, paidAmount: 500, paymentAccountCode: '1100' }, // AR is not cash/bank
      { supplierId: 'pty-s1', amount: 1000, paidAmount: 0, expenseAccountCode: '1010' }, // asset is not expense
      { supplierId: 'pty-s1', amount: 1000, paidAmount: 0, billMode: 'SETTLEMENT', paymentAccountCode: '1010' }, // settlement needs paid > 0
    ];
    for (const body of badPayloads) {
      const res = await api('/api/supplier-bills', { method: 'POST', body: JSON.stringify(body) });
      assert.equal(res.status, 400, `Expected 400 for ${JSON.stringify(body)}, got ${res.status}`);
    }
    assert.equal(db.prepare('SELECT COUNT(*) n FROM supplier_bills').get().n, beforeBills);
    assertTrialBalanceBalanced('After rejected supplier bills');
  });

  await test('Party ledger running balance stays consistent with parties.current_balance across EXPENSE and SETTLEMENT bills', async () => {
    // 1. Create a clean supplier starting at 0 balance so there are no pre-existing seed discrepancies
    const newSupRes = await api('/api/parties', {
      method: 'POST',
      body: JSON.stringify({
        type: 'SUPPLIER',
        name: 'QA Clean Supplier',
        companyName: 'QA Air Consolidators',
        phone: '0300-9991112',
        openingBalance: 0,
      }),
    });
    assert.equal(newSupRes.status, 200);
    const cleanSupId = newSupRes.data.party.id;

    // Post partial EXPENSE bill (10,000 total, 4,000 paid -> 6,000 balance)
    const expRes = await api('/api/supplier-bills', {
      method: 'POST',
      body: JSON.stringify({
        supplierId: cleanSupId,
        description: 'QA partial expense bill',
        amount: 10000,
        paidAmount: 4000,
        billMode: 'EXPENSE',
        expenseAccountCode: '5020',
        paymentAccountCode: '1010',
      }),
    });
    assert.equal(expRes.status, 200);

    // Post SETTLEMENT bill (4,000 paid -> 2,000 remaining balance)
    const setRes = await api('/api/supplier-bills', {
      method: 'POST',
      body: JSON.stringify({
        supplierId: cleanSupId,
        description: 'QA settlement bill',
        amount: 6000,
        paidAmount: 4000,
        billMode: 'SETTLEMENT',
        paymentAccountCode: '1030',
      }),
    });
    assert.equal(setRes.status, 200);

    const boot = await api('/api/bootstrap?branchId=ALL');
    assert.equal(boot.status, 200);
    const { parties, salesInvoices, supplierBills, vouchers } = boot.data;

    const computeSupplierLedgerBal = (sup) => {
      let running = sup.openingBalance || 0;
      for (const inv of salesInvoices) {
        for (const it of inv.items) {
          if (it.supplierId === sup.id) running += it.costPrice;
        }
      }
      for (const b of supplierBills) {
        if (b.supplierId === sup.id && b.billMode !== 'SETTLEMENT') {
          running += b.amount;
        }
      }
      for (const v of vouchers) {
        if (v.approvalStatus === 'PENDING') continue;
        if (v.partyId === sup.id && ['PV', 'CPV', 'BPV', 'DN'].includes(v.type)) {
          running -= v.amount;
        }
      }
      return running;
    };

    const cleanSup = parties.find(p => p.id === cleanSupId);
    assert.ok(cleanSup);
    assert.equal(cleanSup.currentBalance, 2000);
    assert.equal(computeSupplierLedgerBal(cleanSup), cleanSup.currentBalance);
    assertTrialBalanceBalanced('Clean supplier EXPENSE + SETTLEMENT');
  });

  await test('POST /api/portal/book honors Idempotency-Key without creating duplicate bookings', async () => {
    const beforeCount = db.prepare('SELECT COUNT(*) n FROM bookings').get().n;
    const idemKey = 'test-idem-key-001';
    const payload = {
      customerName: 'Idem Test Guest',
      phone: '0300-7778889',
      adults: 2,
      children: 0,
      infants: 0,
      packageId: 'pkg-1',
    };
    const first = await api('/api/portal/book', {
      method: 'POST',
      headers: { 'Idempotency-Key': idemKey },
      body: JSON.stringify(payload),
    });
    const second = await api('/api/portal/book', {
      method: 'POST',
      headers: { 'Idempotency-Key': idemKey },
      body: JSON.stringify(payload),
    });
    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    assert.equal(second.data.bookingNumber, first.data.bookingNumber);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM bookings').get().n, beforeCount + 1);

    const third = await api('/api/portal/book', {
      method: 'POST',
      headers: { 'Idempotency-Key': 'test-idem-key-002' },
      body: JSON.stringify(payload),
    });
    assert.equal(third.status, 200);
    assert.notEqual(third.data.bookingNumber, first.data.bookingNumber);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM bookings').get().n, beforeCount + 2);
  });

  await test('POST /api/tickets/import inserts batch atomically and rolls back entirely on duplicate/invalid row', async () => {
    const startInvCount = db.prepare('SELECT COUNT(*) n FROM sales_invoices').get().n;
    const startCustBal = partyBalance('pty-c1');
    const startSupBal = partyBalance('pty-s1');

    const okImport = await api('/api/tickets/import', {
      method: 'POST',
      body: JSON.stringify({
        rows: [
          {
            date: '2026-12-10',
            pnr: 'EK11AA',
            ticketNo: '176-5550001111',
            paxName: 'MR TEST ONE',
            sector: 'LHE-DXB',
            costPrice: 100000,
            salePrice: 115000,
            customerId: 'pty-c1',
            supplierId: 'pty-s1',
          },
          {
            date: '2026-12-10',
            pnr: 'EK11BB',
            ticketNo: '176-5550002222',
            paxName: 'MS TEST TWO',
            sector: 'LHE-JED',
            costPrice: 80000,
            salePrice: 92000,
            customerId: 'pty-c1',
            supplierId: 'pty-s1',
          },
        ],
      }),
    });
    assert.equal(okImport.status, 200);
    assert.equal(okImport.data.importedCount, 2);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM sales_invoices').get().n, startInvCount + 2);
    assert.equal(partyBalance('pty-c1'), startCustBal + 207000);
    assert.equal(partyBalance('pty-s1'), startSupBal + 180000);
    assertTrialBalanceBalanced('After valid batch CSV import');

    // Now submit batch where row 1 is brand new and row 2 collides with 176-5550001111
    const midInvCount = db.prepare('SELECT COUNT(*) n FROM sales_invoices').get().n;
    const midCustBal = partyBalance('pty-c1');
    const midSupBal = partyBalance('pty-s1');
    const mid1100 = accBalance('1100');

    const failImport = await api('/api/tickets/import', {
      method: 'POST',
      body: JSON.stringify({
        rows: [
          {
            date: '2026-12-11',
            pnr: 'QR22CC',
            ticketNo: '157-9990003333',
            paxName: 'MR ROLLBACK CHECK',
            sector: 'ISB-DOH',
            costPrice: 50000,
            salePrice: 60000,
            customerId: 'pty-c1',
            supplierId: 'pty-s1',
          },
          {
            date: '2026-12-11',
            pnr: 'EK11AA',
            ticketNo: '176-5550001111',
            paxName: 'MR DUPLICATE',
            sector: 'LHE-DXB',
            costPrice: 100000,
            salePrice: 115000,
            customerId: 'pty-c1',
            supplierId: 'pty-s1',
          },
        ],
      }),
    });
    assert.equal(failImport.status, 400);
    assert.equal(failImport.data.rowNumber, 2);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM sales_invoices').get().n, midInvCount);
    assert.equal(partyBalance('pty-c1'), midCustBal);
    assert.equal(partyBalance('pty-s1'), midSupBal);
    assert.equal(accBalance('1100'), mid1100);
    assertTrialBalanceBalanced('After rolled-back CSV import');

    // Also verify empty/null/non-numeric costPrice or salePrice is rejected with 400 (not coerced to 0)
    for (const badPrice of ['', null, undefined, 'abc', -5, Number.NaN]) {
      const badRes = await api('/api/tickets/import', {
        method: 'POST',
        body: JSON.stringify({
          rows: [
            {
              date: '2026-12-11',
              pnr: 'QR22DD',
              ticketNo: '157-9990004444',
              paxName: 'MR BAD PRICE',
              sector: 'ISB-DOH',
              costPrice: badPrice,
              salePrice: 60000,
              customerId: 'pty-c1',
              supplierId: 'pty-s1',
            },
          ],
        }),
      });
      assert.equal(badRes.status, 400, `Expected 400 for costPrice=${String(badPrice)}`);
    }
    assert.equal(db.prepare('SELECT COUNT(*) n FROM sales_invoices').get().n, midInvCount);
    assertTrialBalanceBalanced('After rejected numeric CSV import');
  });
} finally {
  await stopServer();
  db?.close();
  rmSync(folder, { recursive: true, force: true });
}
