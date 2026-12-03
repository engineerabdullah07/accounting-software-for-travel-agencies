import React, { useState } from 'react';
import { useAccounting } from '../../context/AccountingContext';
import { Booking, BookingCategory, BookingStatus } from '../../types';
import {
  Briefcase,
  Plus,
  Search,
  Download,
  Printer,
  Eye,
  X,
  Users,
  Hotel,
  Plane,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';

interface BookingsViewProps {
  externalOpenNew?: boolean;
  onCloseExternalNew?: () => void;
}

export const BookingsView: React.FC<BookingsViewProps> = ({ externalOpenNew, onCloseExternalNew }) => {
  const {
    bookings,
    pilgrims,
    parties,
    packages,
    accounts,
    vouchers,
    agencyProfile,
    createBooking,
    updateBooking,
    formatMoney,
    hasPerm,
  } = useAccounting();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');

  const [showNewModal, setShowNewModal] = useState(false);
  const [step, setStep] = useState(1);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [printBooking, setPrintBooking] = useState<Booking | null>(null);

  const isWizardOpen = showNewModal || Boolean(externalOpenNew);
  const closeWizard = () => {
    setShowNewModal(false);
    setStep(1);
    if (onCloseExternalNew) onCloseExternalNew();
  };

  const customers = parties.filter(p => p.type === 'CUSTOMER');
  const cashAndBanks = accounts.filter(a => a.category === 'ASSET' && (a.subCategory.includes('Cash') || a.subCategory.includes('Bank')));

  // 6-step New Booking form state
  const [customerId, setCustomerId] = useState(customers[0]?.id || '');
  const [category, setCategory] = useState<BookingCategory>('UMRAH');
  const [packageId, setPackageId] = useState(packages[0]?.id || '');
  const [destination, setDestination] = useState('Jeddah / Makkah / Madinah');
  const [travelDate, setTravelDate] = useState(new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0]);
  const [returnDate, setReturnDate] = useState(new Date(Date.now() + 28 * 86400000).toISOString().split('T')[0]);
  const [airline, setAirline] = useState('Saudia (SV)');
  const [flightNo, setFlightNo] = useState('SV-701');
  const [pnr, setPnr] = useState('');
  const [hotelMakkah, setHotelMakkah] = useState('Kiswah Towers');
  const [hotelMadinah, setHotelMadinah] = useState('Dar Al Eiman Al Noor');
  const [travellers, setTravellers] = useState([
    { fullName: '', gender: 'MALE', ageGroup: 'ADULT', passportNo: '', passportExpiry: '', dob: '', cnic: '', mahram: 'Self', relation: 'Self', visaStatus: 'NOT_APPLIED' },
  ]);
  const [totalAmount, setTotalAmount] = useState(245000);
  const [totalCost, setTotalCost] = useState(210000);
  const [paidAmount, setPaidAmount] = useState(50000);
  const [depositAccountId, setDepositAccountId] = useState(cashAndBanks[0]?.id || 'acc-1010');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'BANK_TRANSFER' | 'CHEQUE'>('CASH');
  const [notes, setNotes] = useState('');

  const filtered = bookings.filter(b => {
    const matchSearch =
      b.bookingNumber.toLowerCase().includes(search.toLowerCase()) ||
      b.customerName.toLowerCase().includes(search.toLowerCase()) ||
      (b.pnr && b.pnr.toLowerCase().includes(search.toLowerCase())) ||
      (b.packageTitle && b.packageTitle.toLowerCase().includes(search.toLowerCase()));
    const matchStatus = statusFilter === 'ALL' || b.status === statusFilter;
    const matchCat = categoryFilter === 'ALL' || b.category === categoryFilter;
    const matchSrc = sourceFilter === 'ALL' || b.source === sourceFilter;
    const matchPay =
      paymentFilter === 'ALL' ||
      (paymentFilter === 'DUE' && b.balanceDue > 0) ||
      (paymentFilter === 'PAID' && b.balanceDue <= 0);
    return matchSearch && matchStatus && matchCat && matchSrc && matchPay;
  });

  const handleApplyPackage = (id: string) => {
    setPackageId(id);
    const pkg = packages.find(p => p.id === id);
    if (pkg) {
      setCategory(pkg.category as BookingCategory);
      setAirline(pkg.airline || airline);
      setHotelMakkah(pkg.hotelMakkah || '');
      setHotelMadinah(pkg.hotelMadinah || '');
      setTotalAmount(pkg.priceAdult * Math.max(1, travellers.length));
      setTotalCost(Math.round(pkg.priceAdult * 0.85) * Math.max(1, travellers.length));
    }
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    const pkg = packages.find(p => p.id === packageId);
    const cust = customers.find(c => c.id === customerId);
    await createBooking({
      customerId: cust?.id || null,
      customerName: cust?.name || 'Walk-in Client',
      customerPhone: cust?.phone || '',
      category,
      packageId: pkg?.id || null,
      packageTitle: pkg?.title || `${category} Package`,
      status: 'CONFIRMED',
      source: 'OFFICE',
      destination,
      travelDate,
      returnDate,
      airline,
      flightNo,
      pnr: pnr.toUpperCase(),
      hotelMakkah,
      hotelMadinah,
      totalAmount: Number(totalAmount),
      totalCost: Number(totalCost),
      paidAmount: Number(paidAmount),
      depositAccountId,
      paymentMethod,
      notes,
      travellers: travellers.filter(t => t.fullName.trim().length > 0),
    });
    closeWizard();
  };

  const exportCsv = () => {
    const headers = ['Booking #', 'Customer', 'Category', 'Package', 'Travel Date', 'Source', 'Status', 'Total', 'Paid', 'Balance Due'];
    const rows = filtered.map(b => [
      b.bookingNumber, b.customerName, b.category, b.packageTitle || b.destination, b.travelDate, b.source, b.status, b.totalAmount, b.paidAmount, b.balanceDue,
    ]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `TravelLedger_Bookings_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  const detailPilgrims = selectedBooking ? pilgrims.filter(p => p.bookingId === selectedBooking.id) : [];
  const detailVouchers = selectedBooking ? vouchers.filter(v => v.bookingId === selectedBooking.id) : [];

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-cream-950 tracking-tight">Umrah, Hajj & Tour Bookings</h1>
          <p className="text-xs text-cream-500 mt-1">
            6-step booking management, Makkah/Madinah hotels, pilgrim manifests, and online booking requests.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={exportCsv}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-cream-200 text-cream-800 text-xs font-semibold hover:bg-cream-100"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          {hasPerm('addEdit') && (
            <button
              onClick={() => setShowNewModal(true)}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-cream-900 hover:bg-cream-950 text-gold-300 font-bold text-xs shadow-creamy active:scale-[0.98] transition-all"
            >
              <Plus className="w-4 h-4" /> New Booking
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="creamy-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-cream-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Booking #, Client, PNR, Package..."
            className="w-full pl-8 pr-3 py-1.5 bg-cream-50 border border-cream-200 rounded-lg"
          />
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="px-2.5 py-1.5 bg-cream-50 border border-cream-200 rounded-lg font-semibold">
          <option value="ALL">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
        <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className="px-2.5 py-1.5 bg-cream-50 border border-cream-200 rounded-lg font-semibold">
          <option value="ALL">All Categories</option>
          <option value="UMRAH">Umrah</option>
          <option value="HAJJ">Hajj</option>
          <option value="TOUR">Tour</option>
          <option value="VISA">Visa</option>
          <option value="HOTEL">Hotel</option>
          <option value="AIR_TICKET">Air Ticket</option>
        </select>
        <select value={sourceFilter} onChange={e => setSourceFilter(e.target.value)} className="px-2.5 py-1.5 bg-cream-50 border border-cream-200 rounded-lg font-semibold">
          <option value="ALL">Office & Online</option>
          <option value="OFFICE">Office</option>
          <option value="ONLINE">Online Portal</option>
        </select>
        <select value={paymentFilter} onChange={e => setPaymentFilter(e.target.value)} className="px-2.5 py-1.5 bg-cream-50 border border-cream-200 rounded-lg font-semibold">
          <option value="ALL">All Payments</option>
          <option value="DUE">Balance Left</option>
          <option value="PAID">Paid in Full</option>
        </select>
      </div>

      {/* Table */}
      <div className="creamy-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-cream-100/70 border-b border-cream-200 text-cream-600 uppercase text-[10px] font-bold">
              <tr>
                <th className="py-3 px-4">Booking #</th>
                <th className="py-3 px-3">Client</th>
                <th className="py-3 px-3">Category & Hotels</th>
                <th className="py-3 px-3">Travel Dates / PNR</th>
                <th className="py-3 px-3 text-center">Pax</th>
                <th className="py-3 px-3 text-right">Total</th>
                <th className="py-3 px-3 text-right">Balance</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {filtered.map(b => {
                const paxCount = pilgrims.filter(p => p.bookingId === b.id).length;
                return (
                  <tr key={b.id} className="hover:bg-cream-50/70">
                    <td className="py-3 px-4">
                      <div className="font-mono font-bold text-cream-950">{b.bookingNumber}</div>
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${b.source === 'ONLINE' ? 'bg-sky-100 text-sky-800' : 'bg-cream-100 text-cream-600'}`}>
                        {b.source}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-cream-900">{b.customerName}</div>
                      <div className="text-[11px] text-cream-500">{b.customerPhone}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-cream-800">{b.category} — {b.packageTitle || b.destination}</div>
                      {(b.hotelMakkah || b.hotelMadinah) && (
                        <div className="text-[11px] text-cream-500">Makkah: {b.hotelMakkah || '-'} • Madinah: {b.hotelMadinah || '-'}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px]">
                      <div>{b.travelDate || '-'} → {b.returnDate || '-'}</div>
                      <div className="text-cream-500">{b.airline} {b.pnr ? `• PNR ${b.pnr}` : ''}</div>
                    </td>
                    <td className="py-3 px-3 text-center font-bold">{paxCount}</td>
                    <td className="py-3 px-3 text-right font-mono font-bold">{formatMoney(b.totalAmount)}</td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-rose-700">{formatMoney(b.balanceDue)}</td>
                    <td className="py-3 px-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        b.status === 'CONFIRMED' ? 'bg-emerald-100 text-emerald-800' :
                        b.status === 'PENDING' ? 'bg-amber-100 text-amber-800' :
                        b.status === 'COMPLETED' ? 'bg-sky-100 text-sky-800' : 'bg-rose-100 text-rose-800'
                      }`}>
                        {b.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => setSelectedBooking(b)}
                          className="p-1.5 rounded-lg bg-cream-100 hover:bg-gold-100 text-cream-800"
                          title="View Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setPrintBooking(b)}
                          className="p-1.5 rounded-lg bg-cream-100 hover:bg-gold-100 text-cream-800"
                          title="Print Confirmation"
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

      {/* 6-Step New Booking Wizard Modal */}
      {isWizardOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-cream-200 shadow-creamy-lg max-w-2xl w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-cream-200">
              <div>
                <h3 className="text-base font-extrabold text-cream-950 flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-gold-600" />
                  <span>New Travel Booking — Step {step} of 6</span>
                </h3>
                <div className="flex gap-1.5 mt-2">
                  {['1. Client', '2. Trip', '3. Hotels', '4. Travellers', '5. Pricing', '6. Payment'].map((lbl, idx) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => setStep(idx + 1)}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        step === idx + 1 ? 'bg-cream-900 text-gold-300' : 'bg-cream-100 text-cream-600'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
              <button onClick={closeWizard} className="text-cream-400 hover:text-cream-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitBooking} className="space-y-4 text-xs">
              {step === 1 && (
                <div className="space-y-3">
                  <label className="font-bold text-cream-700 block">Select Client Account (B2C / B2B)</label>
                  <select value={customerId} onChange={e => setCustomerId(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl font-bold">
                    {customers.map(c => (
                      <option key={c.id} value={c.id}>{c.name} ({c.segment} • {c.phone})</option>
                    ))}
                  </select>
                  <label className="font-bold text-cream-700 block">Booking Category</label>
                  <select value={category} onChange={e => setCategory(e.target.value as BookingCategory)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl font-bold">
                    <option value="UMRAH">Umrah</option>
                    <option value="HAJJ">Hajj</option>
                    <option value="TOUR">Tour Package</option>
                    <option value="VISA">Visa</option>
                    <option value="HOTEL">Hotel</option>
                    <option value="AIR_TICKET">Air Ticket</option>
                  </select>
                </div>
              )}

              {step === 2 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="font-bold text-cream-700 block mb-1">Package Template (Optional)</label>
                    <select value={packageId} onChange={e => handleApplyPackage(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl font-semibold">
                      <option value="">Custom Trip</option>
                      {packages.map(p => (
                        <option key={p.id} value={p.id}>{p.title} ({formatMoney(p.priceAdult)}/adult)</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-cream-700 block mb-1">Destination</label>
                    <input value={destination} onChange={e => setDestination(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl" />
                  </div>
                  <div>
                    <label className="font-bold text-cream-700 block mb-1">Airline & Flight / PNR</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input value={airline} onChange={e => setAirline(e.target.value)} placeholder="Airline" className="px-2.5 py-2 bg-cream-50 border border-cream-200 rounded-xl" />
                      <input value={pnr} onChange={e => setPnr(e.target.value)} placeholder="PNR" className="px-2.5 py-2 bg-cream-50 border border-cream-200 rounded-xl font-mono uppercase" />
                    </div>
                  </div>
                  <div>
                    <label className="font-bold text-cream-700 block mb-1">Departure Date</label>
                    <input type="date" value={travelDate} onChange={e => setTravelDate(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl" />
                  </div>
                  <div>
                    <label className="font-bold text-cream-700 block mb-1">Return Date</label>
                    <input type="date" value={returnDate} onChange={e => setReturnDate(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl" />
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-cream-700 block mb-1">Makkah Hotel</label>
                    <input value={hotelMakkah} onChange={e => setHotelMakkah(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl" />
                  </div>
                  <div>
                    <label className="font-bold text-cream-700 block mb-1">Madinah Hotel</label>
                    <input value={hotelMadinah} onChange={e => setHotelMadinah(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="font-bold text-cream-700 block mb-1">Flight Number & Special Notes</label>
                    <input value={flightNo} onChange={e => setFlightNo(e.target.value)} placeholder="Flight # e.g. SV-701" className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl mb-2" />
                    <textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Transport, room sharing, wheelchair notes..." className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl" rows={2} />
                  </div>
                </div>
              )}

              {step === 4 && (
                <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                  {travellers.map((t, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-cream-50 border border-cream-200 grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <input
                        placeholder="Full Name (Passport)"
                        value={t.fullName}
                        onChange={e => {
                          const next = [...travellers];
                          next[idx].fullName = e.target.value;
                          setTravellers(next);
                        }}
                        className="col-span-2 px-2.5 py-1.5 bg-white border border-cream-200 rounded-lg font-bold uppercase"
                      />
                      <select
                        value={t.gender}
                        onChange={e => {
                          const next = [...travellers];
                          next[idx].gender = e.target.value;
                          setTravellers(next);
                        }}
                        className="px-2 py-1.5 bg-white border border-cream-200 rounded-lg"
                      >
                        <option value="MALE">Male</option>
                        <option value="FEMALE">Female</option>
                      </select>
                      <select
                        value={t.ageGroup}
                        onChange={e => {
                          const next = [...travellers];
                          next[idx].ageGroup = e.target.value;
                          setTravellers(next);
                        }}
                        className="px-2 py-1.5 bg-white border border-cream-200 rounded-lg"
                      >
                        <option value="ADULT">Adult</option>
                        <option value="CHILD">Child</option>
                        <option value="INFANT">Infant</option>
                      </select>
                      <input
                        placeholder="Passport #"
                        value={t.passportNo}
                        onChange={e => {
                          const next = [...travellers];
                          next[idx].passportNo = e.target.value;
                          setTravellers(next);
                        }}
                        className="px-2.5 py-1.5 bg-white border border-cream-200 rounded-lg font-mono"
                      />
                      <input
                        placeholder="CNIC"
                        value={t.cnic}
                        onChange={e => {
                          const next = [...travellers];
                          next[idx].cnic = e.target.value;
                          setTravellers(next);
                        }}
                        className="px-2.5 py-1.5 bg-white border border-cream-200 rounded-lg font-mono"
                      />
                      <input
                        placeholder="Mahram / Relation"
                        value={t.mahram}
                        onChange={e => {
                          const next = [...travellers];
                          next[idx].mahram = e.target.value;
                          setTravellers(next);
                        }}
                        className="px-2.5 py-1.5 bg-white border border-cream-200 rounded-lg"
                      />
                      <select
                        value={t.visaStatus}
                        onChange={e => {
                          const next = [...travellers];
                          next[idx].visaStatus = e.target.value;
                          setTravellers(next);
                        }}
                        className="px-2 py-1.5 bg-white border border-cream-200 rounded-lg font-semibold"
                      >
                        <option value="NOT_APPLIED">Visa: Not Applied</option>
                        <option value="APPLIED">Visa: Applied</option>
                        <option value="ISSUED">Visa: Issued</option>
                      </select>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setTravellers([
                        ...travellers,
                        { fullName: '', gender: 'MALE', ageGroup: 'ADULT', passportNo: '', passportExpiry: '', dob: '', cnic: '', mahram: 'Self', relation: 'Family', visaStatus: 'NOT_APPLIED' },
                      ])
                    }
                    className="px-3 py-1.5 rounded-lg bg-gold-100 text-gold-900 font-bold"
                  >
                    + Add Another Traveller / Pilgrim
                  </button>
                </div>
              )}

              {step === 5 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="font-bold text-cream-700 block mb-1">Total Client Price</label>
                    <input type="number" value={totalAmount} onChange={e => setTotalAmount(Number(e.target.value))} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl font-mono font-bold" />
                  </div>
                  <div>
                    <label className="font-bold text-cream-700 block mb-1">Estimated Supplier Cost</label>
                    <input type="number" value={totalCost} onChange={e => setTotalCost(Number(e.target.value))} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl font-mono font-bold" />
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div className="text-[10px] font-bold text-emerald-700 uppercase">Expected Profit</div>
                    <div className="text-lg font-extrabold font-mono text-emerald-900">{formatMoney(totalAmount - totalCost)}</div>
                  </div>
                </div>
              )}

              {step === 6 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="font-bold text-cream-700 block mb-1">Advance Received Now</label>
                    <input type="number" value={paidAmount} onChange={e => setPaidAmount(Number(e.target.value))} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl font-mono font-bold" />
                  </div>
                  <div>
                    <label className="font-bold text-cream-700 block mb-1">Deposit Cash / Bank Account</label>
                    <select value={depositAccountId} onChange={e => setDepositAccountId(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl font-semibold">
                      {cashAndBanks.map(a => (
                        <option key={a.id} value={a.id}>{a.code} - {a.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-cream-700 block mb-1">Method</label>
                    <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value as any)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl font-semibold">
                      <option value="CASH">Cash</option>
                      <option value="BANK_TRANSFER">Bank Transfer</option>
                      <option value="CHEQUE">Cheque</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-cream-200">
                <button
                  type="button"
                  disabled={step === 1}
                  onClick={() => setStep(s => Math.max(1, s - 1))}
                  className="flex items-center gap-1 px-3 py-2 rounded-xl border border-cream-200 text-cream-700 font-bold disabled:opacity-40"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
                {step < 6 ? (
                  <button
                    type="button"
                    onClick={() => setStep(s => Math.min(6, s + 1))}
                    className="flex items-center gap-1 px-4 py-2 rounded-xl bg-cream-900 text-gold-300 font-bold"
                  >
                    Next Step <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gold-500 hover:bg-gold-600 text-white font-bold shadow-creamy"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Confirm & Post Booking
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Booking Detail Modal */}
      {selectedBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-cream-200 shadow-creamy-lg max-w-3xl w-full p-6 space-y-5 my-8 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-cream-200">
              <div>
                <span className="font-mono font-bold text-gold-700">{selectedBooking.bookingNumber}</span>
                <h3 className="text-lg font-extrabold text-cream-950">{selectedBooking.customerName} — {selectedBooking.packageTitle || selectedBooking.category}</h3>
              </div>
              <button onClick={() => setSelectedBooking(null)}><X className="w-5 h-5 text-cream-500" /></button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-cream-50 border border-cream-200">
                <div className="text-[10px] font-bold text-cream-500 uppercase">Booking Total</div>
                <div className="text-sm font-extrabold font-mono mt-0.5">{formatMoney(selectedBooking.totalAmount)}</div>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="text-[10px] font-bold text-emerald-700 uppercase">Received</div>
                <div className="text-sm font-extrabold font-mono text-emerald-900 mt-0.5">{formatMoney(selectedBooking.paidAmount)}</div>
              </div>
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                <div className="text-[10px] font-bold text-rose-700 uppercase">Balance Due</div>
                <div className="text-sm font-extrabold font-mono text-rose-900 mt-0.5">{formatMoney(selectedBooking.balanceDue)}</div>
              </div>
              <div className="p-3 rounded-xl bg-gold-50 border border-gold-200">
                <div className="text-[10px] font-bold text-gold-700 uppercase">Status</div>
                <select
                  value={selectedBooking.status}
                  onChange={async (e) => {
                    const st = e.target.value as BookingStatus;
                    await updateBooking(selectedBooking.id, { status: st });
                    setSelectedBooking({ ...selectedBooking, status: st });
                  }}
                  className="mt-0.5 w-full bg-white border border-gold-300 rounded-lg px-2 py-1 font-bold"
                >
                  <option value="PENDING">PENDING</option>
                  <option value="CONFIRMED">CONFIRMED</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </div>
            </div>

            <div>
              <h4 className="font-bold text-cream-950 mb-2 flex items-center gap-1.5"><Users className="w-4 h-4 text-gold-600" /> Pilgrims / Travellers ({detailPilgrims.length})</h4>
              <div className="border border-cream-200 rounded-xl overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-cream-100/70 text-[10px] font-bold uppercase text-cream-600">
                    <tr>
                      <th className="py-2 px-3">Name</th>
                      <th className="py-2 px-3">Passport #</th>
                      <th className="py-2 px-3">CNIC / Mahram</th>
                      <th className="py-2 px-3">Visa Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cream-100">
                    {detailPilgrims.map(p => (
                      <tr key={p.id}>
                        <td className="py-2 px-3 font-bold">{p.fullName} ({p.gender}/{p.ageGroup})</td>
                        <td className="py-2 px-3 font-mono">{p.passportNo || '-'}</td>
                        <td className="py-2 px-3">{p.cnic || '-'} / {p.mahram || '-'}</td>
                        <td className="py-2 px-3 font-bold">{p.visaStatus}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {detailVouchers.length > 0 && (
              <div>
                <h4 className="font-bold text-cream-950 mb-2">Linked Accounting Vouchers</h4>
                <div className="space-y-1">
                  {detailVouchers.map(v => (
                    <div key={v.id} className="p-2 rounded-lg bg-cream-50 border border-cream-200 flex justify-between font-mono">
                      <span>{v.voucherNumber} • {v.narration}</span>
                      <span className="font-bold">{formatMoney(v.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Printable Booking Modal */}
      {printBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-8 space-y-4 my-8 print:shadow-none">
            <div className="flex justify-between items-center pb-3 border-b print:hidden">
              <span className="text-xs font-bold uppercase text-cream-500">Booking Confirmation Sheet</span>
              <div className="flex gap-2">
                <button onClick={() => window.print()} className="px-4 py-1.5 rounded-xl bg-gold-500 text-white font-bold text-xs flex items-center gap-1">
                  <Printer className="w-3.5 h-3.5" /> Print / Save PDF
                </button>
                <button onClick={() => setPrintBooking(null)} className="p-1.5 rounded-xl border border-cream-200"><X className="w-4 h-4" /></button>
              </div>
            </div>
            <div className="border-2 border-cream-900 rounded-xl p-6 space-y-4 text-xs">
              <div className="flex justify-between border-b-2 border-cream-900 pb-4">
                <div>
                  <h2 className="text-xl font-extrabold text-cream-950">{agencyProfile.agencyName}</h2>
                  <p className="text-cream-600">{agencyProfile.tagline} • {agencyProfile.licenseNo}</p>
                  <p className="text-cream-500">{agencyProfile.address} • {agencyProfile.phone}</p>
                </div>
                <div className="text-right font-mono">
                  <div className="px-2 py-1 bg-cream-100 font-bold rounded">BOOKING CONFIRMATION</div>
                  <div className="text-base font-extrabold mt-1">{printBooking.bookingNumber}</div>
                  <div>Status: {printBooking.status}</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 bg-cream-50 p-3 rounded-lg border border-cream-200">
                <div><strong>Client:</strong> {printBooking.customerName} ({printBooking.customerPhone})</div>
                <div><strong>Package:</strong> {printBooking.packageTitle || printBooking.category}</div>
                <div><strong>Travel Dates:</strong> {printBooking.travelDate} to {printBooking.returnDate}</div>
                <div><strong>Airline / PNR:</strong> {printBooking.airline} / {printBooking.pnr || 'TBA'}</div>
                <div><strong>Makkah Hotel:</strong> {printBooking.hotelMakkah || '-'}</div>
                <div><strong>Madinah Hotel:</strong> {printBooking.hotelMadinah || '-'}</div>
              </div>
              <div className="flex justify-between font-mono text-sm border-t pt-3">
                <span>Total: <strong>{formatMoney(printBooking.totalAmount)}</strong></span>
                <span>Paid: <strong className="text-emerald-700">{formatMoney(printBooking.paidAmount)}</strong></span>
                <span>Balance Due: <strong className="text-rose-700">{formatMoney(printBooking.balanceDue)}</strong></span>
              </div>
              <div className="text-[11px] text-cream-500 border-t pt-3">
                <div><strong>Bank:</strong> {agencyProfile.bankDetails}</div>
                <div className="mt-1">{agencyProfile.invoiceTerms}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
