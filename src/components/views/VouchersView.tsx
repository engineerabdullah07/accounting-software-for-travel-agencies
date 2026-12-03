import React, { useState } from 'react';
import { useAccounting } from '../../context/AccountingContext';
import { Voucher } from '../../types';
import { ArrowDownLeft, ArrowUpRight, Search, Printer, CheckCircle2, Clock } from 'lucide-react';

interface VouchersViewProps {
  onOpenQuickAction: (actionType: 'receipt' | 'payment') => void;
  onPrintVoucher: (voucher: Voucher) => void;
}

export const VouchersView: React.FC<VouchersViewProps> = ({ onOpenQuickAction, onPrintVoucher }) => {
  const { vouchers, approveVoucher, approveVouchersBulk, formatMoney, hasPerm } = useAccounting();
  const [filterType, setFilterType] = useState<string>('ALL');
  const [approvalFilter, setApprovalFilter] = useState<'ALL' | 'PENDING' | 'APPROVED'>('ALL');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const pendingCount = vouchers.filter(v => v.approvalStatus === 'PENDING').length;

  const filteredVouchers = vouchers.filter(v => {
    const matchesType = filterType === 'ALL' || v.type === filterType;
    const matchesApproval = approvalFilter === 'ALL' || (v.approvalStatus || 'APPROVED') === approvalFilter;
    const matchesSearch =
      v.voucherNumber.toLowerCase().includes(search.toLowerCase()) ||
      (v.partyName && v.partyName.toLowerCase().includes(search.toLowerCase())) ||
      (v.chequeOrRefNo && v.chequeOrRefNo.toLowerCase().includes(search.toLowerCase())) ||
      v.narration.toLowerCase().includes(search.toLowerCase());
    return matchesType && matchesApproval && matchesSearch;
  });

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const handleBulkApprove = async () => {
    if (selectedIds.length === 0) return;
    await approveVouchersBulk(selectedIds);
    setSelectedIds([]);
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-cream-950 tracking-tight">
            Vouchers & Maker-Checker Approvals
          </h1>
          <p className="text-xs text-cream-500 mt-1">
            Receipt (RV), Payment (PV), Journal (JV), Credit/Debit Notes, and pending approval queue.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasPerm('approve') && selectedIds.length > 0 && (
            <button
              onClick={handleBulkApprove}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cream-900 text-gold-300 font-bold text-xs shadow-creamy"
            >
              <CheckCircle2 className="w-4 h-4" /> Approve Selected ({selectedIds.length})
            </button>
          )}
          {hasPerm('addEdit') && (
            <>
              <button
                onClick={() => onOpenQuickAction('receipt')}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-creamy"
              >
                <ArrowDownLeft className="w-4 h-4" /> New Receipt (RV)
              </button>
              <button
                onClick={() => onOpenQuickAction('payment')}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-creamy"
              >
                <ArrowUpRight className="w-4 h-4" /> New Payment (PV)
              </button>
            </>
          )}
        </div>
      </div>

      {/* Filter bar */}
      <div className="creamy-card p-4 flex flex-col lg:flex-row gap-3 items-center justify-between text-xs">
        <div className="relative w-full lg:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-cream-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search voucher #, party, ref, narration..."
            className="w-full pl-9 pr-3 py-1.5 bg-cream-50 border border-cream-200 rounded-lg"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-cream-100/70 p-1 rounded-xl">
            {[
              { id: 'ALL' as const, label: 'All Status' },
              { id: 'PENDING' as const, label: `Unapproved (${pendingCount})` },
              { id: 'APPROVED' as const, label: 'Approved' },
            ].map(s => (
              <button
                key={s.id}
                onClick={() => setApprovalFilter(s.id)}
                className={`px-2.5 py-1 rounded-lg font-bold ${
                  approvalFilter === s.id ? 'bg-white text-cream-950 shadow-sm' : 'text-cream-600'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-cream-100/70 p-1 rounded-xl">
            {['ALL', 'RV', 'PV', 'JV', 'CN', 'DN'].map(tab => (
              <button
                key={tab}
                onClick={() => setFilterType(tab)}
                className={`px-2.5 py-1 rounded-lg font-semibold ${
                  filterType === tab ? 'bg-white text-cream-950 shadow-sm' : 'text-cream-600'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Vouchers Table */}
      <div className="creamy-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-cream-100/70 border-b border-cream-200 text-cream-600 font-semibold uppercase text-[10px]">
              <tr>
                <th className="py-3 px-3 w-8"></th>
                <th className="py-3 px-3">Voucher # / Date</th>
                <th className="py-3 px-3">Type</th>
                <th className="py-3 px-3">Party & Narration</th>
                <th className="py-3 px-3">Dr / Cr Accounts</th>
                <th className="py-3 px-3 text-right">Amount</th>
                <th className="py-3 px-3 text-center">Approval</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {filteredVouchers.map(v => {
                const isPending = v.approvalStatus === 'PENDING';
                return (
                  <tr key={v.id} className={`hover:bg-cream-50/70 ${isPending ? 'bg-amber-50/40' : ''}`}>
                    <td className="py-3 px-3">
                      {isPending && hasPerm('approve') && (
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(v.id)}
                          onChange={() => toggleSelect(v.id)}
                          className="rounded border-cream-300"
                        />
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono">
                      <div className="font-bold text-cream-950">{v.voucherNumber}</div>
                      <div className="text-[10px] text-cream-500">{v.date}</div>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        v.type === 'RV' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' :
                        v.type === 'PV' ? 'bg-rose-50 text-rose-800 border border-rose-200' :
                        'bg-cream-100 text-cream-800 border border-cream-200'
                      }`}>
                        {v.type}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-cream-900">{v.partyName || v.debitAccountName}</div>
                      <div className="text-[11px] text-cream-500">{v.narration}</div>
                    </td>
                    <td className="py-3 px-3 text-[11px] font-mono text-cream-600">
                      <div>Dr: {v.debitAccountName}</div>
                      <div>Cr: {v.creditAccountName}</div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-extrabold text-sm text-cream-950">
                      {formatMoney(v.amount)}
                    </td>
                    <td className="py-3 px-3 text-center">
                      {isPending ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">
                          <Clock className="w-3 h-3" /> UNAPPROVED
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" /> APPROVED
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        {isPending && hasPerm('approve') && (
                          <button
                            onClick={() => approveVoucher(v.id)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px]"
                          >
                            Approve
                          </button>
                        )}
                        <button
                          onClick={() => onPrintVoucher(v)}
                          className="p-1.5 rounded-lg bg-cream-100 hover:bg-gold-100 text-cream-700"
                          title="Print Voucher"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
