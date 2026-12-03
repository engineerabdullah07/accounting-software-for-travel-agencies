import React from 'react';
import { useAccounting } from '../../context/AccountingContext';
import { BellRing, MessageCircle } from 'lucide-react';

export const RemindersView: React.FC = () => {
  const { bookings, parties, agencyProfile, formatMoney } = useAccounting();

  const dueBookings = bookings.filter(b => b.status !== 'CANCELLED' && b.balanceDue > 0);
  const dueCustomers = parties.filter(p => p.type === 'CUSTOMER' && p.currentBalance > 0);
  const totalDue = dueCustomers.reduce((s, c) => s + c.currentBalance, 0);

  const sendWhatsAppReminder = (name: string, phone: string, amount: number, ref: string) => {
    const clean = (phone || '').replace(/\D/g, '').replace(/^0/, '92');
    const tmpl =
      agencyProfile.reminderTemplate ||
      'Hello {name}, friendly reminder regarding your pending balance of {amount} for {ref}.';
    const msg = tmpl
      .replace('{name}', name)
      .replace('{amount}', formatMoney(amount))
      .replace('{ref}', ref);
    window.open(`https://wa.me/${clean}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-cream-950 tracking-tight">Payment Reminders & Recovery</h1>
          <p className="text-xs text-cream-500 mt-1">
            Send one-click WhatsApp payment reminders for due bookings and overdue client khatas.
          </p>
        </div>
        <div className="px-4 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-extrabold text-amber-900">
          Total Client Due: {formatMoney(totalDue)}
        </div>
      </div>

      {/* Bookings Due */}
      <div className="creamy-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-cream-200 flex items-center gap-2 font-extrabold text-sm text-cream-950">
          <BellRing className="w-4 h-4 text-gold-600" /> Bookings with Pending Balance ({dueBookings.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-cream-100/70 text-[10px] font-bold uppercase text-cream-600">
              <tr>
                <th className="py-2.5 px-4">Booking #</th>
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-3">Package / Travel</th>
                <th className="py-2.5 px-3 text-right">Total</th>
                <th className="py-2.5 px-3 text-right">Balance Due</th>
                <th className="py-2.5 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {dueBookings.map(b => (
                <tr key={b.id} className="hover:bg-cream-50/70">
                  <td className="py-2.5 px-4 font-mono font-bold">{b.bookingNumber}</td>
                  <td className="py-2.5 px-3 font-bold">{b.customerName} <span className="text-cream-400 font-normal">({b.customerPhone})</span></td>
                  <td className="py-2.5 px-3 text-cream-600">{b.packageTitle || b.category} • Dep: {b.travelDate}</td>
                  <td className="py-2.5 px-3 text-right font-mono">{formatMoney(b.totalAmount)}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-extrabold text-rose-700">{formatMoney(b.balanceDue)}</td>
                  <td className="py-2.5 px-4 text-center">
                    <button
                      onClick={() => sendWhatsAppReminder(b.customerName, b.customerPhone || '', b.balanceDue, b.bookingNumber)}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> Send Reminder
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Party Khata Due */}
      <div className="creamy-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-cream-200 font-extrabold text-sm text-cream-950">
          Client Khata Receivables ({dueCustomers.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-cream-100/70 text-[10px] font-bold uppercase text-cream-600">
              <tr>
                <th className="py-2.5 px-4">Client Name</th>
                <th className="py-2.5 px-3">Segment</th>
                <th className="py-2.5 px-3">Phone</th>
                <th className="py-2.5 px-3 text-right">Credit Limit</th>
                <th className="py-2.5 px-3 text-right">Outstanding</th>
                <th className="py-2.5 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {dueCustomers.map(c => (
                <tr key={c.id} className="hover:bg-cream-50/70">
                  <td className="py-2.5 px-4 font-bold">{c.name}</td>
                  <td className="py-2.5 px-3"><span className="px-2 py-0.5 rounded bg-cream-100 font-bold text-[10px]">{c.segment}</span></td>
                  <td className="py-2.5 px-3 font-mono">{c.phone}</td>
                  <td className="py-2.5 px-3 text-right font-mono">{c.creditLimit ? formatMoney(c.creditLimit) : '-'}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-extrabold text-amber-900">
                    {formatMoney(c.currentBalance)}
                    {c.creditLimit && c.currentBalance > c.creditLimit && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[9px]">OVER LIMIT</span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-center">
                    <button
                      onClick={() => sendWhatsAppReminder(c.name, c.phone, c.currentBalance, 'Account Statement')}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> WhatsApp Khata
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
