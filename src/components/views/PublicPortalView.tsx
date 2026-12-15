import React, { useState, useEffect, useRef, useId } from 'react';
import { apiRequest } from '../../api/client';
import { Building2, Globe, SearchCheck, ArrowLeft, CheckCircle2, Users } from 'lucide-react';

interface PublicPortalViewProps {
  initialMode: 'book' | 'track';
  onBackToStaff: () => void;
}

export const PublicPortalView: React.FC<PublicPortalViewProps> = ({ initialMode, onBackToStaff }) => {
  const baseId = useId();
  const mode = initialMode;
  const setMode = (target: 'book' | 'track') => { window.location.hash = '#/' + target; };
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [bookError, setBookError] = useState('');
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
  const idempotencyKeyRef = useRef<string>('');

  // Track Booking
  const [trackBkgNo, setTrackBkgNo] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [trackResult, setTrackResult] = useState<any>(null);
  const [trackError, setTrackError] = useState('');

  const selected = packages.find(p => p.id === selectedPkgId);
  const total = selected && (adults * selected.priceAdult + children * selected.priceChild + infants * selected.priceInfant);

  useEffect(() => {
    idempotencyKeyRef.current = '';
  }, [selectedPkgId, customerName, phone, email, travelDate, adults, children, infants, notes]);

  useEffect(() => {
    let active = true;
    apiRequest('/api/portal/packages')
      .then(res => {
        if (!active) return;
        if (res.agency) setAgency(res.agency);
        setPackages(res.packages || []);
        setSelectedPkgId(res.packages?.[0]?.id || '');
      })
      .catch(() => { if (active) setLoadError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [retry]);

  const makeIdempotencyKey = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `portal-${crypto.randomUUID()}`;
    }
    return `portal-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  };

  const handleBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !selected) return;
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = makeIdempotencyKey();
    }
    setSubmitting(true);
    setBookError('');
    try {
      const res = await apiRequest('/api/portal/book', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKeyRef.current },
        body: JSON.stringify({ packageId: selectedPkgId, customerName, phone, email, travelDate, adults, children, infants, notes }),
      });
      setSubmittedRef(res.bookingNumber);
      idempotencyKeyRef.current = '';
    } catch (err: any) {
      setBookError(err?.message || 'Booking could not be confirmed. Check your details or contact the agency before resubmitting.');
    } finally {
      setSubmitting(false);
    }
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
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap gap-2 items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-cream-900 text-gold-400 flex items-center justify-center">
              <Building2 className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <div className="font-extrabold text-sm text-cream-950">{agency.agencyName}</div>
              <div className="text-[11px] text-cream-500">{agency.tagline}</div>
            </div>
          </div>

          <nav aria-label="Portal mode" className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              aria-pressed={mode === 'book'}
              onClick={() => setMode('book')}
              className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-600 ${mode === 'book' ? 'bg-cream-900 text-gold-300' : 'bg-cream-100 text-cream-700'}`}
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" /> Book Package
            </button>
            <button
              type="button"
              aria-pressed={mode === 'track'}
              onClick={() => setMode('track')}
              className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-600 ${mode === 'track' ? 'bg-cream-900 text-gold-300' : 'bg-cream-100 text-cream-700'}`}
            >
              <SearchCheck className="w-3.5 h-3.5" aria-hidden="true" /> Track Status
            </button>
            <button
              type="button"
              onClick={onBackToStaff}
              className="px-3 py-1.5 rounded-xl border border-cream-200 font-bold flex items-center gap-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-600"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" /> Staff Portal
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 mt-8 space-y-8">
        {mode === 'book' ? (
          <>
            <div className="bg-gradient-to-r from-cream-900 to-cream-950 rounded-3xl p-7 text-white shadow-creamy-lg">
              <h1 className="text-2xl sm:text-3xl font-extrabold">Online Umrah, Hajj & Tour Booking</h1>
              <p className="text-xs text-cream-300 mt-1">Select a package below and submit your booking request directly to our travel desk.</p>
            </div>

            <div role="group" aria-label="Available travel packages" className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {packages.map(pkg => (
                <button
                  type="button"
                  aria-pressed={selectedPkgId === pkg.id}
                  key={pkg.id}
                  onClick={() => setSelectedPkgId(pkg.id)}
                  className={`creamy-card text-left p-5 cursor-pointer transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-600 ${
                    selectedPkgId === pkg.id ? 'border-2 border-gold-500 ring-2 ring-gold-200' : 'hover:border-gold-300'
                  }`}
                >
                  <div className="flex justify-between items-center text-[10px] font-bold uppercase text-gold-700">
                    <span>{pkg.category} • {pkg.durationDays} Days</span>
                    <span>{pkg.airline}</span>
                  </div>
                  <h3 className="text-base font-extrabold text-cream-950 mt-1">{pkg.title}</h3>
                  <p className="text-xs text-cream-600 mt-1">{pkg.description}</p>
                  <div className="mt-3 pt-3 border-t border-cream-100 flex flex-wrap gap-2 justify-between text-xs font-mono font-bold">
                    <span>Adult: Rs {Number(pkg.priceAdult).toLocaleString()}</span>
                    <span>Infant: Rs {Number(pkg.priceInfant).toLocaleString()}</span>
                    <span>Child: Rs {Number(pkg.priceChild).toLocaleString()}</span>
                  </div>
                </button>
              ))}
            </div>

            <div className="creamy-card p-6 max-w-2xl mx-auto">
              {loading ? <p role="status">Loading packages…</p> : loadError || !selected ?
                <div role="alert" className="p-3 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 font-semibold text-xs">
                  {loadError ? 'Could not load packages.' : 'No packages are published.'}
                  <button
                    type="button"
                    className="ml-2 underline font-bold"
                    onClick={() => { setLoading(true); setLoadError(false); setRetry(r => r + 1); }}
                  >
                    Retry
                  </button>
                </div> : submittedRef ? (
                <div className="text-center py-6 space-y-2">
                  <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" aria-hidden="true" />
                  <h3 className="text-lg font-extrabold text-cream-950">Booking Request Received!</h3>
                  <p className="text-xs text-cream-600">Your reference number is <strong className="font-mono text-cream-950">{submittedRef}</strong>. Our staff will contact you shortly.</p>
                  <button
                    type="button"
                    onClick={() => { setMode('track'); setTrackBkgNo(submittedRef); setTrackPhone(phone); }}
                    className="mt-3 px-4 py-2 rounded-xl bg-cream-900 text-gold-300 text-xs font-bold"
                  >
                    Track This Booking →
                  </button>
                </div>
              ) : (
                <form onSubmit={handleBookSubmit} className="space-y-3 text-xs" aria-labelledby={`${baseId}-book-heading`}>
                  <h3 id={`${baseId}-book-heading`} className="text-base font-extrabold text-cream-950">Submit Booking Request</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor={`${baseId}-name`} className="font-bold block mb-1">Full Name *</label>
                      <input id={`${baseId}-name`} name="customerName" required autoComplete="name" placeholder="Your Full Name" value={customerName} onChange={e => setCustomerName(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border rounded-xl font-bold" />
                    </div>
                    <div>
                      <label htmlFor={`${baseId}-phone`} className="font-bold block mb-1">Mobile / WhatsApp *</label>
                      <input id={`${baseId}-phone`} name="phone" type="tel" required autoComplete="tel" placeholder="0300-0000000" value={phone} onChange={e => setPhone(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border rounded-xl" />
                    </div>
                    <div>
                      <label htmlFor={`${baseId}-email`} className="font-bold block mb-1">Email (Optional)</label>
                      <input id={`${baseId}-email`} name="email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border rounded-xl" />
                    </div>
                    <div>
                      <label htmlFor={`${baseId}-date`} className="font-bold block mb-1">Preferred Travel Date</label>
                      <input id={`${baseId}-date`} name="travelDate" type="date" value={travelDate} onChange={e => setTravelDate(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border rounded-xl" />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label htmlFor={`${baseId}-adults`} className="font-bold block mb-1">Adults</label>
                      <input id={`${baseId}-adults`} name="adults" type="number" min={1} value={adults} onChange={e => setAdults(Number(e.target.value))} className="w-full px-3 py-2 bg-cream-50 border rounded-xl" />
                    </div>
                    <div>
                      <label htmlFor={`${baseId}-children`} className="font-bold block mb-1">Children</label>
                      <input id={`${baseId}-children`} name="children" type="number" min={0} value={children} onChange={e => setChildren(Number(e.target.value))} className="w-full px-3 py-2 bg-cream-50 border rounded-xl" />
                    </div>
                    <div>
                      <label htmlFor={`${baseId}-infants`} className="font-bold block mb-1">Infants</label>
                      <input id={`${baseId}-infants`} name="infants" type="number" min={0} value={infants} onChange={e => setInfants(Number(e.target.value))} className="w-full px-3 py-2 bg-cream-50 border rounded-xl" />
                    </div>
                  </div>
                  <div>
                    <label htmlFor={`${baseId}-notes`} className="font-bold block mb-1">Special Requests</label>
                    <textarea id={`${baseId}-notes`} name="notes" placeholder="Special requests (e.g. wheelchair, Haram view room)" value={notes} onChange={e => setNotes(e.target.value)} rows={2} className="w-full px-3 py-2 bg-cream-50 border rounded-xl" />
                  </div>
                  <p aria-live="polite" className="font-bold">{selected.title} · {adults + children + infants} travellers · Rs {total.toLocaleString()}</p>
                  {bookError && (
                    <p role="alert" className="p-2.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 font-semibold">
                      {bookError}
                    </p>
                  )}
                  <button disabled={submitting} type="submit" className="w-full py-2.5 rounded-xl bg-gold-500 hover:bg-gold-600 disabled:opacity-60 text-white font-bold shadow-creamy">
                    {submitting ? 'Submitting…' : 'Submit Online Booking Request'}
                  </button>
                </form>
              )}
            </div>
          </>
        ) : (
          <div className="creamy-card p-6 max-w-xl mx-auto space-y-4 text-xs">
            <h2 id={`${baseId}-track-heading`} className="text-lg font-extrabold text-cream-950">Track Booking & Visa Status</h2>
            <form onSubmit={handleTrack} className="space-y-3" aria-labelledby={`${baseId}-track-heading`}>
              <div>
                <label htmlFor={`${baseId}-track-ref`} className="font-bold block mb-1">Booking Reference *</label>
                <input id={`${baseId}-track-ref`} name="bookingNumber" required placeholder="Booking reference" value={trackBkgNo} onChange={e => setTrackBkgNo(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border rounded-xl font-mono uppercase font-bold" />
              </div>
              <div>
                <label htmlFor={`${baseId}-track-phone`} className="font-bold block mb-1">Registered Mobile Number *</label>
                <input id={`${baseId}-track-phone`} name="trackPhone" type="tel" required placeholder="e.g. 0321-4492019" value={trackPhone} onChange={e => setTrackPhone(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border rounded-xl" />
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-cream-900 text-gold-300 font-bold">Check Booking Status</button>
            </form>

            {trackError && <div role="alert" className="p-3 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 font-bold">{trackError}</div>}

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
                  <div className="font-bold mb-1.5 flex items-center gap-1"><Users className="w-3.5 h-3.5 text-gold-600" aria-hidden="true" /> Pilgrim Visa Status</div>
                  <div className="space-y-1.5">
                    {trackResult.pilgrims.map((p: any) => (
                      <div key={p.id} className="p-2.5 rounded-xl border border-cream-200 flex justify-between items-center">
                        <span><strong>{p.fullName}</strong> ({p.ageGroup})</span>
                        <span className="px-2 py-0.5 rounded bg-gold-100 text-gold-900 font-bold text-[10px]">{p.visaStatus}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
