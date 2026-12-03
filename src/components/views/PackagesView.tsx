import React, { useState } from 'react';
import { useAccounting } from '../../context/AccountingContext';
import { PackageCategory } from '../../types';
import { Package, Plus, Globe, CheckCircle2, X } from 'lucide-react';

interface PackagesViewProps {
  externalOpenNew?: boolean;
  onCloseExternalNew?: () => void;
}

export const PackagesView: React.FC<PackagesViewProps> = ({ externalOpenNew, onCloseExternalNew }) => {
  const { packages, bookings, createPackage, updatePackage, formatMoney, hasPerm } = useAccounting();
  const [showAdd, setShowAdd] = useState(false);

  const isOpen = showAdd || Boolean(externalOpenNew);
  const close = () => {
    setShowAdd(false);
    if (onCloseExternalNew) onCloseExternalNew();
  };

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<PackageCategory>('UMRAH');
  const [durationDays, setDurationDays] = useState(14);
  const [priceAdult, setPriceAdult] = useState(250000);
  const [priceChild, setPriceChild] = useState(200000);
  const [priceInfant, setPriceInfant] = useState(75000);
  const [airline, setAirline] = useState('Saudia (SV)');
  const [hotelMakkah, setHotelMakkah] = useState('');
  const [hotelMadinah, setHotelMadinah] = useState('');
  const [description, setDescription] = useState('');
  const [showOnline, setShowOnline] = useState(true);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await createPackage({
      title,
      category,
      durationDays: Number(durationDays),
      priceAdult: Number(priceAdult),
      priceChild: Number(priceChild),
      priceInfant: Number(priceInfant),
      airline,
      hotelMakkah,
      hotelMadinah,
      description,
      showOnline,
      isActive: true,
    });
    setTitle('');
    close();
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-cream-950 tracking-tight">Umrah, Hajj & Tour Packages Catalog</h1>
          <p className="text-xs text-cream-500 mt-1">
            Reusable package templates with adult/child/infant pricing and Online Booking Portal visibility toggles.
          </p>
        </div>
        {hasPerm('addEdit') && (
          <button
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold-500 hover:bg-gold-600 text-white font-bold text-xs shadow-creamy"
          >
            <Plus className="w-4 h-4" /> New Package
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {packages.map(pkg => {
          const bCount = bookings.filter(b => b.packageId === pkg.id).length;
          return (
            <div key={pkg.id} className="creamy-card p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-gold-100 text-gold-900 border border-gold-200 uppercase">
                    {pkg.category} • {pkg.durationDays} Days
                  </span>
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      disabled={!hasPerm('addEdit')}
                      onClick={() => updatePackage(pkg.id, { showOnline: !pkg.showOnline })}
                      className={`flex items-center gap-1 px-2 py-0.5 rounded-lg font-bold border ${
                        pkg.showOnline ? 'bg-sky-50 border-sky-200 text-sky-800' : 'bg-cream-100 border-cream-200 text-cream-500'
                      }`}
                    >
                      <Globe className="w-3 h-3" /> {pkg.showOnline ? 'Online' : 'Hidden'}
                    </button>
                    <button
                      disabled={!hasPerm('addEdit')}
                      onClick={() => updatePackage(pkg.id, { isActive: !pkg.isActive })}
                      className={`flex items-center gap-1 px-2 py-0.5 rounded-lg font-bold border ${
                        pkg.isActive ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" /> {pkg.isActive ? 'Active' : 'Paused'}
                    </button>
                  </div>
                </div>
                <h3 className="text-base font-extrabold text-cream-950">{pkg.title}</h3>
                <p className="text-xs text-cream-600">{pkg.description}</p>
                <div className="text-[11px] text-cream-500 space-y-0.5 pt-1">
                  <div><strong>Airline:</strong> {pkg.airline || 'TBA'} • <strong>Bookings:</strong> {bCount}</div>
                  {pkg.hotelMakkah && <div><strong>Makkah:</strong> {pkg.hotelMakkah} • <strong>Madinah:</strong> {pkg.hotelMadinah}</div>}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-cream-200 text-xs">
                <div className="p-2 rounded-xl bg-cream-50">
                  <div className="text-[10px] text-cream-500 font-bold uppercase">Adult</div>
                  <div className="font-mono font-extrabold text-cream-950">{formatMoney(pkg.priceAdult)}</div>
                </div>
                <div className="p-2 rounded-xl bg-cream-50">
                  <div className="text-[10px] text-cream-500 font-bold uppercase">Child</div>
                  <div className="font-mono font-extrabold text-cream-950">{formatMoney(pkg.priceChild)}</div>
                </div>
                <div className="p-2 rounded-xl bg-cream-50">
                  <div className="text-[10px] text-cream-500 font-bold uppercase">Infant</div>
                  <div className="font-mono font-extrabold text-cream-950">{formatMoney(pkg.priceInfant)}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-cream-200 shadow-creamy-lg max-w-lg w-full p-6 space-y-4 my-8 text-xs">
            <div className="flex justify-between items-center pb-2 border-b">
              <h3 className="text-base font-extrabold text-cream-950 flex items-center gap-2"><Package className="w-4 h-4 text-gold-600" /> Create Travel Package</h3>
              <button onClick={close}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="font-bold block mb-1">Package Title</label>
                <input required value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. 21 Days Ramadan Umrah Economy" className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl font-bold" />
              </div>
              <div>
                <label className="font-bold block mb-1">Category</label>
                <select value={category} onChange={e => setCategory(e.target.value as PackageCategory)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl">
                  <option value="UMRAH">UMRAH</option>
                  <option value="HAJJ">HAJJ</option>
                  <option value="TOUR">TOUR</option>
                  <option value="VISA">VISA</option>
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">Duration (Days)</label>
                <input type="number" value={durationDays} onChange={e => setDurationDays(Number(e.target.value))} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl" />
              </div>
              <div>
                <label className="font-bold block mb-1">Adult Price</label>
                <input type="number" value={priceAdult} onChange={e => setPriceAdult(Number(e.target.value))} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl font-mono" />
              </div>
              <div>
                <label className="font-bold block mb-1">Child Price</label>
                <input type="number" value={priceChild} onChange={e => setPriceChild(Number(e.target.value))} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl font-mono" />
              </div>
              <div>
                <label className="font-bold block mb-1">Infant Price</label>
                <input type="number" value={priceInfant} onChange={e => setPriceInfant(Number(e.target.value))} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl font-mono" />
              </div>
              <div>
                <label className="font-bold block mb-1">Airline</label>
                <input value={airline} onChange={e => setAirline(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl" />
              </div>
              <div>
                <label className="font-bold block mb-1">Makkah Hotel</label>
                <input value={hotelMakkah} onChange={e => setHotelMakkah(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl" />
              </div>
              <div>
                <label className="font-bold block mb-1">Madinah Hotel</label>
                <input value={hotelMadinah} onChange={e => setHotelMadinah(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl" />
              </div>
              <div className="col-span-2">
                <label className="font-bold block mb-1">Description</label>
                <textarea value={description} onChange={e => setDescription(e.target.value)} rows={2} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl" />
              </div>
              <label className="col-span-2 flex items-center gap-2 font-bold">
                <input type="checkbox" checked={showOnline} onChange={e => setShowOnline(e.target.checked)} /> Show on Public Online Booking Portal
              </label>
              <div className="col-span-2 flex justify-end gap-2 pt-2">
                <button type="button" onClick={close} className="px-4 py-2 rounded-xl border border-cream-200 font-bold">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-gold-500 text-white font-bold">Save Package</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
