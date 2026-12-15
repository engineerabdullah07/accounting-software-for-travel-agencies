// Run from the repository root with Node 24. Only use trusted local sources.
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';

const source = readFileSync('src/components/views/ReportsView.tsx', 'utf8').replace(/\r\n/g, '\n');
const startIdx = source.indexOf('const exportCurrentCsv');
const endIdx = source.indexOf('  return (\n    <div className="space-y-6');
assert.ok(startIdx !== -1 && endIdx > startIdx, 'Could not locate exportCurrentCsv in ReportsView.tsx');

const fn = source.slice(startIdx, endIdx);
const js = stripTypeScriptTypes(fn + '\nexportCurrentCsv()');
const row = {
  name: 'Agency, Ltd',
  id: 'a',
  status: 'DONE',
  code: '1',
  voucherNo: 'V1',
  employeeId: 'a',
  date: '2026-12-01',
  ticketRef: 'TR1',
  customerName: 'Test',
  passengerName: 'QA',
  visaStatus: 'ISSUED',
  stage: 'WON',
  estimatedValue: 200,
  fullName: 'Test',
  balance: 1,
  category: 'INCOME',
  debit: 20,
  credit: 10,
  bookingNumber: 'B1',
};
const inputs = {
  trialBalanceRows: [row],
  bookings: [row],
  pilgrims: [row],
  airTickets: [row],
  accountLedgerRows: [row],
  selectedAccId: 'a',
  accounts: [row],
  dayBookRows: [row],
  dayBookDate: row.date,
  revenues: [row],
  expenses: [],
  totalRevenue: 3,
  totalExpenses: 1,
  netProfit: 2,
  assets: [],
  liabilities: [],
  equities: [],
  totalAssets: 0,
  totalLiabilities: 0,
  totalEquity: 0,
  customers: [row],
  suppliers: [],
  leads: [row],
  attendance: [row],
  employees: [row],
};
const headers = {
  trial: 'Code',
  bkgProfit: 'Booking #',
  pilgrimList: 'Name',
  ticketSales: 'Ref',
  ledger: 'Account',
  daybook: 'Date',
  pl: 'Category',
  balanceSheet: 'Category',
  recvPay: 'Party type',
  bookingList: 'Booking #',
  pilgrimSummary: 'Visa status',
  b2bB2c: 'Client',
  leadsConv: 'Total leads',
  attReg: 'Date',
};

for (const [activeReport, h] of Object.entries(headers)) {
  let content;
  runInNewContext(js, {
    ...inputs,
    activeReport,
    Blob,
    URL: {
      createObjectURL(b) {
        content = b;
        return 'local';
      },
    },
    document: {
      createElement() {
        return { click() {} };
      },
    },
  });
  const csv = await content.text();
  assert.ok(csv.startsWith('"' + h + '",'), activeReport);
  assert.ok(csv.includes('\n'));
  assert.ok(!csv.startsWith('"Account","Balance"'));
  if (activeReport === 'pl') assert.ok(csv.includes('"Net profit","2"'));
  if (activeReport === 'daybook') assert.ok(csv.includes('"V1"'));
  if (activeReport === 'ledger') assert.ok(csv.includes('"Agency, Ltd"'));
}

console.log('14 export handlers produced the expected first header and data. Sample P&L, day book and ledger values passed.');
