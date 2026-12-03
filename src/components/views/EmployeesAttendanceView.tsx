import React, { useState } from 'react';
import { useAccounting } from '../../context/AccountingContext';
import { AttendanceStatus } from '../../types';
import { UserCog, CalendarCheck, Plus, Banknote, X } from 'lucide-react';

interface EmployeesAttendanceViewProps {
  mode: 'employees' | 'attendance';
}

export const EmployeesAttendanceView: React.FC<EmployeesAttendanceViewProps> = ({ mode }) => {
  const {
    employees,
    attendance,
    branches,
    accounts,
    createEmployee,
    payEmployeeSalary,
    markAttendance,
    formatMoney,
    hasPerm,
  } = useAccounting();

  const [showAdd, setShowAdd] = useState(false);
  const [fullName, setFullName] = useState('');
  const [designation, setDesignation] = useState('Travel Executive');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [baseSalary, setBaseSalary] = useState(65000);
  const [branchId, setBranchId] = useState(branches[0]?.id || 'br-ho');

  const [attDate, setAttDate] = useState(new Date().toISOString().split('T')[0]);
  const [payAccount, setPayAccount] = useState(accounts.find(a => a.code === '1030')?.id || accounts[0]?.id || 'acc-1010');

  const totalPayroll = employees.filter(e => e.isActive).reduce((s, e) => s + e.baseSalary, 0);
  const cashBanks = accounts.filter(a => a.category === 'ASSET' && (a.subCategory.includes('Cash') || a.subCategory.includes('Bank')));

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await createEmployee({ fullName, designation, phone, email, baseSalary: Number(baseSalary), branchId });
    setFullName('');
    setPhone('');
    setShowAdd(false);
  };

  if (mode === 'employees') {
    return (
      <div className="space-y-6 animate-fade-in pb-12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-cream-950 tracking-tight">Employees & Monthly Payroll</h1>
            <p className="text-xs text-cream-500 mt-1">
              Manage branch staff and pay salaries with automatic Payment Voucher (PV) ledger posting.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="px-3.5 py-2 rounded-xl bg-cream-100 border border-cream-200 text-xs font-extrabold">
              Monthly Payroll: {formatMoney(totalPayroll)}
            </div>
            {hasPerm('settings') && (
              <button onClick={() => setShowAdd(true)} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold-500 text-white font-bold text-xs shadow-creamy">
                <Plus className="w-4 h-4" /> Add Staff
              </button>
            )}
          </div>
        </div>

        <div className="creamy-card p-4 flex items-center gap-3 text-xs">
          <span className="font-bold text-cream-700">Pay Salary From Account:</span>
          <select value={payAccount} onChange={e => setPayAccount(e.target.value)} className="px-3 py-1.5 bg-cream-50 border border-cream-200 rounded-xl font-bold">
            {cashBanks.map(a => <option key={a.id} value={a.id}>{a.code} - {a.name} ({formatMoney(a.balance)})</option>)}
          </select>
        </div>

        <div className="creamy-card overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-cream-100/70 border-b border-cream-200 text-cream-600 uppercase text-[10px] font-bold">
              <tr>
                <th className="py-3 px-4">Staff Name</th>
                <th className="py-3 px-3">Designation</th>
                <th className="py-3 px-3">Branch</th>
                <th className="py-3 px-3">Phone</th>
                <th className="py-3 px-3 text-right">Base Salary</th>
                <th className="py-3 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {employees.map(emp => {
                const br = branches.find(b => b.id === emp.branchId);
                return (
                  <tr key={emp.id} className="hover:bg-cream-50/70">
                    <td className="py-3 px-4 font-bold text-cream-950">{emp.fullName}</td>
                    <td className="py-3 px-3">{emp.designation}</td>
                    <td className="py-3 px-3">{br?.name || emp.branchId}</td>
                    <td className="py-3 px-3 font-mono">{emp.phone}</td>
                    <td className="py-3 px-3 text-right font-mono font-bold">{formatMoney(emp.baseSalary)}</td>
                    <td className="py-3 px-4 text-center">
                      {hasPerm('paySalary') && (
                        <button
                          onClick={() => payEmployeeSalary(emp.id, emp.baseSalary, payAccount)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]"
                        >
                          <Banknote className="w-3.5 h-3.5" /> Pay Salary
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {showAdd && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
            <div className="bg-white rounded-2xl border border-cream-200 shadow-creamy-lg max-w-md w-full p-6 space-y-4 text-xs">
              <div className="flex justify-between items-center pb-2 border-b">
                <h3 className="text-base font-extrabold flex items-center gap-2"><UserCog className="w-4 h-4 text-gold-600" /> Add Employee</h3>
                <button onClick={() => setShowAdd(false)}><X className="w-4 h-4" /></button>
              </div>
              <form onSubmit={handleAdd} className="space-y-3">
                <input required placeholder="Full Name" value={fullName} onChange={e => setFullName(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border rounded-xl font-bold" />
                <input required placeholder="Designation" value={designation} onChange={e => setDesignation(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border rounded-xl" />
                <div className="grid grid-cols-2 gap-2">
                  <input required placeholder="Phone" value={phone} onChange={e => setPhone(e.target.value)} className="px-3 py-2 bg-cream-50 border rounded-xl" />
                  <input type="number" placeholder="Salary" value={baseSalary} onChange={e => setBaseSalary(Number(e.target.value))} className="px-3 py-2 bg-cream-50 border rounded-xl font-mono" />
                </div>
                <select value={branchId} onChange={e => setBranchId(e.target.value)} className="w-full px-3 py-2 bg-cream-50 border rounded-xl">
                  {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 rounded-xl border font-bold">Cancel</button>
                  <button type="submit" className="px-5 py-2 rounded-xl bg-gold-500 text-white font-bold">Save Staff</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Attendance Mode
  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-cream-950 tracking-tight flex items-center gap-2">
            <CalendarCheck className="w-6 h-6 text-gold-600" /> Staff Attendance Register
          </h1>
          <p className="text-xs text-cream-500 mt-1">Mark daily Present, Late, Half Day, Absent, Leave, or Holiday status.</p>
        </div>
        <input type="date" value={attDate} onChange={e => setAttDate(e.target.value)} className="px-3 py-2 bg-white border border-cream-200 rounded-xl text-xs font-bold" />
      </div>

      <div className="creamy-card overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-cream-100/70 border-b border-cream-200 text-cream-600 uppercase text-[10px] font-bold">
            <tr>
              <th className="py-3 px-4">Employee</th>
              <th className="py-3 px-3">Designation</th>
              <th className="py-3 px-3">Current Status ({attDate})</th>
              <th className="py-3 px-4">Quick Mark</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cream-100">
            {employees.map(emp => {
              const rec = attendance.find(a => a.employeeId === emp.id && a.date === attDate);
              return (
                <tr key={emp.id} className="hover:bg-cream-50/70">
                  <td className="py-3 px-4 font-bold text-cream-950">{emp.fullName}</td>
                  <td className="py-3 px-3 text-cream-600">{emp.designation}</td>
                  <td className="py-3 px-3">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      rec?.status === 'PRESENT' ? 'bg-emerald-100 text-emerald-800' :
                      rec?.status === 'LATE' ? 'bg-amber-100 text-amber-800' :
                      rec?.status === 'ABSENT' ? 'bg-rose-100 text-rose-800' : 'bg-cream-100 text-cream-700'
                    }`}>
                      {rec?.status || 'NOT MARKED'}
                    </span>
                    {rec?.checkIn && <span className="ml-2 font-mono text-[10px] text-cream-500">In: {rec.checkIn}</span>}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex flex-wrap gap-1">
                      {(['PRESENT', 'LATE', 'HALF_DAY', 'ABSENT', 'LEAVE', 'HOLIDAY'] as AttendanceStatus[]).map(st => (
                        <button
                          key={st}
                          onClick={() => markAttendance({ employeeId: emp.id, date: attDate, status: st, checkIn: st === 'PRESENT' ? '09:30' : st === 'LATE' ? '09:55' : '' })}
                          className={`px-2 py-1 rounded text-[10px] font-bold border ${
                            rec?.status === st ? 'bg-cream-900 text-gold-300 border-cream-900' : 'bg-cream-50 border-cream-200 hover:border-gold-400'
                          }`}
                        >
                          {st.replace('_', ' ')}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
