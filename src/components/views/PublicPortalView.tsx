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
    <div className="min-h-screen bg-[#FAF8F4] text-[#1C1917] pb-16">
      <header className="bg-white border-b border-[#1C1917]/10 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap gap-2 items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#1C1917] text-[#FAF8F4] flex items-center justify-center">
              <Building2 className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            </div>
            <div>
              <div className="font-semibold text-sm text-[#1C1917]">{agency.agencyName}</div>
              <div className="text-[11px] text-[#78716C]">{agency.tagline}</div>
            </div>
          </div>

          <nav aria-label="Portal mode" className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              aria-pressed={mode === 'book'}
              onClick={() => setMode('book')}
              className={`px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage-600 ${
                mode === 'book'
                  ? 'bg-sage-600 text-white'
                  : 'bg-[#F7F4EE] text-[#57534E] border border-[#1C1917]/10 hover:text-[#1C1917]'
              }`}
            >
              <Globe className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" /> Book Package
            </button>
            <button
              type="button"
              aria-pressed={mode === 'track'}
              onClick={() => setMode('track')}
              className={`px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage-600 ${
                mode === 'track'
                  ? 'bg-sage-600 text-white'
                  : 'bg-[#F7F4EE] text-[#57534E] border border-[#1C1917]/10 hover:text-[#1C1917]'
              }`}
            >
              <SearchCheck className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" /> Track Status
            </button>
            <button
              type="button"
              onClick={onBackToStaff}
              className="px-3 py-1.5 rounded-lg border border-[#1C1917]/10 bg-white hover:bg-[#F7F4EE] text-[#1C1917] font-medium flex items-center gap-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage-600"
            >
              <ArrowLeft className="w-4 h-4 text-[#57534E]" strokeWidth={1.5} aria-hidden="true" /> Staff Portal
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 mt-8 space-y-6">
        {mode === 'book' ? (
          <>
            <div className="bg-white border border-[#1C1917]/10 rounded-xl p-6 sm:p-7 shadow-creamy flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="inline-block px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#F7F4EE] text-[#57534E] border border-[#1C1917]/10 mb-2">
                  Direct Agency Desk
                </span>
                <h1 className="text-2xl font-semibold tracking-tight text-[#1C1917]">
                  Online Umrah, Hajj & Tour Booking
                </h1>
                <p className="text-xs text-[#57534E] mt-1">
                  Select a package below and submit your booking request directly to our travel desk.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={`#${baseId}-book-heading`}
                  className="px-3.5 py-2 rounded-lg bg-sage-600 hover:bg-[#144531] text-white text-xs font-medium transition-colors"
                >
                  Request Booking
                </a>
                <button
                  type="button"
                  onClick={() => setMode('track')}
                  className="px-3.5 py-2 rounded-lg bg-[#F7F4EE] hover:bg-[#EFECE6] text-[#1C1917] border border-[#1C1917]/10 text-xs font-medium transition-colors"
                >
                  Track Existing
                </button>
              </div>
            </div>

            <div role="group" aria-label="Available travel packages" className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {packages.map(pkg => {
                const isSelected = selectedPkgId === pkg.id;
                return (
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    key={pkg.id}
                    onClick={() => setSelectedPkgId(pkg.id)}
                    className={`bg-white rounded-xl text-left p-5 cursor-pointer transition-colors border focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage-600 ${
                      isSelected
                        ? 'border-sage-600 ring-1 ring-sage-600 bg-[#FAF8F4]'
                        : 'border-[#1C1917]/10 hover:border-[#1C1917]/25'
                    }`}
                  >
                    <div className="flex justify-between items-center text-[11px] font-medium text-[#78716C]">
                      <span>{pkg.category} · {pkg.durationDays} Days</span>
                      <span className="px-2 py-0.5 rounded-md bg-[#EFECE6] text-[#57534E]">{pkg.airline}</span>
                    </div>
                    <h3 className="text-base font-semibold text-[#1C1917] mt-2">{pkg.title}</h3>
                    <p className="text-xs text-[#57534E] mt-1 line-clamp-2">{pkg.description}</p>
                    <div className="mt-4 pt-3 border-t border-[#1C1917]/10 flex flex-wrap gap-3 justify-between text-xs font-mono font-medium tabular-nums text-[#1C1917]">
                      <span>Adult: Rs {Number(pkg.priceAdult).toLocaleString()}</span>
                      <span>Child: Rs {Number(pkg.priceChild).toLocaleString()}</span>
                      <span>Infant: Rs {Number(pkg.priceInfant).toLocaleString()}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="bg-white border border-[#1C1917]/10 rounded-xl shadow-creamy p-6 max-w-2xl mx-auto">
              {loading ? <p role="status" className="text-xs text-[#57534E]">Loading packages…</p> : loadError || !selected ? (
                <div role="alert" className="p-3 rounded-lg bg-rose-50 text-rose-800 border border-rose-200 font-medium text-xs">
                  {loadError ? 'Could not load packages.' : 'No packages are published.'}
                  <button
                    type="button"
                    className="ml-2 underline font-semibold"
                    onClick={() => { setLoading(true); setLoadError(false); setRetry(r => r + 1); }}
                  >
                    Retry
                  </button>
                </div>
              ) : submittedRef ? (
                <div className="text-center py-6 space-y-2">
                  <CheckCircle2 className="w-10 h-10 text-sage-600 mx-auto" strokeWidth={1.5} aria-hidden="true" />
                  <h3 className="text-lg font-semibold text-[#1C1917]">Booking request received</h3>
                  <p className="text-xs text-[#57534E]">
                    Your reference number is <strong className="font-mono text-[#1C1917] tabular-nums">{submittedRef}</strong>. Our staff will contact you shortly.
                  </p>
                  <button
                    type="button"
                    onClick={() => { setMode('track'); setTrackBkgNo(submittedRef); setTrackPhone(phone); }}
                    className="mt-3 px-4 py-2 rounded-lg bg-sage-600 hover:bg-[#144531] text-white text-xs font-medium"
                  >
                    Track this booking →
                  </button>
                </div>
              ) : (
                <form onSubmit={handleBookSubmit} className="space-y-4 text-xs" aria-labelledby={`${baseId}-book-heading`}>
                  <h3 id={`${baseId}-book-heading`} className="text-base font-semibold text-[#1C1917]">Submit booking request</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor={`${baseId}-name`} className="font-medium text-[#57534E] block mb-1">Full Name *</label>
                      <input id={`${baseId}-name`} name="customerName" required autoComplete="name" placeholder="Your full name" value={customerName} onChange={e => setCustomerName(e.target.value)} className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#1C1917]/15 rounded-lg font-medium text-[#1C1917]" />
                    </div>
                    <div>
                      <label htmlFor={`${baseId}-phone`} className="font-medium text-[#57534E] block mb-1">Mobile / WhatsApp *</label>
                      <input id={`${baseId}-phone`} name="phone" type="tel" required autoComplete="tel" placeholder="0300-0000000" value={phone} onChange={e => setPhone(e.target.value)} className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#1C1917]/15 rounded-lg text-[#1C1917] tabular-nums" />
                    </div>
                    <div>
                      <label htmlFor={`${baseId}-email`} className="font-medium text-[#57534E] block mb-1">Email (Optional)</label>
                      <input id={`${baseId}-email`} name="email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#1C1917]/15 rounded-lg text-[#1C1917]" />
                    </div>
                    <div>
                      <label htmlFor={`${baseId}-date`} className="font-medium text-[#57534E] block mb-1">Preferred Travel Date</label>
                      <input id={`${baseId}-date`} name="travelDate" type="date" value={travelDate} onChange={e => setTravelDate(e.target.value)} className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#1C1917]/15 rounded-lg text-[#1C1917] tabular-nums" />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label htmlFor={`${baseId}-adults`} className="font-medium text-[#57534E] block mb-1">Adults</label>
                      <input id={`${baseId}-adults`} name="adults" type="number" min={1} value={adults} onChange={e => setAdults(Number(e.target.value))} className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#1C1917]/15 rounded-lg text-[#1C1917] tabular-nums" />
                    </div>
                    <div>
                      <label htmlFor={`${baseId}-children`} className="font-medium text-[#57534E] block mb-1">Children</label>
                      <input id={`${baseId}-children`} name="children" type="number" min={0} value={children} onChange={e => setChildren(Number(e.target.value))} className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#1C1917]/15 rounded-lg text-[#1C1917] tabular-nums" />
                    </div>
                    <div>
                      <label htmlFor={`${baseId}-infants`} className="font-medium text-[#57534E] block mb-1">Infants</label>
                      <input id={`${baseId}-infants`} name="infants" type="number" min={0} value={infants} onChange={e => setInfants(Number(e.target.value))} className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#1C1917]/15 rounded-lg text-[#1C1917] tabular-nums" />
                    </div>
                  </div>
                  <div>
                    <label htmlFor={`${baseId}-notes`} className="font-medium text-[#57534E] block mb-1">Special Requests</label>
                    <textarea id={`${baseId}-notes`} name="notes" placeholder="Special requests (e.g. wheelchair, Haram view room)" value={notes} onChange={e => setNotes(e.target.value)} rows={2} className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#1C1917]/15 rounded-lg text-[#1C1917]" />
                  </div>
                  <p aria-live="polite" className="font-semibold text-[#1C1917] tabular-nums">
                    {selected.title} · {adults + children + infants} travellers · Rs {total.toLocaleString()}
                  </p>
                  {bookError && (
                    <p role="alert" className="p-2.5 rounded-lg bg-rose-50 text-rose-800 border border-rose-200 font-medium">
                      {bookError}
                    </p>
                  )}
                  <button disabled={submitting} type="submit" className="w-full py-2.5 rounded-lg bg-sage-600 hover:bg-[#144531] disabled:opacity-60 text-white font-medium transition-colors">
                    {submitting ? 'Submitting' : 'Submit online booking request'}
                  </button>
                </form>
              )}
            </div>
          </>
        ) : (
          <div className="bg-white border border-[#1C1917]/10 rounded-xl shadow-creamy p-6 max-w-xl mx-auto space-y-4 text-xs">
            <h2 id={`${baseId}-track-heading`} className="text-lg font-semibold text-[#1C1917]">Track Booking & Visa Status</h2>
            <form onSubmit={handleTrack} className="space-y-3" aria-labelledby={`${baseId}-track-heading`}>
              <div>
                <label htmlFor={`${baseId}-track-ref`} className="font-medium text-[#57534E] block mb-1">Booking Reference *</label>
                <input id={`${baseId}-track-ref`} name="bookingNumber" required placeholder="Booking reference" value={trackBkgNo} onChange={e => setTrackBkgNo(e.target.value)} className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#1C1917]/15 rounded-lg font-mono uppercase font-semibold text-[#1C1917]" />
              </div>
              <div>
                <label htmlFor={`${baseId}-track-phone`} className="font-medium text-[#57534E] block mb-1">Registered Mobile Number *</label>
                <input id={`${baseId}-track-phone`} name="trackPhone" type="tel" required placeholder="e.g. 0321-4492019" value={trackPhone} onChange={e => setTrackPhone(e.target.value)} className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#1C1917]/15 rounded-lg text-[#1C1917] tabular-nums" />
              </div>
              <button type="submit" className="w-full py-2.5 rounded-lg bg-sage-600 hover:bg-[#144531] text-white font-medium transition-colors">Check Booking Status</button>
            </form>

            {trackError && <div role="alert" className="p-3 rounded-lg bg-rose-50 text-rose-800 border border-rose-200 font-medium">{trackError}</div>}

            {trackResult && (
              <div className="space-y-3 pt-3 border-t border-[#1C1917]/10">
                <div className="flex justify-between items-center">
                  <div>
                    <div className="font-mono font-semibold text-base text-[#1C1917] tabular-nums">{trackResult.booking.bookingNumber}</div>
                    <div className="text-[#78716C]">{trackResult.booking.packageTitle} · Travel: {trackResult.booking.travelDate}</div>
                  </div>
                  <span className="px-2.5 py-1 rounded-md bg-sage-50 text-sage-600 border border-sage-600/20 font-medium">{trackResult.booking.status}</span>
                </div>
                <div className="p-3 rounded-lg bg-[#F7F4EE] border border-[#1C1917]/10 flex justify-between font-mono font-medium tabular-nums">
                  <span>Total: Rs {Number(trackResult.booking.totalAmount).toLocaleString()}</span>
                  <span>Balance: Rs {Number(trackResult.booking.balanceDue).toLocaleString()}</span>
                </div>
                <div>
                  <div className="font-semibold mb-1.5 flex items-center gap-1.5 text-[#1C1917]"><Users className="w-4 h-4 text-[#78716C]" strokeWidth={1.5} aria-hidden="true" /> Pilgrim Visa Status</div>
                  <div className="space-y-1.5">
                    {trackResult.pilgrims.map((p: any) => (
                      <div key={p.id} className="p-2.5 rounded-lg border border-[#1C1917]/10 flex justify-between items-center">
                        <span><strong>{p.fullName}</strong> ({p.ageGroup})</span>
                        <span className="px-2 py-0.5 rounded-md bg-[#EFECE6] text-[#1C1917] font-medium text-[11px]">{p.visaStatus}</span>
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
