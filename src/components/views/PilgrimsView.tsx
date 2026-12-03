import React, { useState } from 'react';
import { useAccounting } from '../../context/AccountingContext';
import { VisaStatus } from '../../types';
import { UserCheck, Search, Plus, X, Download } from 'lucide-react';

export const PilgrimsView: React.FC = () => {
  const { pilgrims, bookings, addPilgrim, updatePilgrim, hasPerm } = useAccounting();
  const [search, setSearch] = useState('');
  const [visaFilter, setVisaFilter] = useState('ALL');
  const [showAdd, setShowAdd] = useState(false);

  const [bookingId, setBookingId] = useState(bookings[0]?.id || '');
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<'MALE' | 'FEMALE'>('MALE');
  const [ageGroup, setAgeGroup] = useState<'ADULT' | 'CHILD' | 'INFANT'>('ADULT');
  const [passportNo, setPassportNo] = useState('');
  const [passportExpiry, setPassportExpiry] = useState('');
  const [cnic, setCnic] = useState('');
  const [mahram, setMahram] = useState('Self');
  const [visaStatus, setVisaStatus] = useState<VisaStatus>('NOT_APPLIED');

  const filtered = pilgrims.filter(p => {
    const matchSearch =
      p.fullName.toLowerCase().includes(search.toLowerCase()) ||
      p.passportNo.toLowerCase().includes(search.toLowerCase()) ||
      p.cnic.toLowerCase().includes(search.toLowerCase());
    const matchVisa = visaFilter === 'ALL' || p.visaStatus === visaFilter;
    return matchSearch && matchVisa;
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingId || !fullName) return;
    await addPilgrim({ bookingId, fullName, gender, ageGroup, passportNo, passportExpiry, cnic, mahram, visaStatus });
    setFullName('');
    setPassportNo('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-cream-950 tracking-tight">Pilgrims & Visa Tracker</h1>
          <p className="text-xs text-cream-500 mt-1">
            Track passports, CNICs, Mahram relations, demographics, and real-time Umrah/Hajj/Visit Visa status.
          </p>
        </div>
        {hasPerm('addEdit') && (
          <button
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold-500 hover:bg-gold-600 text-white font-bold text-xs shadow-creamy"
          >
            <Plus className="w-4 h-4" /> Add Pilgrim
          </button>
        )}
      </div>

      {/* Summary Chips */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        {[
          { k: 'ALL', label: 'All Pilgrims', count: pilgrims.length, tone: 'bg-white border-cream-200 text-cream-950' },
          { k: 'ISSUED', label: 'Visa Issued', count: pilgrims.filter(p => p.visaStatus === 'ISSUED').length, tone: 'bg-emerald-50 border-emerald-200 text-emerald-900' },
          { k: 'APPLIED', label: 'Applied / E-Umrah', count: pilgrims.filter(p => p.visaStatus === 'APPLIED').length, tone: 'bg-sky-50 border-sky-200 text-sky-900' },
          { k: 'NOT_APPLIED', label: 'Not Applied', count: pilgrims.filter(p => p.visaStatus === 'NOT_APPLIED').length, tone: 'bg-amber-50 border-amber-200 text-amber-900' },
        ].map(c => (
          <button
            key={c.k}
            onClick={() => setVisaFilter(c.k)}
            className={`p-3.5 rounded-2xl border text-left transition-all ${c.tone} ${visaFilter === c.k ? 'ring-2 ring-gold-400' : ''}`}
          >
            <div className="text-[10px] font-bold uppercase opacity-75">{c.label}</div>
            <div className="text-xl font-extrabold mt-0.5">{c.count}</div>
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="creamy-card p-4 flex flex-col sm:flex-row gap-3 justify-between items-center">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-cream-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search Pilgrim Name, Passport #, CNIC..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-cream-50 border border-cream-200 rounded-lg"
          />
        </div>
        <div className="text-xs text-cream-600 font-semibold">
          Showing {filtered.length} pilgrims • Men: {filtered.filter(p => p.gender === 'MALE').length} • Women: {filtered.filter(p => p.gender === 'FEMALE').length}
        </div>
      </div>

      {/* Table */}
      <div className="creamy-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-cream-100/70 border-b border-cream-200 text-cream-600 uppercase text-[10px] font-bold">
              <tr>
                <th className="py-3 px-4">Pilgrim Name</th>
                <th className="py-3 px-3">Booking #</th>
                <th className="py-3 px-3">Gender / Age</th>
                <th className="py-3 px-3">Passport # & Expiry</th>
                <th className="py-3 px-3">CNIC / Mahram</th>
                <th className="py-3 px-4">Visa Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {filtered.map(p => {
                const bkg = bookings.find(b => b.id === p.bookingId);
                return (
                  <tr key={p.id} className="hover:bg-cream-50/70">
                    <td className="py-3 px-4 font-bold text-cream-950">{p.fullName}</td>
                    <td className="py-3 px-3 font-mono font-semibold text-gold-800">{bkg?.bookingNumber || '-'}</td>
                    <td className="py-3 px-3">{p.gender} • {p.ageGroup}</td>
                    <td className="py-3 px-3 font-mono">
                      <div className="font-bold">{p.passportNo || '-'}</div>
                      <div className="text-[10px] text-cream-500">Exp: {p.passportExpiry || '-'}</div>
                    </td>
                    <td className="py-3 px-3 text-[11px]">
                      <div className="font-mono">{p.cnic || '-'}</div>
                      <div className="text-cream-500">Mahram: {p.mahram || 'Self'}</div>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={p.visaStatus}
                        disabled={!hasPerm('addEdit')}
                        onChange={e => updatePilgrim(p.id, { visaStatus: e.target.value as VisaStatus })}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                          p.visaStatus === 'ISSUED' ? 'bg-emerald-50 border-emerald-300 text-emerald-800' :
                          p.visaStatus === 'APPLIED' ? 'bg-sky-50 border-sky-300 text-sky-800' :
                          p.visaStatus === 'REJECTED' ? 'bg-rose-50 border-rose-300 text-rose-800' :
                          'bg-amber-50 border-amber-300 text-amber-800'
                        }`}
                      >
                        <option value="NOT_APPLIED">NOT APPLIED</option>
                        <option value="APPLIED">APPLIED</option>
                        <option value="ISSUED">ISSUED</option>
                        <option value="REJECTED">REJECTED</option>
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="bg-white rounded-2xl border border-cream-200 shadow-creamy-lg max-w-lg w-full p-6 space-y-4 text-xs">
            <div className="flex justify-between items-center pb-2 border-b">
              <h3 className="text-base font-extrabold text-cream-950 flex items-center gap-2"><UserCheck className="w-4 h-4 text-gold-600" /> Add Pilgrim / Traveller</h3>
              <button onClick={() => setShowAdd(false)}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCreate} className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="font-bold block mb-1">Booking</label>
                <select value={bookingId} onChange={e => setBookingId(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl font-bold">
                  {bookings.map(b => <option key={b.id} value={b.id}>{b.bookingNumber} — {b.customerName}</option>)}
                </select>
              </div>
              <div className="col-span-2">
                <label className="font-bold block mb-1">Full Name (As per Passport)</label>
                <input required value={fullName} onChange={e => setFullName(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl uppercase font-bold" />
              </div>
              <div>
                <label className="font-bold block mb-1">Gender</label>
                <select value={gender} onChange={e => setGender(e.target.value as any)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl">
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">Age Group</label>
                <select value={ageGroup} onChange={e => setAgeGroup(e.target.value as any)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl">
                  <option value="ADULT">Adult</option>
                  <option value="CHILD">Child</option>
                  <option value="INFANT">Infant</option>
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">Passport #</label>
                <input value={passportNo} onChange={e => setPassportNo(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl font-mono" />
              </div>
              <div>
                <label className="font-bold block mb-1">Passport Expiry</label>
                <input type="date" value={passportExpiry} onChange={e => setPassportExpiry(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl" />
              </div>
              <div>
                <label className="font-bold block mb-1">CNIC</label>
                <input value={cnic} onChange={e => setCnic(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl font-mono" />
              </div>
              <div>
                <label className="font-bold block mb-1">Mahram</label>
                <input value={mahram} onChange={e => setMahram(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl" />
              </div>
              <div className="col-span-2 flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 rounded-xl border border-cream-200 font-bold">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-gold-500 text-white font-bold">Save Pilgrim</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
