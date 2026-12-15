import { ticketRows } from '../../ticketCsv';
import React, { useState, useId } from 'react';
import { useAccounting } from '../../context/AccountingContext';
import { Download, Upload, FileSpreadsheet, RefreshCw } from 'lucide-react';

export const DataBackupView: React.FC = () => {
  const {
    exportDatabaseJSON,
    importDatabaseJSON,
    resetToSampleData,
    importTicketCsvRows,
    salesInvoices,
    airTickets,
    parties,
    showToast
  } = useAccounting();

  const baseId = useId();
  const [csvText, setCsvText] = useState('');
  const [posting, setPosting] = useState(false);
  const [importError, setImportError] = useState('');
  // Sample CSV format
  const sampleCsv = `2026-11-21,Al-Baraka Logistics Ltd,EK99ZZ,176-9018293810,MR ZUBAIR ALI,LHE-DXB-JFK,IATA BSP Clearing Center,380000,430000
2026-11-21,Dr. Zeeshan Akhtar,SV44LL,065-4920194820,MRS ZEESHAN,ISB-JED-ISB,Fly365 Global Consolidators,180000,210000`;

  const handleImportCsv = async () => {
    setImportError('');
    if (!csvText.trim()) {
      showToast('No Data', 'Please paste CSV lines first.', 'warning');
      return;
    }

    if (posting) return;
    let rows;
    try {
      const existing = [
        ...salesInvoices.flatMap(i => i.items.map(t => t.ticketNumber || '')),
        ...airTickets.flatMap(t => [
          t.ticketRef || '',
          ...(t.passengers || []).map(p => (p.eticket && p.eticket !== 'HOLD' ? p.eticket : '')),
        ]),
      ];
      rows = ticketRows(csvText, parties, existing);
    } catch (err: any) {
      const msg = err?.message || String(err);
      setImportError(msg);
      showToast('Check CSV', msg, 'error');
      return;
    }
    const summary = rows.map(r => [r.ticketNo, r.customer.name, r.supplier.name, r.costPrice, r.salePrice].join(' / '));
    if (!window.confirm(['Review each ticket, customer, supplier, cost and sale before posting.', ...summary].join('\n'))) return;
    setPosting(true);
    try {
      await importTicketCsvRows(
        rows.map(({ date, customer, pnr, ticketNo, paxName, sector, supplier, costPrice, salePrice }) => ({
          date: date || new Date().toISOString().split('T')[0],
          pnr,
          ticketNo,
          paxName,
          sector,
          costPrice,
          salePrice,
          customerId: customer.id,
          supplierId: supplier.id,
        }))
      );
      setCsvText('');
    } catch (err: any) {
      const msg = err?.message || 'Batch import failed and was rolled back. Fix the indicated row and retry.';
      setImportError(msg);
      showToast('Import rolled back', msg, 'error');
    } finally {
      setPosting(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        importDatabaseJSON(content);
      };
      reader.readAsText(file);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-cream-950 tracking-tight">
          Excel / CSV Import & Accounting Data Backup
        </h1>
        <p className="text-xs text-cream-500 mt-1">
          Review ticket imports and export a snapshot of the loaded records.
        </p>
      </div>

      {/* Excel / CSV Bulk Paste Import */}
      <div className="creamy-card p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-cream-200">
          <div>
            <h3 className="text-sm font-bold text-cream-950 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
              <span>Bulk Import Ticket Sales from Excel (CSV)</span>
            </h3>
            <p className="text-xs text-cream-500">
              Format: Date, Client Name, PNR, Ticket Number, Passenger Name, Sector, Supplier Name, Cost, Sale
            </p>
          </div>
          <button
            type="button"
            disabled={posting} onClick={() => { setCsvText(sampleCsv); setImportError(''); }}
            className="text-[11px] font-bold text-gold-700 hover:text-gold-900"
          >
            Load Sample CSV
          </button>
        </div>

        <div>
          <label htmlFor={`${baseId}-csv`} className="sr-only">Ticket CSV rows</label>
          <textarea
            id={`${baseId}-csv`}
            name="csvText"
            rows={5}
            disabled={posting} value={csvText}
            onChange={(e) => { setCsvText(e.target.value); setImportError(''); }}
            placeholder="Paste rows from Excel or CSV here..."
            aria-invalid={importError ? 'true' : 'false'}
            className="w-full p-3 font-mono text-xs bg-cream-50/70 border border-cream-200 rounded-xl text-cream-900 focus:outline-none focus:ring-2 focus:ring-gold-500/40"
          />
        </div>

        {importError && (
          <p role="alert" className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
            {importError}
          </p>
        )}

        <div className="flex justify-between items-center text-xs">
          <span className="text-cream-500">
            Paste comma-separated rows. All rows are validated and posted atomically.
          </span>
          <button
            type="button"
            disabled={posting} onClick={handleImportCsv}
            className="px-4 py-2 rounded-xl bg-gold-500 hover:bg-gold-600 disabled:opacity-60 text-white font-bold shadow-creamy active:scale-95 transition-all"
          >
            {posting ? 'Importing…' : 'Review Invoices Before Posting'}
          </button>
        </div>
      </div>

      {/* JSON Backup & Restore */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        
        {/* Export Card */}
        <div className="creamy-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-cream-100 text-cream-800 flex items-center justify-center">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-bold text-sm text-cream-950">Export current records</h4>
              <p className="text-[11px] text-cream-500">Download a JSON snapshot</p>
            </div>
          </div>
          <p className="text-xs text-cream-600">
            Includes loaded business data. Settings and sign-in accounts are excluded. Keep a separate server backup.
          </p>
          <button
            onClick={exportDatabaseJSON}
            className="w-full py-2 rounded-xl bg-cream-900 text-gold-300 font-bold text-xs hover:bg-cream-800 shadow-creamy active:scale-95 transition-all"
          >
            Download JSON Snapshot
          </button>
        </div>

        {/* Restore Card */}
        <div className="creamy-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-800 flex items-center justify-center">
              <Upload className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-bold text-sm text-cream-950">Inspect JSON snapshot</h4>
              <p className="text-[11px] text-cream-500">Read-only check</p>
            </div>
          </div>
          <p className="text-xs text-cream-600">
            Checks account and party counts locally. No database records will change.
          </p>
          <label className="block w-full py-2 text-center rounded-xl border-2 border-dashed border-cream-300 text-cream-700 font-semibold text-xs hover:bg-cream-50 cursor-pointer transition-colors">
            <span>Check JSON File</span>
            <input type="file" accept=".json" onChange={handleFileUpload} className="hidden" />
          </label>
        </div>

      </div>

      {/* Reset sample data */}
      <div className="p-4 rounded-xl bg-cream-100/60 border border-cream-200 flex items-center justify-between text-xs">
        <div>
          <span className="font-bold text-cream-900 block">Refresh records</span>
          <span className="text-cream-500">Reload your current data from the server.</span>
        </div>
        <button
          onClick={resetToSampleData}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cream-300 bg-white text-cream-800 font-semibold hover:bg-cream-50"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh from server</span>
        </button>
      </div>

    </div>
  );
};
