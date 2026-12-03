import React, { useState } from 'react';
import { useAccounting } from '../../context/AccountingContext';
import { Phone, MessageCircle, Calendar } from 'lucide-react';

export const FollowUpsView: React.FC = () => {
  const { leads, currentUser, agencyProfile, updateLead, formatMoney } = useAccounting();
  const [tab, setTab] = useState<'TODAY' | 'NEXT7' | 'MINE'>('TODAY');

  const today = new Date().toISOString().split('T')[0];
  const next7 = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];

  const activeLeads = leads.filter(l => l.stage !== 'WON' && l.stage !== 'LOST');
  const filtered = activeLeads.filter(l => {
    if (tab === 'TODAY') return !l.nextFollowUp || l.nextFollowUp <= today;
    if (tab === 'NEXT7') return l.nextFollowUp >= today && l.nextFollowUp <= next7;
    return l.assignedTo === currentUser?.fullName;
  });

  const openWhatsApp = (phone: string, name: string, category: string) => {
    const clean = phone.replace(/\D/g, '').replace(/^0/, '92');
    const text = `Hello ${name}, this is ${agencyProfile.agencyName} following up on your ${category} inquiry. Let us know when would be a good time to talk.`;
    window.open(`https://wa.me/${clean}?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <div>
        <h1 className="text-2xl font-extrabold text-cream-950 tracking-tight">CRM Follow-ups Desk</h1>
        <p className="text-xs text-cream-500 mt-1">
          Daily call queue with one-click WhatsApp Roman-Urdu follow-up templates and instant outcome buttons.
        </p>
      </div>

      <div className="flex gap-1.5 bg-cream-100 p-1 rounded-xl w-fit text-xs">
        {[
          { id: 'TODAY' as const, label: 'Today & Overdue' },
          { id: 'NEXT7' as const, label: 'Next 7 Days' },
          { id: 'MINE' as const, label: 'Assigned to Me' },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-1.5 rounded-lg font-bold ${tab === t.id ? 'bg-white text-cream-950 shadow-sm' : 'text-cream-600'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.length === 0 ? (
          <div className="creamy-card p-8 text-center text-xs text-cream-400 md:col-span-2">
            No follow-ups in this filter. Great job staying caught up!
          </div>
        ) : (
          filtered.map(l => (
            <div key={l.id} className="creamy-card p-5 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-extrabold text-sm text-cream-950">{l.name}</div>
                  <div className="text-cream-500">{l.phone} • {l.category} • {formatMoney(l.estimatedValue)}</div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-gold-100 text-gold-900 font-bold text-[10px]">{l.stage}</span>
              </div>

              <div className="text-cream-700 bg-cream-50 p-2.5 rounded-xl border border-cream-100">
                {l.notes || 'No notes recorded.'}
                <div className="text-[10px] text-cream-400 mt-1 flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> Due: {l.nextFollowUp || 'Today'} • Assigned: {l.assignedTo}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-cream-100">
                <div className="flex gap-1.5">
                  <a href={`tel:${l.phone}`} className="px-2.5 py-1.5 rounded-lg bg-cream-100 font-bold flex items-center gap-1">
                    <Phone className="w-3 h-3" /> Call
                  </a>
                  <button onClick={() => openWhatsApp(l.phone, l.name, l.category)} className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1">
                    <MessageCircle className="w-3 h-3" /> WhatsApp
                  </button>
                </div>

                <div className="flex flex-wrap gap-1">
                  <button onClick={() => updateLead(l.id, { stage: 'QUOTED', activityNote: 'Interested — Quote shared' })} className="px-2 py-1 rounded bg-sky-50 text-sky-800 border border-sky-200 font-bold">Interested</button>
                  <button onClick={() => updateLead(l.id, { nextFollowUp: new Date(Date.now() + 86400000).toISOString().split('T')[0], activityNote: 'No answer — Rescheduled tomorrow' })} className="px-2 py-1 rounded bg-amber-50 text-amber-800 border border-amber-200 font-bold">No Answer</button>
                  <button onClick={() => updateLead(l.id, { stage: 'WON', activityNote: 'Marked Booked!' })} className="px-2 py-1 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">Booked</button>
                  <button onClick={() => updateLead(l.id, { stage: 'LOST', activityNote: 'Marked Not Interested' })} className="px-2 py-1 rounded bg-rose-50 text-rose-800 border border-rose-200 font-bold">Not Interested</button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
