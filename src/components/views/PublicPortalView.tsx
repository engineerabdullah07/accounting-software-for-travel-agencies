import React, { useState, useEffect } from 'react';
import { apiRequest } from '../../api/client';
import { Building2, Globe, SearchCheck, ArrowLeft, CheckCircle2, Users } from 'lucide-react';

interface PublicPortalViewProps {
  initialMode: 'book' | 'track';
  onBackToStaff: () => void;
}

export const PublicPortalView: React.FC<PublicPortalViewProps> = ({ initialMode, onBackToStaff }) => {
  const [mode, setMode] = useState<'book' | 'track'>(initialMode);
  const [agency, setAgency] = useState<any>({ agencyName: 'My Travel Agency', tagline: 'Travel & Tourism Portal', phone: '' });
  const [packages, setPackages] = useState<any[]>([]);

  // Booking Request Form
  const [selectedPkgId, setSelectedPkgId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [travelDate, setTravelDate] = useState(new Date(Date.now() + 21 * 86400000).toISOString().split('T')[0]);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [infants, setInfants] = useState(0);
  const [notes, setNotes] = useState('');
  const [submittedRef, setSubmittedRef] = useState('');

  // Track Booking
  const [trackBkgNo, setTrackBkgNo] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [trackResult, setTrackResult] = useState<any>(null);
  const [trackError, setTrackError] = useState('');

  useEffect(() => {
    apiRequest('/api/portal/packages')
      .then(res => {
        setAgency(res.agency || agency);
        setPackages(res.packages || []);
        if (res.packages?.[0]?.id) setSelectedPkgId(res.packages[0].id);
      })
      .catch(() => {});
  }, []);

  const handleBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiRequest('/api/portal/book', {
      method: 'POST',
      body: JSON.stringify({ packageId: selectedPkgId, customerName, phone, email, travelDate, adults, children, infants, notes }),
    });
    setSubmittedRef(res.bookingNumber);
  };

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError('');
    setTrackResult(null);
    try {
      const res = await apiRequest(`/api/portal/track?bookingNumber=${encodeURIComponent(trackBkgNo)}&phone=${encodeURIComponent(trackPhone)}`);
      setTrackResult(res);
    } catch (err: any) {
      setTrackError(err?.message || 'Booking not found');
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-cream-900 pb-16">
      <header className="bg-white border-b border-cream-200 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-cream-900 text-gold-400 flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <div className="font-extrabold text-sm text-cream-950">{agency.agencyName}</div>
              <div className="text-[11px] text-cream-500">{agency.tagline}</div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button onClick={() => setMode('book')} className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1 ${mode === 'book' ? 'bg-cream-900 text-gold-300' : 'bg-cream-100 text-cream-700'}`}>
              <Globe className="w-3.5 h-3.5" /> Book Package
            </button>
            <button onClick={() => setMode('track')} className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1 ${mode === 'track' ? 'bg-cream-900 text-gold-300' : 'bg-cream-100 text-cream-700'}`}>
              <SearchCheck className="w-3.5 h-3.5" /> Track Status
            </button>
            <button onClick={onBackToStaff} className="px-3 py-1.5 rounded-xl border border-cream-200 font-bold flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" /> Staff Portal
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 mt-8 space-y-8">
        {mode === 'book' ? (
          <>
            <div className="bg-gradient-to-r from-cream-900 to-cream-950 rounded-3xl p-7 text-white shadow-creamy-lg">
              <h1 className="text-2xl sm:text-3xl font-extrabold">Online Umrah, Hajj & Tour Booking</h1>
              <p className="text-xs text-cream-300 mt-1">Select a package below and submit your booking request directly to our travel desk.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {packages.map(pkg => (
                <div
                  key={pkg.id}
                  onClick={() => setSelectedPkgId(pkg.id)}
                  className={`creamy-card p-5 cursor-pointer transition-all ${
                    selectedPkgId === pkg.id ? 'border-2 border-gold-500 ring-2 ring-gold-200' : 'hover:border-gold-300'
                  }`}
                >
                  <div className="flex justify-between items-center text-[10px] font-bold uppercase text-gold-700">
                    <span>{pkg.category} • {pkg.durationDays} Days</span>
                    <span>{pkg.airline}</span>
                  </div>
                  <h3 className="text-base font-extrabold text-cream-950 mt-1">{pkg.title}</h3>
                  <p className="text-xs text-cream-600 mt-1">{pkg.description}</p>
                  <div className="mt-3 pt-3 border-t border-cream-100 flex justify-between text-xs font-mono font-bold">
                    <span>Adult: Rs {Number(pkg.priceAdult).toLocaleString()}</span>
                    <span>Child: Rs {Number(pkg.priceChild).toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="creamy-card p-6 max-w-2xl mx-auto">
              {submittedRef ? (
                <div className="text-center py-6 space-y-2">
                  <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                  <h3 className="text-lg font-extrabold text-cream-950">Booking Request Received!</h3>
                  <p className="text-xs text-cream-600">Your reference number is <strong className="font-mono text-cream-950">{submittedRef}</strong>. Our staff will contact you shortly.</p>
                  <button onClick={() => { setMode('track'); setTrackBkgNo(submittedRef); setTrackPhone(phone); }} className="mt-3 px-4 py-2 rounded-xl bg-cream-900 text-gold-300 text-xs font-bold">
                    Track This Booking →
                  </button>
                </div>
              ) : (
                <form onSubmit={handleBookSubmit} className="space-y-3 text-xs">
                  <h3 className="text-base font-extrabold text-cream-950">Submit Booking Request</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input required placeholder="Your Full Name *" value={customerName} onChange={e => setCustomerName(e.target.value)} className="px-3 py-2 bg-cream-50 border rounded-xl font-bold" />
                    <input required placeholder="Mobile / WhatsApp *" value={phone} onChange={e => setPhone(e.target.value)} className="px-3 py-2 bg-cream-50 border rounded-xl" />
                    <input placeholder="Email (Optional)" value={email} onChange={e => setEmail(e.target.value)} className="px-3 py-2 bg-cream-50 border rounded-xl" />
                    <input type="date" value={travelDate} onChange={e => setTravelDate(e.target.value)} className="px-3 py-2 bg-cream-50 border rounded-xl" />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div><label className="font-bold block mb-1">Adults</label><input type="number" min={1} value={adults} onChange={e => setAdults(Number(e.target.value))} className="w-full px-3 py-2 bg-cream-50 border rounded-xl" /></div>
                    <div><label className="font-bold block mb-1">Children</label><input type="number" min={0} value={children} onChange={e => setChildren(Number(e.target.value))} className="w-full px-3 py-2 bg-cream-50 border rounded-xl" /></div>
                    <div><label className="font-bold block mb-1">Infants</label><input type="number" min={0} value={infants} onChange={e => setInfants(Number(e.target.value))} className="w-full px-3 py-2 bg-cream-50 border rounded-xl" /></div>
                  </div>
                  <textarea placeholder="Special requests (e.g. wheelchair, Haram view room)" value={notes} onChange={e => setNotes(e.target.value)} rows={2} className="w-full px-3 py-2 bg-cream-50 border rounded-xl" />
                  <button type="submit" className="w-full py-2.5 rounded-xl bg-gold-500 hover:bg-gold-600 text-white font-bold shadow-creamy">
                    Submit Online Booking Request
                  </button>
                </form>
              )}
            </div>
          </>
        ) : (
          <div className="creamy-card p-6 max-w-xl mx-auto space-y-4 text-xs">
            <h2 className="text-lg font-extrabold text-cream-950">Track Booking & Visa Status</h2>
            <form onSubmit={handleTrack} className="space-y-3">
              <input required placeholder="Booking # (e.g. BKG-2026-101)" value={trackBkgNo} onChange={e => setTrackBkgNo(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border rounded-xl font-mono uppercase font-bold" />
              <input required placeholder="Registered Mobile Number (e.g. 0321-4492019)" value={trackPhone} onChange={e => setTrackPhone(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border rounded-xl" />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-cream-900 text-gold-300 font-bold">Check Booking Status</button>
            </form>

            {trackError && <div className="p-3 rounded-xl bg-rose-50 text-rose-800 font-bold">{trackError}</div>}

            {trackResult && (
              <div className="space-y-3 pt-3 border-t border-cream-200">
                <div className="flex justify-between items-center">
                  <div>
                    <div className="font-mono font-extrabold text-base">{trackResult.booking.bookingNumber}</div>
                    <div className="text-cream-500">{trackResult.booking.packageTitle} • Travel: {trackResult.booking.travelDate}</div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold">{trackResult.booking.status}</span>
                </div>
                <div className="p-3 rounded-xl bg-cream-50 border border-cream-200 flex justify-between font-mono font-bold">
                  <span>Total: Rs {Number(trackResult.booking.totalAmount).toLocaleString()}</span>
                  <span>Balance: Rs {Number(trackResult.booking.balanceDue).toLocaleString()}</span>
                </div>
                <div>
                  <div className="font-bold mb-1.5 flex items-center gap-1"><Users className="w-3.5 h-3.5 text-gold-600" /> Pilgrim Visa Status</div>
                  <div className="space-y-1.5">
                    {trackResult.pilgrims.map((p: any) => (
                      <div key={p.id} className="p-2.5 rounded-xl border border-cream-200 flex justify-between items-center">
                        <span><strong>{p.fullName}</strong> ({p.passportNo || 'No Passport'})</span>
                        <span className="px-2 py-0.5 rounded bg-gold-100 text-gold-900 font-bold text-[10px]">{p.visaStatus}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
