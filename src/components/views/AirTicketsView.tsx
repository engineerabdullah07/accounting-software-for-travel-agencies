import React, { useState } from 'react';
import { useAccounting } from '../../context/AccountingContext';
import { AirTicket, TicketStatus } from '../../types';
import { Plane, Plus, Search, Eye, MessageCircle, Printer, X, Clock } from 'lucide-react';

interface AirTicketsViewProps {
  externalOpenNew?: boolean;
  onCloseExternalNew?: () => void;
}

export const AirTicketsView: React.FC<AirTicketsViewProps> = ({ externalOpenNew, onCloseExternalNew }) => {
  const { airTickets, parties, bookings, agencyProfile, createTicket, updateTicket, formatMoney, hasPerm } = useAccounting();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [segmentFilter, setSegmentFilter] = useState('ALL');
  const [showNew, setShowNew] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<AirTicket | null>(null);

  const isOpen = showNew || Boolean(externalOpenNew);
  const closeNew = () => {
    setShowNew(false);
    if (onCloseExternalNew) onCloseExternalNew();
  };

  const customers = parties.filter(p => p.type === 'CUSTOMER');
  const suppliers = parties.filter(p => p.type === 'SUPPLIER');

  // New Ticket State
  const [pnr, setPnr] = useState('');
  const [airline, setAirline] = useState('Emirates (EK)');
  const [airlinePnr, setAirlinePnr] = useState('');
  const [gds, setGds] = useState('SABRE');
  const [status, setStatus] = useState<TicketStatus>('ISSUED');
  const [timeLimit, setTimeLimit] = useState('');
  const [tripType, setTripType] = useState<'ONE_WAY' | 'ROUND_TRIP' | 'MULTI_CITY'>('ROUND_TRIP');
  const [cabin, setCabin] = useState<'ECONOMY' | 'PREMIUM_ECONOMY' | 'BUSINESS' | 'FIRST'>('ECONOMY');
  const [baggage, setBaggage] = useState('30 KG');
  const [farePackage, setFarePackage] = useState<'SAVER' | 'VALUE' | 'FLEX'>('VALUE');
  const [refundPolicy, setRefundPolicy] = useState('Refundable with airline charges');
  const [refundCharges, setRefundCharges] = useState(20000);
  const [dateChangeFee, setDateChangeFee] = useState(12000);
  const [customerId, setCustomerId] = useState(customers[0]?.id || '');
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || '');
  const [bookingId, setBookingId] = useState('');
  const [segments, setSegments] = useState([
    { from: 'LHE', to: 'DXB', flight: 'EK625', date: new Date().toISOString().split('T')[0], dep: '09:40', arr: '12:15', rbd: 'K' },
  ]);
  const [passengers, setPassengers] = useState([
    { name: 'MR PASSENGER / NAME', type: 'ADT' as const, passport: 'AB123456', eticket: '176-0000000001', fare: 120000, tax: 45000, cost: 165000, sell: 185000 },
  ]);

  const filtered = airTickets.filter(t => {
    const cust = parties.find(p => p.id === t.customerId);
    const matchSearch =
      t.pnr.toLowerCase().includes(search.toLowerCase()) ||
      t.ticketRef.toLowerCase().includes(search.toLowerCase()) ||
      t.customerName.toLowerCase().includes(search.toLowerCase()) ||
      t.airline.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === 'ALL' || t.status === statusFilter;
    const matchSeg = segmentFilter === 'ALL' || cust?.segment === segmentFilter;
    return matchSearch && matchStatus && matchSeg;
  });

  const totalSale = filtered.reduce((s, t) => s + t.totalSale, 0);
  const totalProfit = filtered.reduce((s, t) => s + t.profit, 0);
  const onHoldCount = airTickets.filter(t => t.status === 'ON_HOLD').length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await createTicket({
      pnr,
      airline,
      airlinePnr,
      gds,
      status,
      timeLimit,
      tripType,
      cabin,
      baggage,
      farePackage,
      refundPolicy,
      refundCharges: Number(refundCharges),
      dateChangeFee: Number(dateChangeFee),
      customerId,
      supplierId: supplierId || null,
      bookingId: bookingId || null,
      segments,
      passengers,
    });
    setPnr('');
    closeNew();
  };

  const shareWhatsApp = (t: AirTicket) => {
    const cust = parties.find(p => p.id === t.customerId);
    const phone = (cust?.phone || '').replace(/\D/g, '').replace(/^0/, '92');
    const route = t.segments.map(s => `${s.from}-${s.to} (${s.flight} on ${s.date})`).join(' | ');
    const pax = t.passengers.map(p => `${p.name} [${p.eticket}]`).join(', ');
    const msg = `*${agencyProfile.agencyName}* - E-Ticket Summary%0APNR: *${t.pnr}* (${t.airline})%0AStatus: ${t.status}%0AFlights: ${route}%0APassengers: ${pax}%0ABaggage: ${t.baggage}%0ATotal: ${formatMoney(t.totalSale)}`;
    window.open(`https://wa.me/${phone}?text=${msg}`, '_blank');
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-cream-950 tracking-tight">Air Tickets & PNR Register</h1>
          <p className="text-xs text-cream-500 mt-1">
            Track GDS PNRs, On-Hold time limits, multi-sector legs, fare rules, per-passenger e-tickets, and WhatsApp sharing.
          </p>
        </div>
        {hasPerm('addEdit') && (
          <button
            onClick={() => setShowNew(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold-500 hover:bg-gold-600 text-white font-bold text-xs shadow-creamy"
          >
            <Plus className="w-4 h-4" /> New Air Ticket
          </button>
        )}
      </div>

      {/* Summary KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div className="creamy-card p-4">
          <div className="text-[10px] font-bold text-cream-500 uppercase">Total Tickets</div>
          <div className="text-xl font-extrabold text-cream-950 mt-1">{filtered.length}</div>
        </div>
        <div className="creamy-card p-4">
          <div className="text-[10px] font-bold text-cream-500 uppercase">Ticket Sales</div>
          <div className="text-xl font-extrabold font-mono text-cream-950 mt-1">{formatMoney(totalSale)}</div>
        </div>
        <div className="creamy-card p-4">
          <div className="text-[10px] font-bold text-cream-500 uppercase">Ticketing Margin</div>
          <div className="text-xl font-extrabold font-mono text-emerald-700 mt-1">{formatMoney(totalProfit)}</div>
        </div>
        <div className="creamy-card p-4 border-rose-200 bg-rose-50/40">
          <div className="text-[10px] font-bold text-rose-700 uppercase">On Hold PNRs</div>
          <div className="text-xl font-extrabold text-rose-900 mt-1">{onHoldCount}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="creamy-card p-4 flex flex-wrap gap-3 items-center justify-between text-xs">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-cream-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search PNR, Ticket Ref, Airline, Client..."
            className="w-full pl-8 pr-3 py-1.5 bg-cream-50 border border-cream-200 rounded-lg"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="px-2.5 py-1.5 bg-cream-50 border border-cream-200 rounded-lg font-semibold">
            <option value="ALL">All Statuses</option>
            <option value="ON_HOLD">On Hold</option>
            <option value="ISSUED">Issued</option>
            <option value="REISSUED">Reissued</option>
            <option value="REFUNDED">Refunded</option>
            <option value="VOID">Void</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
          <select value={segmentFilter} onChange={e => setSegmentFilter(e.target.value)} className="px-2.5 py-1.5 bg-cream-50 border border-cream-200 rounded-lg font-semibold">
            <option value="ALL">B2B & B2C</option>
            <option value="B2B">B2B Agents</option>
            <option value="B2C">B2C Clients</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="creamy-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-cream-100/70 border-b border-cream-200 text-cream-600 uppercase text-[10px] font-bold">
              <tr>
                <th className="py-3 px-4">PNR / Ref</th>
                <th className="py-3 px-3">Airline & GDS</th>
                <th className="py-3 px-3">Client / Supplier</th>
                <th className="py-3 px-3">Route & Pax</th>
                <th className="py-3 px-3 text-right">Sale / Profit</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {filtered.map(t => (
                <tr key={t.id} className="hover:bg-cream-50/70">
                  <td className="py-3 px-4 font-mono">
                    <div className="font-extrabold text-sm text-cream-950">{t.pnr}</div>
                    <div className="text-[10px] text-cream-500">{t.ticketRef} • {t.issueDate}</div>
                    {t.status === 'ON_HOLD' && t.timeLimit && (
                      <div className="text-[10px] font-bold text-rose-700 flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3" /> {t.timeLimit}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-bold">{t.airline}</div>
                    <div className="text-[10px] text-cream-500">{t.gds} • {t.cabin} • {t.farePackage}</div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-bold text-cream-900">{t.customerName}</div>
                    <div className="text-[10px] text-cream-500">Sup: {t.supplierName}</div>
                  </td>
                  <td className="py-3 px-3 text-[11px]">
                    <div className="font-mono font-semibold">
                      {t.segments.map(s => `${s.from}-${s.to}`).join(' / ') || '-'}
                    </div>
                    <div className="text-cream-500">{t.passengers.length} pax ({t.passengers[0]?.name || ''})</div>
                  </td>
                  <td className="py-3 px-3 text-right font-mono">
                    <div className="font-bold text-cream-950">{formatMoney(t.totalSale)}</div>
                    <div className="text-[10px] text-emerald-700 font-bold">+{formatMoney(t.profit)}</div>
                  </td>
                  <td className="py-3 px-3 text-center">
                    <select
                      value={t.status}
                      disabled={!hasPerm('addEdit')}
                      onChange={e => updateTicket(t.id, { status: e.target.value as TicketStatus })}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${
                        t.status === 'ISSUED' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' :
                        t.status === 'ON_HOLD' ? 'bg-rose-50 border-rose-300 text-rose-800' :
                        'bg-cream-100 border-cream-200 text-cream-800'
                      }`}
                    >
                      <option value="ON_HOLD">ON HOLD</option>
                      <option value="ISSUED">ISSUED</option>
                      <option value="REISSUED">REISSUED</option>
                      <option value="REFUNDED">REFUNDED</option>
                      <option value="VOID">VOID</option>
                      <option value="CANCELLED">CANCELLED</option>
                    </select>
                  </td>
                  <td className="py-3 px-4 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <button onClick={() => setSelectedTicket(t)} className="p-1.5 rounded-lg bg-cream-100 hover:bg-gold-100" title="View / Print Strip">
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => shareWhatsApp(t)} className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700" title="Share on WhatsApp">
                        <MessageCircle className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Air Ticket Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-cream-200 shadow-creamy-lg max-w-3xl w-full p-6 space-y-4 my-8 text-xs">
            <div className="flex justify-between items-center pb-3 border-b">
              <h3 className="text-base font-extrabold text-cream-950 flex items-center gap-2"><Plane className="w-4 h-4 text-gold-600" /> Issue / Log Air Ticket</h3>
              <button onClick={closeNew}><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="font-bold block mb-1">GDS PNR *</label>
                  <input required value={pnr} onChange={e => setPnr(e.target.value)} placeholder="e.g. EK91AB" className="w-full px-2.5 py-1.5 bg-cream-50 border border-cream-200 rounded-lg font-mono uppercase font-bold" />
                </div>
                <div>
                  <label className="font-bold block mb-1">Airline</label>
                  <select value={airline} onChange={e => setAirline(e.target.value)} className="w-full px-2.5 py-1.5 bg-cream-50 border border-cream-200 rounded-lg font-semibold">
                    {['Emirates (EK)', 'Saudia (SV)', 'PIA (PK)', 'Airblue (PA)', 'SereneAir (ER)', 'Flynas (XY)', 'Qatar Airways (QR)', 'Etihad (EY)', 'Turkish (TK)', 'Flydubai (FZ)', 'British Airways (BA)'].map(a => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold block mb-1">Status</label>
                  <select value={status} onChange={e => setStatus(e.target.value as TicketStatus)} className="w-full px-2.5 py-1.5 bg-cream-50 border border-cream-200 rounded-lg font-bold">
                    <option value="ISSUED">ISSUED</option>
                    <option value="ON_HOLD">ON HOLD</option>
                    <option value="REISSUED">REISSUED</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold block mb-1">Time Limit (If Hold)</label>
                  <input value={timeLimit} onChange={e => setTimeLimit(e.target.value)} placeholder="2026-12-04 18:00" className="w-full px-2.5 py-1.5 bg-cream-50 border border-cream-200 rounded-lg" />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="font-bold block mb-1">Client</label>
                  <select value={customerId} onChange={e => setCustomerId(e.target.value)} className="w-full px-2.5 py-1.5 bg-cream-50 border border-cream-200 rounded-lg font-bold">
                    {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="font-bold block mb-1">Supplier / Consolidator</label>
                  <select value={supplierId} onChange={e => setSupplierId(e.target.value)} className="w-full px-2.5 py-1.5 bg-cream-50 border border-cream-200 rounded-lg">
                    <option value="">Own / Direct</option>
                    {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="font-bold block mb-1">Fare Package / Cabin</label>
                  <div className="grid grid-cols-2 gap-1">
                    <select value={farePackage} onChange={e => setFarePackage(e.target.value as any)} className="px-2 py-1.5 bg-cream-50 border border-cream-200 rounded-lg">
                      <option value="SAVER">Saver</option>
                      <option value="VALUE">Value</option>
                      <option value="FLEX">Flex</option>
                    </select>
                    <select value={cabin} onChange={e => setCabin(e.target.value as any)} className="px-2 py-1.5 bg-cream-50 border border-cream-200 rounded-lg">
                      <option value="ECONOMY">Eco</option>
                      <option value="BUSINESS">Biz</option>
                      <option value="FIRST">First</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="font-bold block mb-1">Baggage / GDS</label>
                  <div className="grid grid-cols-2 gap-1">
                    <input value={baggage} onChange={e => setBaggage(e.target.value)} className="px-2 py-1.5 bg-cream-50 border border-cream-200 rounded-lg" />
                    <select value={gds} onChange={e => setGds(e.target.value)} className="px-2 py-1.5 bg-cream-50 border border-cream-200 rounded-lg">
                      <option value="SABRE">Sabre</option>
                      <option value="AMADEUS">Amadeus</option>
                      <option value="GALILEO">Galileo</option>
                      <option value="NDC">NDC</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Flight Segments */}
              <div className="p-3 rounded-xl bg-cream-50 border border-cream-200 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-cream-800">Flight Legs (Segments)</span>
                  <button type="button" onClick={() => setSegments([...segments, { from: 'DXB', to: 'LHR', flight: 'EK003', date: segments[0].date, dep: '14:00', arr: '18:00', rbd: 'K' }])} className="text-[11px] font-bold text-gold-700">+ Add Leg</button>
                </div>
                {segments.map((seg, i) => (
                  <div key={i} className="grid grid-cols-6 gap-2">
                    <input placeholder="From" value={seg.from} onChange={e => { const n = [...segments]; n[i].from = e.target.value.toUpperCase(); setSegments(n); }} className="px-2 py-1 bg-white border rounded font-mono uppercase" />
                    <input placeholder="To" value={seg.to} onChange={e => { const n = [...segments]; n[i].to = e.target.value.toUpperCase(); setSegments(n); }} className="px-2 py-1 bg-white border rounded font-mono uppercase" />
                    <input placeholder="Flight" value={seg.flight} onChange={e => { const n = [...segments]; n[i].flight = e.target.value.toUpperCase(); setSegments(n); }} className="px-2 py-1 bg-white border rounded font-mono uppercase" />
                    <input type="date" value={seg.date} onChange={e => { const n = [...segments]; n[i].date = e.target.value; setSegments(n); }} className="px-2 py-1 bg-white border rounded" />
                    <input placeholder="Dep" value={seg.dep} onChange={e => { const n = [...segments]; n[i].dep = e.target.value; setSegments(n); }} className="px-2 py-1 bg-white border rounded font-mono" />
                    <input placeholder="Arr" value={seg.arr} onChange={e => { const n = [...segments]; n[i].arr = e.target.value; setSegments(n); }} className="px-2 py-1 bg-white border rounded font-mono" />
                  </div>
                ))}
              </div>

              {/* Passengers & Fares */}
              <div className="p-3 rounded-xl bg-cream-50 border border-cream-200 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-cream-800">Passengers & Fares</span>
                  <button type="button" onClick={() => setPassengers([...passengers, { name: '', type: 'ADT', passport: '', eticket: '', fare: 120000, tax: 45000, cost: 165000, sell: 185000 }])} className="text-[11px] font-bold text-gold-700">+ Add Pax</button>
                </div>
                {passengers.map((p, i) => (
                  <div key={i} className="grid grid-cols-6 gap-2">
                    <input placeholder="Pax Name" value={p.name} onChange={e => { const n = [...passengers]; n[i].name = e.target.value.toUpperCase(); setPassengers(n); }} className="col-span-2 px-2 py-1 bg-white border rounded font-bold uppercase" />
                    <input placeholder="E-Ticket #" value={p.eticket} onChange={e => { const n = [...passengers]; n[i].eticket = e.target.value; setPassengers(n); }} className="px-2 py-1 bg-white border rounded font-mono" />
                    <input placeholder="Passport" value={p.passport} onChange={e => { const n = [...passengers]; n[i].passport = e.target.value; setPassengers(n); }} className="px-2 py-1 bg-white border rounded font-mono" />
                    <input type="number" placeholder="Cost" value={p.cost} onChange={e => { const n = [...passengers]; n[i].cost = Number(e.target.value); setPassengers(n); }} className="px-2 py-1 bg-white border rounded font-mono" />
                    <input type="number" placeholder="Sell" value={p.sell} onChange={e => { const n = [...passengers]; n[i].sell = Number(e.target.value); setPassengers(n); }} className="px-2 py-1 bg-white border rounded font-mono font-bold" />
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <button type="button" onClick={closeNew} className="px-4 py-2 rounded-xl border border-cream-200 font-bold">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-gold-500 hover:bg-gold-600 text-white font-bold shadow-creamy">Save Air Ticket</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Ticket Detail & Print Strip Modal */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 my-8 text-xs">
            <div className="flex justify-between items-center pb-3 border-b print:hidden">
              <span className="font-bold uppercase text-cream-500">Ticket Itinerary & Fare Strip</span>
              <div className="flex gap-2">
                <button onClick={() => shareWhatsApp(selectedTicket)} className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold flex items-center gap-1">
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                </button>
                <button onClick={() => window.print()} className="px-3 py-1.5 rounded-xl bg-gold-500 text-white font-bold flex items-center gap-1">
                  <Printer className="w-3.5 h-3.5" /> Print
                </button>
                <button onClick={() => setSelectedTicket(null)} className="p-1.5 rounded-xl border"><X className="w-4 h-4" /></button>
              </div>
            </div>

            <div className="border-2 border-cream-900 rounded-xl p-5 space-y-4">
              <div className="flex justify-between items-start border-b pb-3">
                <div>
                  <h2 className="text-lg font-extrabold text-cream-950">{agencyProfile.agencyName}</h2>
                  <div className="text-cream-500">{selectedTicket.airline} • GDS: {selectedTicket.gds} • Cabin: {selectedTicket.cabin}</div>
                </div>
                <div className="text-right font-mono">
                  <div className="text-lg font-extrabold">PNR: {selectedTicket.pnr}</div>
                  <div>{selectedTicket.ticketRef} • {selectedTicket.status}</div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="font-bold text-cream-700 uppercase text-[10px]">Flight Itinerary</div>
                {selectedTicket.segments.map((s, i) => (
                  <div key={i} className="p-2.5 rounded-xl bg-cream-50 border border-cream-200 flex items-center justify-between font-mono">
                    <span className="font-extrabold text-cream-950">{s.from} → {s.to}</span>
                    <span>{s.flight} • {s.date}</span>
                    <span>{s.dep} - {s.arr} (RBD {s.rbd})</span>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <div className="font-bold text-cream-700 uppercase text-[10px]">Passengers</div>
                {selectedTicket.passengers.map((p, i) => (
                  <div key={i} className="p-2 rounded-lg border border-cream-200 flex justify-between font-mono">
                    <span className="font-bold">{p.name} ({p.type})</span>
                    <span>Passport: {p.passport || '-'} • E-Ticket: {p.eticket}</span>
                    <span className="font-bold">{formatMoney(p.sell)}</span>
                  </div>
                ))}
              </div>

              <div className="text-[11px] text-cream-600 pt-2 border-t flex justify-between">
                <span>Baggage: <strong>{selectedTicket.baggage}</strong> • Fare: <strong>{selectedTicket.farePackage}</strong></span>
                <span>Refund Fee: {formatMoney(selectedTicket.refundCharges)} • Change Fee: {formatMoney(selectedTicket.dateChangeFee)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
