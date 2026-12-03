import React, { useState } from 'react';
import { useAccounting } from '../../context/AccountingContext';
import { Lead, LeadStage } from '../../types';
import { Target, Plus, LayoutGrid, List, Phone, MessageCircle, ArrowRightCircle, X } from 'lucide-react';
import { NavTab } from '../layout/Sidebar';

interface LeadsViewProps {
  externalOpenNew?: boolean;
  onCloseExternalNew?: () => void;
  onNavigate: (tab: NavTab) => void;
}

const STAGES: Array<{ id: LeadStage; label: string }> = [
  { id: 'NEW', label: 'New' },
  { id: 'CONTACTED', label: 'Contacted' },
  { id: 'FOLLOW_UP', label: 'Follow-up' },
  { id: 'QUOTED', label: 'Quoted' },
  { id: 'WON', label: 'Won' },
  { id: 'LOST', label: 'Lost' },
];

export const LeadsView: React.FC<LeadsViewProps> = ({ externalOpenNew, onCloseExternalNew, onNavigate }) => {
  const { leads, createLead, updateLead, addParty, formatMoney, hasPerm } = useAccounting();
  const [viewMode, setViewMode] = useState<'KANBAN' | 'LIST'>('KANBAN');
  const [showNew, setShowNew] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [noteInput, setNoteInput] = useState('');

  const isOpen = showNew || Boolean(externalOpenNew);
  const close = () => {
    setShowNew(false);
    if (onCloseExternalNew) onCloseExternalNew();
  };

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [source, setSource] = useState('WhatsApp');
  const [category, setCategory] = useState('UMRAH');
  const [temperature, setTemperature] = useState<'HOT' | 'WARM' | 'COLD'>('HOT');
  const [estimatedValue, setEstimatedValue] = useState(250000);
  const [nextFollowUp, setNextFollowUp] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await createLead({ name, phone, source, category, temperature, estimatedValue, nextFollowUp, notes });
    setName('');
    setPhone('');
    setNotes('');
    close();
  };

  const setQuickFollowUp = async (lead: Lead, days: number) => {
    const dt = new Date(Date.now() + days * 86400000).toISOString().split('T')[0];
    await updateLead(lead.id, { nextFollowUp: dt, activityNote: `Scheduled follow-up for ${dt}` });
  };

  const convertToCustomer = async (lead: Lead) => {
    await addParty({
      type: 'CUSTOMER',
      segment: 'B2C',
      name: lead.name,
      phone: lead.phone,
      email: lead.email,
      openingBalance: 0,
    });
    await updateLead(lead.id, { stage: 'WON', activityNote: 'Converted to Client Khata' });
    setSelectedLead(null);
    onNavigate('clientLedgers');
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-cream-950 tracking-tight">CRM Leads Pipeline</h1>
          <p className="text-xs text-cream-500 mt-1">
            Kanban & List pipeline across 6 stages with temperature badges, follow-up scheduler, and lead conversion.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex bg-cream-100 p-1 rounded-xl text-xs">
            <button onClick={() => setViewMode('KANBAN')} className={`flex items-center gap-1 px-3 py-1 rounded-lg font-bold ${viewMode === 'KANBAN' ? 'bg-white shadow-sm' : 'text-cream-600'}`}>
              <LayoutGrid className="w-3.5 h-3.5" /> Kanban
            </button>
            <button onClick={() => setViewMode('LIST')} className={`flex items-center gap-1 px-3 py-1 rounded-lg font-bold ${viewMode === 'LIST' ? 'bg-white shadow-sm' : 'text-cream-600'}`}>
              <List className="w-3.5 h-3.5" /> List
            </button>
          </div>
          {hasPerm('addEdit') && (
            <button onClick={() => setShowNew(true)} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold-500 hover:bg-gold-600 text-white font-bold text-xs shadow-creamy">
              <Plus className="w-4 h-4" /> New Lead
            </button>
          )}
        </div>
      </div>

      {viewMode === 'KANBAN' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-4">
          {STAGES.map(st => {
            const stageLeads = leads.filter(l => l.stage === st.id);
            return (
              <div key={st.id} className="bg-cream-100/70 border border-cream-200 rounded-2xl p-3 space-y-2.5 min-h-[340px]">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-extrabold text-cream-950">{st.label}</span>
                  <span className="px-2 py-0.5 rounded-full bg-white text-[10px] font-bold text-cream-700 border border-cream-200">
                    {stageLeads.length}
                  </span>
                </div>
                <div className="space-y-2">
                  {stageLeads.map(l => (
                    <div
                      key={l.id}
                      onClick={() => setSelectedLead(l)}
                      className="bg-white p-3 rounded-xl border border-cream-200 shadow-sm hover:border-gold-400 cursor-pointer space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                          l.temperature === 'HOT' ? 'bg-rose-100 text-rose-800' :
                          l.temperature === 'WARM' ? 'bg-amber-100 text-amber-800' : 'bg-sky-100 text-sky-800'
                        }`}>
                          {l.temperature}
                        </span>
                        <span className="text-[10px] text-cream-400 font-semibold">{l.source}</span>
                      </div>
                      <div className="font-bold text-cream-950 leading-snug">{l.name}</div>
                      <div className="text-[11px] text-cream-500">{l.category} • {formatMoney(l.estimatedValue)}</div>
                      <div className="pt-1 flex items-center justify-between text-[10px] text-cream-500 border-t border-cream-100">
                        <span>Next: {l.nextFollowUp || '-'}</span>
                        <select
                          value={l.stage}
                          onClick={e => e.stopPropagation()}
                          onChange={e => updateLead(l.id, { stage: e.target.value })}
                          className="bg-cream-50 border border-cream-200 rounded px-1 py-0.5 text-[10px] font-bold"
                        >
                          {STAGES.map(opt => <option key={opt.id} value={opt.id}>{opt.label}</option>)}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="creamy-card overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-cream-100/70 border-b border-cream-200 text-cream-600 uppercase text-[10px] font-bold">
              <tr>
                <th className="py-3 px-4">Lead</th>
                <th className="py-3 px-3">Source / Category</th>
                <th className="py-3 px-3">Temperature</th>
                <th className="py-3 px-3">Stage</th>
                <th className="py-3 px-3 text-right">Est. Value</th>
                <th className="py-3 px-3">Next Follow-up</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {leads.map(l => (
                <tr key={l.id} className="hover:bg-cream-50/70">
                  <td className="py-3 px-4">
                    <div className="font-bold text-cream-950">{l.name}</div>
                    <div className="text-[11px] text-cream-500">{l.phone}</div>
                  </td>
                  <td className="py-3 px-3">{l.source} • {l.category}</td>
                  <td className="py-3 px-3 font-bold">{l.temperature}</td>
                  <td className="py-3 px-3">
                    <select value={l.stage} onChange={e => updateLead(l.id, { stage: e.target.value })} className="px-2 py-1 bg-cream-50 border border-cream-200 rounded-lg font-bold text-[11px]">
                      {STAGES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </select>
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-bold">{formatMoney(l.estimatedValue)}</td>
                  <td className="py-3 px-3 font-mono">{l.nextFollowUp || '-'}</td>
                  <td className="py-3 px-4 text-center">
                    <button onClick={() => setSelectedLead(l)} className="px-2.5 py-1 rounded-lg bg-cream-100 font-bold hover:bg-gold-100">Open</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* New Lead Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="bg-white rounded-2xl border border-cream-200 shadow-creamy-lg max-w-lg w-full p-6 space-y-4 text-xs">
            <div className="flex justify-between items-center pb-2 border-b">
              <h3 className="text-base font-extrabold text-cream-950 flex items-center gap-2"><Target className="w-4 h-4 text-gold-600" /> Add CRM Lead</h3>
              <button onClick={close}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCreate} className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="font-bold block mb-1">Client / Inquiry Name *</label>
                <input required value={name} onChange={e => setName(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl font-bold" />
              </div>
              <div>
                <label className="font-bold block mb-1">Mobile / WhatsApp *</label>
                <input required value={phone} onChange={e => setPhone(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl" />
              </div>
              <div>
                <label className="font-bold block mb-1">Source</label>
                <select value={source} onChange={e => setSource(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl">
                  {['Walk-in', 'WhatsApp', 'Phone Call', 'Instagram', 'Facebook', 'Website', 'Referral', 'Corporate', 'B2B Agent', 'Other'].map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">Service Category</label>
                <select value={category} onChange={e => setCategory(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl">
                  <option value="UMRAH">Umrah</option>
                  <option value="HAJJ">Hajj</option>
                  <option value="AIR_TICKET">Air Ticket</option>
                  <option value="VISA">Visa</option>
                  <option value="TOUR">Tour</option>
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">Temperature</label>
                <select value={temperature} onChange={e => setTemperature(e.target.value as any)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl font-bold">
                  <option value="HOT">Hot</option>
                  <option value="WARM">Warm</option>
                  <option value="COLD">Cold</option>
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">Estimated Value</label>
                <input type="number" value={estimatedValue} onChange={e => setEstimatedValue(Number(e.target.value))} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl font-mono" />
              </div>
              <div>
                <label className="font-bold block mb-1">Next Follow-up</label>
                <input type="date" value={nextFollowUp} onChange={e => setNextFollowUp(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl" />
              </div>
              <div className="col-span-2">
                <label className="font-bold block mb-1">Notes</label>
                <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} className="w-full px-3 py-2 bg-cream-50 border border-cream-200 rounded-xl" />
              </div>
              <div className="col-span-2 flex justify-end gap-2 pt-2">
                <button type="button" onClick={close} className="px-4 py-2 rounded-xl border border-cream-200 font-bold">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-gold-500 text-white font-bold">Save Lead</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lead Detail & Convert Modal */}
      {selectedLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="bg-white rounded-2xl border border-cream-200 shadow-creamy-lg max-w-lg w-full p-6 space-y-4 text-xs">
            <div className="flex justify-between items-center pb-2 border-b">
              <div>
                <h3 className="text-base font-extrabold text-cream-950">{selectedLead.name}</h3>
                <div className="text-cream-500">{selectedLead.phone} • {selectedLead.source} • {selectedLead.category}</div>
              </div>
              <button onClick={() => setSelectedLead(null)}><X className="w-4 h-4" /></button>
            </div>

            <div className="flex flex-wrap gap-2">
              <a href={`tel:${selectedLead.phone}`} className="px-3 py-1.5 rounded-lg bg-cream-100 font-bold flex items-center gap-1">
                <Phone className="w-3.5 h-3.5" /> Call
              </a>
              <a
                href={`https://wa.me/${selectedLead.phone.replace(/\D/g, '').replace(/^0/, '92')}`}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold flex items-center gap-1"
              >
                <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
              </a>
              <button onClick={() => convertToCustomer(selectedLead)} className="px-3 py-1.5 rounded-lg bg-gold-500 text-white font-bold flex items-center gap-1">
                <ArrowRightCircle className="w-3.5 h-3.5" /> Turn into Customer
              </button>
              <button onClick={() => { setSelectedLead(null); onNavigate('bookings'); }} className="px-3 py-1.5 rounded-lg bg-cream-900 text-gold-300 font-bold">
                Make Booking
              </button>
            </div>

            <div>
              <div className="font-bold text-cream-700 mb-1.5">Quick Follow-up Schedule</div>
              <div className="flex gap-1.5">
                {[{ l: 'Tomorrow', d: 1 }, { l: '3 Days', d: 3 }, { l: '1 Week', d: 7 }, { l: '1 Month', d: 30 }].map(q => (
                  <button key={q.l} onClick={() => setQuickFollowUp(selectedLead, q.d)} className="px-2.5 py-1 rounded-lg bg-cream-50 border border-cream-200 hover:border-gold-400 font-semibold">
                    {q.l}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-bold text-cream-700">Activity Timeline</div>
              <div className="flex gap-2">
                <input
                  value={noteInput}
                  onChange={e => setNoteInput(e.target.value)}
                  placeholder="Add call or quote note..."
                  className="flex-1 px-3 py-1.5 bg-cream-50 border border-cream-200 rounded-lg"
                />
                <button
                  onClick={async () => {
                    if (!noteInput.trim()) return;
                    await updateLead(selectedLead.id, { activityNote: noteInput });
                    setNoteInput('');
                    setSelectedLead(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-cream-900 text-gold-300 font-bold"
                >
                  Log Note
                </button>
              </div>
              <div className="max-h-36 overflow-y-auto space-y-1.5">
                {selectedLead.activities.map((a, idx) => (
                  <div key={idx} className="p-2 rounded-lg bg-cream-50 border border-cream-100">
                    <div className="font-semibold text-cream-900">{a.note}</div>
                    <div className="text-[10px] text-cream-400">{a.date} • {a.by}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
