import React, { useState } from 'react';
import { useAccounting } from '../../context/AccountingContext';
import {
  Scale,
  TrendingUp,
  FileSpreadsheet,
  Calendar,
  Printer,
  CheckCircle2,
  AlertCircle,
  Download,
  Briefcase,
  UserCheck,
  Plane,
  Users,
  Target,
  CalendarCheck,
} from 'lucide-react';

type ReportId =
  | 'ledger'
  | 'trial'
  | 'pl'
  | 'balanceSheet'
  | 'recvPay'
  | 'daybook'
  | 'bkgProfit'
  | 'pilgrimSummary'
  | 'pilgrimList'
  | 'bookingList'
  | 'ticketSales'
  | 'b2bB2c'
  | 'leadsConv'
  | 'attReg';

export const ReportsView: React.FC = () => {
  const {
    accounts,
    parties,
    bookings,
    pilgrims,
    airTickets,
    leads,
    employees,
    attendance,
    getDayBook,
    getAccountLedger,
    formatMoney,
  } = useAccounting();

  const [activeReport, setActiveReport] = useState<ReportId>('trial');
  const [dayBookDate, setDayBookDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [selectedAccId, setSelectedAccId] = useState<string>(accounts[0]?.id || '');

  // Accounts Calculations
  const trialBalanceRows = accounts.map(acc => ({
    ...acc,
    debit: acc.category === 'ASSET' || acc.category === 'EXPENSE' ? acc.balance : 0,
    credit: acc.category === 'ASSET' || acc.category === 'EXPENSE' ? 0 : acc.balance,
  }));
  const totalDebit = trialBalanceRows.reduce((s, r) => s + r.debit, 0);
  const totalCredit = trialBalanceRows.reduce((s, r) => s + r.credit, 0);
  const isBalanced = Math.round(totalDebit * 100) === Math.round(totalCredit * 100);

  const revenues = accounts.filter(a => a.category === 'INCOME');
  const expenses = accounts.filter(a => a.category === 'EXPENSE');
  const totalRevenue = revenues.reduce((s, a) => s + a.balance, 0);
  const totalExpenses = expenses.reduce((s, a) => s + a.balance, 0);
  const netProfit = totalRevenue - totalExpenses;

  const assets = accounts.filter(a => a.category === 'ASSET');
  const liabilities = accounts.filter(a => a.category === 'LIABILITY');
  const equities = accounts.filter(a => a.category === 'EQUITY');
  const totalAssets = assets.reduce((s, a) => s + a.balance, 0);
  const totalLiabilities = liabilities.reduce((s, a) => s + a.balance, 0);
  const totalEquity = equities.reduce((s, a) => s + a.balance, 0) + netProfit;

  const dayBookRows = getDayBook(dayBookDate);
  const accountLedgerRows = selectedAccId ? getAccountLedger(selectedAccId) : [];

  const customers = parties.filter(p => p.type === 'CUSTOMER');
  const suppliers = parties.filter(p => p.type === 'SUPPLIER');

  const reportGroups: Array<{ group: string; items: Array<{ id: ReportId; label: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }> }> = [
    {
      group: 'Accounting',
      items: [
        { id: 'ledger', label: 'Account Ledger', icon: FileSpreadsheet },
        { id: 'trial', label: 'Trial Balance', icon: Scale },
        { id: 'pl', label: 'Profit & Loss', icon: TrendingUp },
        { id: 'balanceSheet', label: 'Balance Sheet', icon: FileSpreadsheet },
        { id: 'recvPay', label: 'Receivables & Payables', icon: Users },
        { id: 'daybook', label: 'Day Book (Roznamcha)', icon: Calendar },
      ],
    },
    {
      group: 'Travel Desk',
      items: [
        { id: 'bkgProfit', label: 'Booking Profitability', icon: Briefcase },
        { id: 'pilgrimSummary', label: 'Pilgrims Summary', icon: UserCheck },
        { id: 'pilgrimList', label: 'Pilgrim List', icon: UserCheck },
        { id: 'bookingList', label: 'Booking List', icon: Briefcase },
        { id: 'ticketSales', label: 'Air Ticket Sales', icon: Plane },
      ],
    },
    {
      group: 'CRM & Team',
      items: [
        { id: 'b2bB2c', label: 'B2B & B2C Summary', icon: Users },
        { id: 'leadsConv', label: 'Leads & Conversion', icon: Target },
        { id: 'attReg', label: 'Attendance Register', icon: CalendarCheck },
      ],
    },
  ];

  const exportCurrentCsv = () => {
    let rows: any[][] = [];
    if (activeReport === 'trial') {
      rows = [['Code', 'Account', 'Category', 'Debit', 'Credit'], ...trialBalanceRows.map(r => [r.code, r.name, r.category, r.debit, r.credit])];
    } else if (activeReport === 'bkgProfit') {
      rows = [['Booking #', 'Customer', 'Category', 'Total Sale', 'Cost', 'Profit'], ...bookings.map(b => [b.bookingNumber, b.customerName, b.category, b.totalAmount, b.totalCost, b.totalAmount - b.totalCost])];
    } else if (activeReport === 'pilgrimList') {
      rows = [['Name', 'Gender', 'Age', 'Passport #', 'CNIC', 'Mahram', 'Visa Status'], ...pilgrims.map(p => [p.fullName, p.gender, p.ageGroup, p.passportNo, p.cnic, p.mahram, p.visaStatus])];
    } else if (activeReport === 'ticketSales') {
      rows = [['Ref', 'PNR', 'Airline', 'Client', 'Status', 'Cost', 'Sale', 'Profit'], ...airTickets.map(t => [t.ticketRef, t.pnr, t.airline, t.customerName, t.status, t.totalCost, t.totalSale, t.profit])];
    } else if (activeReport === 'ledger') {
      rows = [['Account', 'Date', 'Voucher', 'Particulars', 'Debit', 'Credit', 'Balance'], ...accountLedgerRows.map(r=>[accounts.find(a=>a.id===selectedAccId)?.name,r.date,r.voucherNo,r.particulars,r.debit,r.credit,r.runningBalance])];
    } else if (activeReport === 'daybook') {
      rows = [['Date','Status','Voucher','Type','Narration','Debit','Credit'],...dayBookRows.map(r=>[dayBookDate,r.time,r.voucherNo,r.type,r.narration,r.debit,r.credit])];
    } else if (activeReport === 'pl') {
      rows = [['Category','Account','Amount'],...[...revenues,...expenses].map(a=>[a.category,a.name,a.balance]),['Total','Revenue',totalRevenue],['Total','Expenses',totalExpenses],['Total','Net profit',netProfit]];
    } else if (activeReport === 'balanceSheet') {
      rows = [['Category','Account','Amount'],...[...assets,...liabilities,...equities].map(a=>[a.category,a.name,a.balance]),['Equity','Current net profit',netProfit],['Total','Assets',totalAssets],['Total','Liabilities and equity',totalLiabilities+totalEquity]];
    } else if (activeReport === 'recvPay') {
      rows = [['Party type','Name','Balance'],...[...customers,...suppliers].map(p=>[p.type,p.name,p.currentBalance])];
    } else if (activeReport === 'bookingList') {
      rows = [['Booking #','Customer','Travel Date','Status','Balance Due'],...bookings.map(b=>[b.bookingNumber,b.customerName,b.travelDate,b.status,b.balanceDue])];
    } else if (activeReport === 'pilgrimSummary') {
      rows = [['Visa status','Count'],...['ISSUED','APPLIED','NOT_APPLIED','REJECTED'].map(st=>[st,pilgrims.filter(p=>p.visaStatus===st).length])];
    } else if (activeReport === 'b2bB2c') {
      rows = [['Client','Segment','Credit limit','Balance','Alert'],...customers.map(c=>[c.name,c.segment,c.creditLimit,c.currentBalance,c.creditLimit && c.currentBalance>c.creditLimit?'OVER LIMIT':'OK'])];
    } else if (activeReport === 'leadsConv') {
      rows = [['Total leads','Won','Pipeline value'],[leads.length,leads.filter(l=>l.stage==='WON').length,leads.reduce((s,l)=>s+l.estimatedValue,0)]];
    } else if (activeReport === 'attReg') {
      rows = [['Date','Employee','Status','Check in','Notes'],...attendance.map(a=>[a.date,employees.find(e=>e.id===a.employeeId)?.fullName||a.employeeId,a.status,a.checkIn,a.notes])];
    } else {
      return;
    }
    const csv = rows.map(r => r.map(v => `"${String(typeof v === 'string' && /^\s*[=+@-]/.test(v) ? "'"+v : v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `TravelLedger_Report_${activeReport}_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-semibold text-[#1C1917] tracking-tight">Reports & Financial Statements</h1>
          <p className="text-xs text-[#78716C] mt-1">
            Audited double-entry statements, travel margin reports, pilgrim manifests, and CRM analytics.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={exportCurrentCsv} className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#1C1917]/10 text-[#1C1917] text-xs font-medium hover:bg-[#F7F4EE]">
            <Download className="w-4 h-4 text-[#57534E]" strokeWidth={1.5} /> Export CSV
          </button>
          <button onClick={() => window.print()} className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sage-600 hover:bg-[#144531] text-white text-xs font-medium">
            <Printer className="w-4 h-4" strokeWidth={1.5} /> Print Report
          </button>
        </div>
      </div>

      {/* Grouped Report Selector */}
      <div className="creamy-card p-4 space-y-3 print:hidden">
        {reportGroups.map(grp => (
          <div key={grp.group} className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium tracking-[0.01em] text-[#78716C] w-28 shrink-0">{grp.group}</span>
            {grp.items.map(it => {
              const Icon = it.icon;
              return (
                <button
                  key={it.id}
                  onClick={() => setActiveReport(it.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    activeReport === it.id ? 'bg-[#1C1917] text-[#FAF8F4]' : 'bg-[#FAF8F4] text-[#57534E] border border-[#1C1917]/10 hover:bg-[#EFECE6] hover:text-[#1C1917]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>{it.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* 1. Account Ledger */}
      {activeReport === 'ledger' && (
        <div className="creamy-card p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-cream-950">General Ledger Account Statement</h2>
            <select value={selectedAccId} onChange={e => setSelectedAccId(e.target.value)} className="px-3 py-1.5 bg-cream-50 border border-cream-200 rounded-xl font-bold">
              {accounts.map(a => <option key={a.id} value={a.id}>{a.code} - {a.name}</option>)}
            </select>
          </div>
          <div tabIndex={0} role="region" aria-label="Account Ledger table" className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-cream-100/70 text-[10px] font-bold text-cream-600">
                <tr>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Voucher #</th>
                  <th className="py-2.5 px-3">Particulars</th>
                  <th className="py-2.5 px-3 text-right">Debit</th>
                  <th className="py-2.5 px-3 text-right">Credit</th>
                  <th className="py-2.5 px-3 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-100 font-mono">
                {accountLedgerRows.map(r => (
                  <tr key={r.id}>
                    <td className="py-2 px-3">{r.date}</td>
                    <td className="py-2 px-3 font-bold">{r.voucherNo}</td>
                    <td className="py-2 px-3 font-sans">{r.particulars}</td>
                    <td className="py-2 px-3 text-right">{r.debit !== 0 ? formatMoney(r.debit) : '-'}</td>
                    <td className="py-2 px-3 text-right">{r.credit !== 0 ? formatMoney(r.credit) : '-'}</td>
                    <td className="py-2 px-3 text-right font-bold">{formatMoney(r.runningBalance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. Trial Balance */}
      {activeReport === 'trial' && (
        <div className="creamy-card overflow-hidden text-xs">
          <div className="p-5 border-b border-cream-200 flex justify-between items-center">
            <div>
              <h2 className="text-base font-semibold text-cream-950">Trial Balance Summary</h2>
              <p className="text-cream-500">Asset & Expense Debits vs Liability, Equity & Revenue Credits</p>
            </div>
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold ${isBalanced ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-900 border border-amber-200'}`}>
              {isBalanced ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
              <span>{isBalanced ? 'Balanced' : `Diff: ${formatMoney(Math.abs(totalDebit - totalCredit))}`}</span>
            </div>
          </div>
          <div tabIndex={0} role="region" aria-label="Trial Balance table" className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-cream-100/70 text-[10px] font-bold text-cream-600">
                <tr>
                  <th className="py-2.5 px-4">Code</th>
                  <th className="py-2.5 px-3">Account</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3 text-right">Debit</th>
                  <th className="py-2.5 px-4 text-right">Credit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-100">
                {trialBalanceRows.map(r => (
                  <tr key={r.id}>
                    <td className="py-2 px-4 font-mono">{r.code}</td>
                    <td className="py-2 px-3 font-semibold">{r.name}</td>
                    <td className="py-2 px-3 text-[10px] font-bold">{r.category}</td>
                    <td className="py-2 px-3 text-right font-mono whitespace-nowrap">{r.debit !== 0 ? formatMoney(r.debit) : '-'}</td>
                    <td className="py-2 px-4 text-right font-mono whitespace-nowrap">{r.credit !== 0 ? formatMoney(r.credit) : '-'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-[#F7F4EE] font-semibold font-mono tabular-nums border-t border-[#1C1917]/15">
                <tr>
                  <td colSpan={3} className="py-3 px-4 text-right font-sans">Totals</td>
                  <td className="py-3 px-3 text-right">{formatMoney(totalDebit)}</td>
                  <td className="py-3 px-4 text-right">{formatMoney(totalCredit)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* 3. Profit & Loss */}
      {activeReport === 'pl' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
          <div className="creamy-card p-5 space-y-3">
            <h3 className="text-sm font-semibold text-emerald-900 border-b pb-2">Operating Revenue (Income)</h3>
            {revenues.map(r => (
              <div key={r.id} className="flex justify-between py-1 border-b border-cream-100">
                <span>{r.code} - {r.name}</span>
                <span className="font-mono font-bold">{formatMoney(r.balance)}</span>
              </div>
            ))}
            <div className="flex justify-between pt-2 font-semibold text-sm text-emerald-900">
              <span>Total Revenue</span>
              <span className="font-mono">{formatMoney(totalRevenue)}</span>
            </div>
          </div>
          <div className="creamy-card p-5 space-y-3">
            <h3 className="text-sm font-semibold text-rose-900 border-b pb-2">Operating Expenses</h3>
            {expenses.map(e => (
              <div key={e.id} className="flex justify-between py-1 border-b border-cream-100">
                <span>{e.code} - {e.name}</span>
                <span className="font-mono font-bold">{formatMoney(e.balance)}</span>
              </div>
            ))}
            <div className="flex justify-between pt-2 font-semibold text-sm text-rose-900">
              <span>Total Expenses</span>
              <span className="font-mono">{formatMoney(totalExpenses)}</span>
            </div>
            <div className="p-3 rounded-lg bg-[#1C1917] text-[#FAF8F4] flex justify-between font-semibold text-sm mt-3">
              <span>Net Profit</span>
              <span className="font-mono tabular-nums">{formatMoney(netProfit)}</span>
            </div>
          </div>
        </div>
      )}

      {/* 4. Balance Sheet */}
      {activeReport === 'balanceSheet' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
          <div className="creamy-card p-5 space-y-2">
            <h3 className="text-sm font-semibold text-cream-950 border-b pb-2">Assets</h3>
            {assets.map(a => (
              <div key={a.id} className="flex justify-between py-1 border-b border-cream-100">
                <span>{a.name}</span>
                <span className="font-mono font-bold">{formatMoney(a.balance)}</span>
              </div>
            ))}
            <div className="flex justify-between pt-2 font-semibold text-sm">
              <span>Total Assets</span>
              <span className="font-mono">{formatMoney(totalAssets)}</span>
            </div>
          </div>
          <div className="creamy-card p-5 space-y-2">
            <h3 className="text-sm font-semibold text-cream-950 border-b pb-2">Liabilities & Equity</h3>
            {liabilities.map(l => (
              <div key={l.id} className="flex justify-between py-1 border-b border-cream-100">
                <span>{l.name}</span>
                <span className="font-mono font-bold">{formatMoney(l.balance)}</span>
              </div>
            ))}
            {equities.map(eq => (
              <div key={eq.id} className="flex justify-between py-1 border-b border-cream-100">
                <span>{eq.name}</span>
                <span className="font-mono font-bold">{formatMoney(eq.balance)}</span>
              </div>
            ))}
            <div className="flex justify-between py-1 text-emerald-800 font-bold">
              <span>Current Period Net Profit</span>
              <span className="font-mono">{formatMoney(netProfit)}</span>
            </div>
            <div className="flex justify-between pt-2 font-semibold text-sm">
              <span>Total Liabilities + Equity</span>
              <span className="font-mono">{formatMoney(totalLiabilities + totalEquity)}</span>
            </div>
          </div>
        </div>
      )}

      {/* 5. Receivables & Payables */}
      {activeReport === 'recvPay' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
          <div className="creamy-card p-5 space-y-2">
            <h3 className="text-sm font-semibold text-amber-900 border-b pb-2">Client Receivables ({customers.length})</h3>
            {customers.map(c => (
              <div key={c.id} className="flex justify-between py-1.5 border-b border-cream-100">
                <span>{c.name} <span className="text-[10px] text-cream-400">({c.segment})</span></span>
                <span className="font-mono font-bold">{formatMoney(c.currentBalance)}</span>
              </div>
            ))}
          </div>
          <div className="creamy-card p-5 space-y-2">
            <h3 className="text-sm font-semibold text-rose-900 border-b pb-2">Supplier Payables ({suppliers.length})</h3>
            {suppliers.map(s => (
              <div key={s.id} className="flex justify-between py-1.5 border-b border-cream-100">
                <span>{s.name}</span>
                <span className="font-mono font-bold">{formatMoney(s.currentBalance)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. Day Book */}
      {activeReport === 'daybook' && (
        <div className="creamy-card p-5 space-y-4 text-xs">
          <div className="flex justify-between items-center">
            <h2 className="text-base font-semibold text-cream-950">Roznamcha (Day Book)</h2>
            <input type="date" value={dayBookDate} onChange={e => setDayBookDate(e.target.value)} className="px-3 py-1.5 bg-cream-50 border border-cream-200 rounded-xl font-bold" />
          </div>
          <div tabIndex={0} role="region" aria-label="Day Book table" className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-cream-100/70 text-[10px] font-bold text-cream-600">
                <tr>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Voucher #</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Narration</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-100">
                {dayBookRows.map((r, i) => (
                  <tr key={i}>
                    <td className="py-2 px-3 font-bold">{r.time}</td>
                    <td className="py-2 px-3 font-mono font-bold">{r.voucherNo}</td>
                    <td className="py-2 px-3">{r.type}</td>
                    <td className="py-2 px-3">{r.narration}</td>
                    <td className="py-2 px-3 text-right font-mono font-bold">{formatMoney(r.debit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. Booking Profitability */}
      {activeReport === 'bkgProfit' && (
        <div tabIndex={0} role="region" aria-label="Booking Profitability table" className="creamy-card overflow-x-auto text-xs">
          <table className="w-full text-left">
            <thead className="bg-cream-100/70 text-[10px] font-bold text-cream-600">
              <tr>
                <th className="py-3 px-4">Booking #</th>
                <th className="py-3 px-3">Client & Package</th>
                <th className="py-3 px-3 text-right">Sale</th>
                <th className="py-3 px-3 text-right">Cost</th>
                <th className="py-3 px-4 text-right">Net Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {bookings.map(b => (
                <tr key={b.id}>
                  <td className="py-2.5 px-4 font-mono font-bold">{b.bookingNumber}</td>
                  <td className="py-2.5 px-3">{b.customerName} — {b.packageTitle || b.category}</td>
                  <td className="py-2.5 px-3 text-right font-mono">{formatMoney(b.totalAmount)}</td>
                  <td className="py-2.5 px-3 text-right font-mono">{formatMoney(b.totalCost)}</td>
                  <td className="py-2.5 px-4 text-right font-mono font-bold text-emerald-700">{formatMoney(b.totalAmount - b.totalCost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 8. Pilgrims Summary */}
      {activeReport === 'pilgrimSummary' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          {(['ISSUED', 'APPLIED', 'NOT_APPLIED', 'REJECTED'] as const).map(st => (
            <div key={st} className="creamy-card p-5">
              <div className="text-[10px] font-bold text-cream-500">{st.replace('_', ' ')}</div>
              <div className="text-2xl font-semibold mt-1">{pilgrims.filter(p => p.visaStatus === st).length}</div>
            </div>
          ))}
        </div>
      )}

      {/* 9. Pilgrim List */}
      {activeReport === 'pilgrimList' && (
        <div tabIndex={0} role="region" aria-label="Pilgrim List table" className="creamy-card overflow-x-auto text-xs">
          <table className="w-full text-left">
            <thead className="bg-cream-100/70 text-[10px] font-bold text-cream-600">
              <tr>
                <th className="py-3 px-4">Pilgrim Name</th>
                <th className="py-3 px-3">Passport #</th>
                <th className="py-3 px-3">Gender / Age</th>
                <th className="py-3 px-3">CNIC / Mahram</th>
                <th className="py-3 px-4">Visa Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {pilgrims.map(p => (
                <tr key={p.id}>
                  <td className="py-2.5 px-4 font-bold">{p.fullName}</td>
                  <td className="py-2.5 px-3 font-mono">{p.passportNo}</td>
                  <td className="py-2.5 px-3">{p.gender} • {p.ageGroup}</td>
                  <td className="py-2.5 px-3">{p.cnic} / {p.mahram}</td>
                  <td className="py-2.5 px-4 font-bold">{p.visaStatus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 10. Booking List */}
      {activeReport === 'bookingList' && (
        <div tabIndex={0} role="region" aria-label="Booking List table" className="creamy-card overflow-x-auto text-xs">
          <table className="w-full text-left">
            <thead className="bg-cream-100/70 text-[10px] font-bold text-cream-600">
              <tr>
                <th className="py-3 px-4">Booking #</th>
                <th className="py-3 px-3">Customer</th>
                <th className="py-3 px-3">Travel Date</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Balance Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {bookings.map(b => (
                <tr key={b.id}>
                  <td className="py-2.5 px-4 font-mono font-bold">{b.bookingNumber}</td>
                  <td className="py-2.5 px-3">{b.customerName}</td>
                  <td className="py-2.5 px-3 font-mono">{b.travelDate}</td>
                  <td className="py-2.5 px-3 font-bold">{b.status}</td>
                  <td className="py-2.5 px-4 text-right font-mono font-bold">{formatMoney(b.balanceDue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 11. Air Ticket Sales */}
      {activeReport === 'ticketSales' && (
        <div tabIndex={0} role="region" aria-label="Air Ticket Sales table" className="creamy-card overflow-x-auto text-xs">
          <table className="w-full text-left">
            <thead className="bg-cream-100/70 text-[10px] font-bold text-cream-600">
              <tr>
                <th className="py-3 px-4">PNR / Ref</th>
                <th className="py-3 px-3">Airline</th>
                <th className="py-3 px-3">Client</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Sale</th>
                <th className="py-3 px-4 text-right">Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {airTickets.map(t => (
                <tr key={t.id}>
                  <td className="py-2.5 px-4 font-mono font-bold">{t.pnr} ({t.ticketRef})</td>
                  <td className="py-2.5 px-3">{t.airline}</td>
                  <td className="py-2.5 px-3">{t.customerName}</td>
                  <td className="py-2.5 px-3 font-bold">{t.status}</td>
                  <td className="py-2.5 px-3 text-right font-mono">{formatMoney(t.totalSale)}</td>
                  <td className="py-2.5 px-4 text-right font-mono font-bold text-emerald-700">{formatMoney(t.profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 12. B2B & B2C Summary */}
      {activeReport === 'b2bB2c' && (
        <div tabIndex={0} role="region" aria-label="B2B and B2C Summary table" className="creamy-card overflow-x-auto text-xs">
          <table className="w-full text-left">
            <thead className="bg-cream-100/70 text-[10px] font-bold text-cream-600">
              <tr>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-3">Segment</th>
                <th className="py-3 px-3 text-right">Credit Limit</th>
                <th className="py-3 px-3 text-right">Current Balance</th>
                <th className="py-3 px-4 text-center">Credit Alert</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {customers.map(c => {
                const over = Boolean(c.creditLimit && c.currentBalance > c.creditLimit);
                return (
                  <tr key={c.id} className={over ? 'bg-rose-50/50' : ''}>
                    <td className="py-2.5 px-4 font-bold">{c.name}</td>
                    <td className="py-2.5 px-3 font-bold">{c.segment}</td>
                    <td className="py-2.5 px-3 text-right font-mono">{c.creditLimit ? formatMoney(c.creditLimit) : '-'}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold">{formatMoney(c.currentBalance)}</td>
                    <td className="py-2.5 px-4 text-center">
                      {over ? <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold text-[10px]">OVER LIMIT</span> : <span className="text-emerald-700 font-bold">OK</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* 13. Leads & Conversion */}
      {activeReport === 'leadsConv' && (
        <div className="creamy-card p-5 space-y-3 text-xs">
          <div className="grid grid-cols-3 gap-4">
            <div className="p-3 rounded-xl bg-cream-50 border border-cream-200">
              <div className="text-[10px] font-bold text-cream-500">Total Leads</div>
              <div className="text-xl font-semibold">{leads.length}</div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="text-[10px] font-bold text-emerald-700">Won / Converted</div>
              <div className="text-xl font-semibold text-emerald-900">{leads.filter(l => l.stage === 'WON').length}</div>
            </div>
            <div className="p-3 rounded-xl bg-gold-50 border border-gold-200">
              <div className="text-[10px] font-bold text-gold-700">Pipeline Value</div>
              <div className="text-xl font-semibold font-mono">{formatMoney(leads.reduce((s, l) => s + l.estimatedValue, 0))}</div>
            </div>
          </div>
        </div>
      )}

      {/* 14. Attendance Register */}
      {activeReport === 'attReg' && (
        <div tabIndex={0} role="region" aria-label="Attendance Register table" className="creamy-card overflow-x-auto text-xs">
          <table className="w-full text-left">
            <thead className="bg-cream-100/70 text-[10px] font-bold text-cream-600">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-3">Employee</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Check In</th>
                <th className="py-3 px-4">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {attendance.map(a => {
                const emp = employees.find(e => e.id === a.employeeId);
                return (
                  <tr key={a.id}>
                    <td className="py-2.5 px-4 font-mono">{a.date}</td>
                    <td className="py-2.5 px-3 font-bold">{emp?.fullName || a.employeeId}</td>
                    <td className="py-2.5 px-3 font-bold">{a.status}</td>
                    <td className="py-2.5 px-3 font-mono">{a.checkIn || '-'}</td>
                    <td className="py-2.5 px-4">{a.notes || '-'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
