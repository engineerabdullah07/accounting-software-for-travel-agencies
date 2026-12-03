import React, { useState } from 'react';
import { useAccounting } from '../../context/AccountingContext';
import { UserPermissions, UserRole } from '../../types';
import { GitBranch, Shield, History, Settings, HelpCircle, Plus, X, Check } from 'lucide-react';

interface AdminViewProps {
  mode: 'branches' | 'users' | 'activity' | 'settings' | 'guide';
}

export const AdminViews: React.FC<AdminViewProps> = ({ mode }) => {
  const {
    branches,
    setActiveBranchId,
    bookings,
    pilgrims,
    vouchers,
    users,
    activityLogs,
    agencyProfile,
    createBranch,
    createUser,
    updateUserRights,
    updateAgencyProfile,
    formatMoney,
  } = useAccounting();

  // Branch state
  const [showAddBr, setShowAddBr] = useState(false);
  const [brCode, setBrCode] = useState('');
  const [brName, setBrName] = useState('');
  const [brCity, setBrCity] = useState('');
  const [brPhone, setBrPhone] = useState('');

  // User state
  const [showAddUsr, setShowAddUsr] = useState(false);
  const [uName, setUName] = useState('');
  const [uFull, setUFull] = useState('');
  const [uRole, setURole] = useState<UserRole>('BOOKING_STAFF');
  const [uBranch, setUBranch] = useState('');
  const [uPass, setUPass] = useState('');

  // Activity filter
  const [logSearch, setLogSearch] = useState('');

  // Settings form
  const [formProfile, setFormProfile] = useState(agencyProfile);

  if (mode === 'branches') {
    return (
      <div className="space-y-6 animate-fade-in pb-12">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-extrabold text-cream-950 tracking-tight">Branch Offices</h1>
            <p className="text-xs text-cream-500 mt-1">Branch-level isolation, automatic branch Cash accounts, and performance comparison.</p>
          </div>
          <button onClick={() => setShowAddBr(true)} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold-500 text-white font-bold text-xs shadow-creamy">
            <Plus className="w-4 h-4" /> Add Branch
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {branches.map(br => {
            const brBookings = bookings.filter(b => b.branchId === br.id);
            const brPilgrims = pilgrims.filter(p => p.branchId === br.id);
            const brPending = vouchers.filter(v => v.branchId === br.id && v.approvalStatus === 'PENDING').length;
            const brRev = brBookings.reduce((s, b) => s + b.totalAmount, 0);
            return (
              <div key={br.id} className="creamy-card p-5 space-y-3 text-xs">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="px-2 py-0.5 rounded bg-cream-900 text-gold-300 font-mono font-bold text-[10px]">{br.code}</span>
                    <h3 className="text-base font-extrabold text-cream-950 mt-1">{br.name}</h3>
                    <div className="text-cream-500">{br.city} • {br.phone}</div>
                  </div>
                  <button
                    onClick={() => setActiveBranchId(br.id)}
                    className="px-3 py-1.5 rounded-xl bg-gold-50 border border-gold-300 text-gold-900 font-bold hover:bg-gold-100"
                  >
                    View Branch
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2 pt-3 border-t border-cream-100 text-center">
                  <div className="p-2 rounded-lg bg-cream-50"><div className="font-extrabold">{brBookings.length}</div><div className="text-[10px] text-cream-500">Bookings</div></div>
                  <div className="p-2 rounded-lg bg-cream-50"><div className="font-extrabold">{brPilgrims.length}</div><div className="text-[10px] text-cream-500">Pilgrims</div></div>
                  <div className="p-2 rounded-lg bg-amber-50"><div className="font-extrabold text-amber-900">{brPending}</div><div className="text-[10px] text-amber-700">Pending</div></div>
                  <div className="p-2 rounded-lg bg-emerald-50"><div className="font-extrabold font-mono text-emerald-900">{formatMoney(brRev)}</div><div className="text-[10px] text-emerald-700">Volume</div></div>
                </div>
              </div>
            );
          })}
        </div>

        {showAddBr && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 text-xs">
              <div className="flex justify-between items-center pb-2 border-b">
                <h3 className="text-base font-extrabold flex items-center gap-2"><GitBranch className="w-4 h-4 text-gold-600" /> New Branch Office</h3>
                <button onClick={() => setShowAddBr(false)}><X className="w-4 h-4" /></button>
              </div>
              <form
                onSubmit={async e => {
                  e.preventDefault();
                  await createBranch({ code: brCode, name: brName, city: brCity, phone: brPhone, address: brCity });
                  setBrCode('');
                  setBrName('');
                  setShowAddBr(false);
                }}
                className="space-y-3"
              >
                <input required placeholder="Branch Code (e.g. ISB)" value={brCode} onChange={e => setBrCode(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border rounded-xl font-mono uppercase font-bold" />
                <input required placeholder="Branch Name (e.g. Islamabad Blue Area)" value={brName} onChange={e => setBrName(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border rounded-xl font-bold" />
                <input placeholder="City" value={brCity} onChange={e => setBrCity(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border rounded-xl" />
                <input placeholder="Phone" value={brPhone} onChange={e => setBrPhone(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border rounded-xl" />
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowAddBr(false)} className="px-4 py-2 rounded-xl border font-bold">Cancel</button>
                  <button type="submit" className="px-5 py-2 rounded-xl bg-gold-500 text-white font-bold">Create Branch</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (mode === 'users') {
    const permKeys: Array<{ k: keyof UserPermissions; label: string }> = [
      { k: 'see', label: 'View' },
      { k: 'addEdit', label: 'Add/Edit' },
      { k: 'delete', label: 'Delete' },
      { k: 'approve', label: 'Approve' },
      { k: 'accountsReports', label: 'Reports' },
      { k: 'paySalary', label: 'Salary' },
      { k: 'sendReminders', label: 'Remind' },
      { k: 'settings', label: 'Admin' },
    ];
    return (
      <div className="space-y-6 animate-fade-in pb-12">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-extrabold text-cream-950 tracking-tight">Users & Access Control</h1>
            <p className="text-xs text-cream-500 mt-1">Manage staff logins, branch assignments, and role-based module permissions.</p>
          </div>
          <button onClick={() => setShowAddUsr(true)} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold-500 text-white font-bold text-xs shadow-creamy">
            <Plus className="w-4 h-4" /> New Staff Login
          </button>
        </div>

        <div className="creamy-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-cream-100/70 border-b text-[10px] font-bold uppercase text-cream-600">
                <tr>
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-3">Role / Branch</th>
                  {permKeys.map(pk => <th key={pk.k} className="py-3 px-2 text-center">{pk.label}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-100">
                {users.map(u => {
                  const br = branches.find(b => b.id === u.branchId);
                  return (
                    <tr key={u.id} className="hover:bg-cream-50/70">
                      <td className="py-3 px-4">
                        <div className="font-bold text-cream-950">{u.fullName}</div>
                        <div className="font-mono text-[10px] text-cream-500">@{u.username}</div>
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded bg-gold-100 text-gold-900 font-bold text-[10px]">{u.role}</span>
                        <div className="text-[10px] text-cream-500 mt-0.5">{br ? br.name : 'All Branches'}</div>
                      </td>
                      {permKeys.map(pk => (
                        <td key={pk.k} className="py-3 px-2 text-center">
                          <input
                            type="checkbox"
                            checked={Boolean(u.permissions?.[pk.k])}
                            disabled={u.role === 'ADMIN'}
                            onChange={e =>
                              updateUserRights(u.id, {
                                permissions: { ...u.permissions, [pk.k]: e.target.checked },
                              })
                            }
                            className="rounded border-cream-300 text-gold-600"
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {showAddUsr && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 text-xs">
              <div className="flex justify-between items-center pb-2 border-b">
                <h3 className="text-base font-extrabold flex items-center gap-2"><Shield className="w-4 h-4 text-gold-600" /> Add Staff User</h3>
                <button onClick={() => setShowAddUsr(false)}><X className="w-4 h-4" /></button>
              </div>
              <form
                onSubmit={async e => {
                  e.preventDefault();
                  await createUser({ username: uName, fullName: uFull, role: uRole, branchId: uBranch || null, password: uPass });
                  setUName('');
                  setUFull('');
                  setShowAddUsr(false);
                }}
                className="space-y-3"
              >
                <input required placeholder="Username (e.g. sara.booking)" value={uName} onChange={e => setUName(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border rounded-xl font-mono" />
                <input required placeholder="Full Name" value={uFull} onChange={e => setUFull(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border rounded-xl font-bold" />
                <select value={uRole} onChange={e => setURole(e.target.value as UserRole)} className="w-full px-3 py-2 bg-cream-50 border rounded-xl font-bold">
                  <option value="ADMIN">ADMIN</option>
                  <option value="MANAGER">MANAGER</option>
                  <option value="ACCOUNTANT">ACCOUNTANT</option>
                  <option value="BOOKING_STAFF">BOOKING_STAFF</option>
                  <option value="OFFICE_STAFF">OFFICE_STAFF</option>
                  <option value="VIEW_ONLY">VIEW_ONLY</option>
                </select>
                <select value={uBranch} onChange={e => setUBranch(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border rounded-xl">
                  <option value="">All Branches</option>
                  {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
                <input required type="password" placeholder="Password" value={uPass} onChange={e => setUPass(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border rounded-xl" />
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowAddUsr(false)} className="px-4 py-2 rounded-xl border font-bold">Cancel</button>
                  <button type="submit" className="px-5 py-2 rounded-xl bg-gold-500 text-white font-bold">Create User</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (mode === 'activity') {
    const filteredLogs = activityLogs.filter(
      l =>
        l.username.toLowerCase().includes(logSearch.toLowerCase()) ||
        l.action.toLowerCase().includes(logSearch.toLowerCase()) ||
        l.details.toLowerCase().includes(logSearch.toLowerCase())
    );
    return (
      <div className="space-y-6 animate-fade-in pb-12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-cream-950 tracking-tight flex items-center gap-2">
              <History className="w-6 h-6 text-gold-600" /> Activity Audit Log
            </h1>
            <p className="text-xs text-cream-500 mt-1">Chronological security and accounting audit trail.</p>
          </div>
          <input
            value={logSearch}
            onChange={e => setLogSearch(e.target.value)}
            placeholder="Search user, action, or details..."
            className="px-3 py-2 bg-white border border-cream-200 rounded-xl text-xs w-full sm:w-72"
          />
        </div>
        <div className="creamy-card overflow-hidden text-xs">
          <table className="w-full text-left">
            <thead className="bg-cream-100/70 border-b text-[10px] font-bold uppercase text-cream-600">
              <tr>
                <th className="py-2.5 px-4">Time</th>
                <th className="py-2.5 px-3">User</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Details</th>
                <th className="py-2.5 px-4">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {filteredLogs.map(l => (
                <tr key={l.id}>
                  <td className="py-2 px-4 font-mono text-[11px] text-cream-500">{l.createdAt.replace('T', ' ').slice(0, 19)}</td>
                  <td className="py-2 px-3 font-bold">{l.username}</td>
                  <td className="py-2 px-3"><span className="px-2 py-0.5 rounded bg-cream-100 font-mono font-bold text-[10px]">{l.action}</span></td>
                  <td className="py-2 px-3">{l.details}</td>
                  <td className="py-2 px-4 font-mono text-[11px] text-cream-400">{l.ipAddress}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (mode === 'settings') {
    const mods = formProfile.customize?.modules || {
      bookings: true, pilgrims: true, tickets: true, packages: true, leads: true, followups: true, reminders: true, hr: true,
    };
    return (
      <div className="space-y-6 animate-fade-in pb-12 max-w-4xl">
        <div>
          <h1 className="text-2xl font-extrabold text-cream-950 tracking-tight flex items-center gap-2">
            <Settings className="w-6 h-6 text-gold-600" /> Agency Settings & Module Customization
          </h1>
          <p className="text-xs text-cream-500 mt-1">Configure company details, invoice bank terms, WhatsApp reminder templates, and visible sidebar modules.</p>
        </div>

        <form
          onSubmit={e => {
            e.preventDefault();
            updateAgencyProfile(formProfile);
          }}
          className="space-y-5 text-xs"
        >
          <div className="creamy-card p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-bold block mb-1">Agency Name</label>
              <input value={formProfile.agencyName} onChange={e => setFormProfile({ ...formProfile, agencyName: e.target.value })} className="w-full px-3 py-2 bg-cream-50 border rounded-xl font-bold" />
            </div>
            <div>
              <label className="font-bold block mb-1">License / IATA #</label>
              <input value={formProfile.licenseNo} onChange={e => setFormProfile({ ...formProfile, licenseNo: e.target.value })} className="w-full px-3 py-2 bg-cream-50 border rounded-xl font-mono" />
            </div>
            <div>
              <label className="font-bold block mb-1">NTN</label>
              <input value={formProfile.ntn || ''} onChange={e => setFormProfile({ ...formProfile, ntn: e.target.value })} className="w-full px-3 py-2 bg-cream-50 border rounded-xl font-mono" />
            </div>
            <div>
              <label className="font-bold block mb-1">Phone</label>
              <input value={formProfile.phone} onChange={e => setFormProfile({ ...formProfile, phone: e.target.value })} className="w-full px-3 py-2 bg-cream-50 border rounded-xl" />
            </div>
            <div className="sm:col-span-2">
              <label className="font-bold block mb-1">Print Bank Details</label>
              <input value={formProfile.bankDetails || ''} onChange={e => setFormProfile({ ...formProfile, bankDetails: e.target.value })} className="w-full px-3 py-2 bg-cream-50 border rounded-xl" />
            </div>
            <div className="sm:col-span-2">
              <label className="font-bold block mb-1">Invoice & Booking Terms</label>
              <textarea value={formProfile.invoiceTerms || ''} onChange={e => setFormProfile({ ...formProfile, invoiceTerms: e.target.value })} rows={2} className="w-full px-3 py-2 bg-cream-50 border rounded-xl" />
            </div>
            <div className="sm:col-span-2">
              <label className="font-bold block mb-1">WhatsApp Payment Reminder Template</label>
              <textarea value={formProfile.reminderTemplate || ''} onChange={e => setFormProfile({ ...formProfile, reminderTemplate: e.target.value })} rows={2} className="w-full px-3 py-2 bg-cream-50 border rounded-xl" />
            </div>
          </div>

          <div className="creamy-card p-5 space-y-3">
            <h3 className="font-extrabold text-sm text-cream-950">Enabled Modules</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {Object.entries(mods).map(([k, val]) => (
                <label key={k} className="flex items-center gap-2 p-2.5 rounded-xl bg-cream-50 border border-cream-200 font-bold capitalize cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(val)}
                    onChange={e =>
                      setFormProfile({
                        ...formProfile,
                        customize: {
                          ...formProfile.customize!,
                          modules: { ...mods, [k]: e.target.checked },
                        },
                      })
                    }
                  />
                  <span>{k}</span>
                </label>
              ))}
            </div>
          </div>

          <button type="submit" className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-cream-900 text-gold-300 font-bold shadow-creamy">
            <Check className="w-4 h-4" /> Save Agency Configuration
          </button>
        </form>
      </div>
    );
  }

  // Operations Guide
  return (
    <div className="space-y-6 animate-fade-in pb-12 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-cream-950 tracking-tight flex items-center gap-2">
          <HelpCircle className="w-6 h-6 text-gold-600" /> TravelLedger Operations Guide
        </h1>
        <p className="text-xs text-cream-500 mt-1">Quick reference for travel desk bookings, approvals, and double-entry accounting.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        {[
          { q: 'How do I record an Umrah / Tour booking?', a: 'Open Bookings & Umrah → New Booking. Select the client, package, hotels, travellers, pricing, and advance received. TravelLedger creates pilgrim visa records and the receipt voucher automatically.' },
          { q: 'How does Voucher Approval work?', a: 'Staff without Approve rights create vouchers as UNAPPROVED. A Manager or Accountant approves them in Vouchers Center before balances reflect in Trial Balance & Khatas.' },
          { q: 'How do I track On-Hold Air Tickets?', a: 'Log the PNR with status ON HOLD and enter the GDS Time Limit. It appears automatically in Dashboard alerts and Navbar notifications.' },
          { q: 'How do clients book or check Visa Status online?', a: 'Share the Portal link (#/book for online package requests, #/track for self-service booking & visa status lookup by Booking # + Mobile).' },
        ].map((g, i) => (
          <div key={i} className="creamy-card p-5 space-y-1.5">
            <h3 className="font-extrabold text-sm text-cream-950">{g.q}</h3>
            <p className="text-cream-600 leading-relaxed">{g.a}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
