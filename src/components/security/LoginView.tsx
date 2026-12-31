import React, { useState } from 'react';
import { useAccounting } from '../../context/AccountingContext';
import { Building2, KeyRound, Eye, EyeOff, ArrowRight, Globe, SearchCheck, ShieldCheck } from 'lucide-react';

interface LoginViewProps {
  onOpenPortal: (mode: 'book' | 'track') => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onOpenPortal }) => {
  const { login, agencyProfile } = useAccounting();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    await login(username, password);
    setSubmitting(false);
  };

  const handleQuickDemo = async () => {
    setUsername('admin');
    setPassword('Travel@2026');
    setSubmitting(true);
    await login('admin', 'Travel@2026');
    setSubmitting(false);
  };

  return (
    <div className="min-h-screen bg-[#F7F4EE] flex flex-col justify-between p-4 sm:p-8 text-[#1C1917]">
      {/* Top Bar */}
      <div className="max-w-5xl w-full mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#1C1917] text-[#FAF8F4] flex items-center justify-center">
            <Building2 className="w-4 h-4" strokeWidth={1.5} />
          </div>
          <div>
            <div className="font-semibold text-sm text-[#1C1917] tracking-tight">
              TravelLedger ERP
            </div>
            <div className="text-[11px] text-[#78716C] font-normal">
              {agencyProfile.agencyName} · Travel & Accounting Workspace
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenPortal('book')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#1C1917]/10 text-[#1C1917] hover:bg-[#FAF8F4] text-xs font-medium transition-colors"
          >
            <Globe className="w-4 h-4 text-[#57534E]" strokeWidth={1.5} />
            <span>Packages Portal</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenPortal('track')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#1C1917]/10 text-[#1C1917] hover:bg-[#FAF8F4] text-xs font-medium transition-colors"
          >
            <SearchCheck className="w-4 h-4 text-sage-600" strokeWidth={1.5} />
            <span>Track Booking</span>
          </button>
        </div>
      </div>

      {/* Main Split Card */}
      <div className="max-w-5xl w-full mx-auto my-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Ledger Editorial Panel */}
        <div className="lg:col-span-7 bg-[#FFFFFF] rounded-xl p-8 border border-[#1C1917]/10 shadow-creamy flex flex-col justify-between">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#F7F4EE] text-[#57534E] border border-[#1C1917]/10">
              <ShieldCheck className="w-4 h-4 text-sage-600" strokeWidth={1.5} />
              Multi-Branch Travel Ledger
            </span>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight leading-snug text-[#1C1917]">
              Double-entry travel accounting, ticketing, and Umrah dispatch in one register.
            </h1>
            <p className="text-sm text-[#57534E] leading-relaxed max-w-lg">
              Manage Umrah & tour bookings, pilgrim visas, GDS air ticketing, client khatas, maker-checker vouchers, CRM pipelines, and financial statements across every branch.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-8 pt-6 border-t border-[#1C1917]/10 text-xs">
            <div className="p-3.5 rounded-lg bg-[#FAF8F4] border border-[#1C1917]/10">
              <div className="text-[#1C1917] font-semibold text-xs">Multi-Branch</div>
              <div className="text-[#78716C] text-[11px] mt-1">Branch-isolated ledgers</div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#FAF8F4] border border-[#1C1917]/10">
              <div className="text-[#1C1917] font-semibold text-xs">Balanced Books</div>
              <div className="text-[#78716C] text-[11px] mt-1">Trial Balance & P&L</div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#FAF8F4] border border-[#1C1917]/10">
              <div className="text-[#1C1917] font-semibold text-xs">Client Portal</div>
              <div className="text-[#78716C] text-[11px] mt-1">Online booking & tracking</div>
            </div>
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-[#1C1917]/10 shadow-creamy p-7 sm:p-8 flex flex-col justify-center">
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-[#1C1917]">Sign in</h2>
            <p className="text-xs text-[#78716C] mt-1">
              Access your agency desk with your staff username and password.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-xs font-medium text-[#57534E] block mb-1.5">Username</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
                className="w-full px-3.5 py-2 text-sm bg-[#FAF8F4] border border-[#1C1917]/15 rounded-lg text-[#1C1917] font-medium focus:outline-none focus:ring-2 focus:ring-sage-600/20 focus:border-sage-600"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#57534E] block mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full pl-3.5 pr-10 py-2 text-sm bg-[#FAF8F4] border border-[#1C1917]/15 rounded-lg text-[#1C1917] font-medium focus:outline-none focus:ring-2 focus:ring-sage-600/20 focus:border-sage-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#1C1917]"
                >
                  {showPass ? <EyeOff className="w-4 h-4" strokeWidth={1.5} /> : <Eye className="w-4 h-4" strokeWidth={1.5} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-sage-600 hover:bg-[#144531] text-white font-medium text-sm transition-colors disabled:opacity-60"
            >
              <KeyRound className="w-4 h-4" strokeWidth={1.5} />
              <span>{submitting ? 'Signing in' : 'Sign in to workspace'}</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-[#1C1917]/10 flex items-center justify-between gap-2">
            <span className="text-[11px] text-[#78716C]">Testing locally</span>
            <button
              type="button"
              disabled={submitting}
              onClick={handleQuickDemo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F4EE] hover:bg-[#EFECE6] border border-[#1C1917]/10 text-[#1C1917] text-xs font-medium transition-colors"
            >
              <span>Quick admin sign-in</span>
            </button>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="max-w-5xl w-full mx-auto text-center text-[11px] text-[#78716C]">
        TravelLedger ERP · Double-Entry Travel Accounting
      </div>
    </div>
  );
};
