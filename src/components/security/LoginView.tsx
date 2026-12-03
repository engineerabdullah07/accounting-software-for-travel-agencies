import React, { useState } from 'react';
import { useAccounting } from '../../context/AccountingContext';
import { Building2, KeyRound, Eye, EyeOff, ArrowRight, Globe, SearchCheck, ShieldCheck, Sparkles } from 'lucide-react';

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
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col justify-between p-4 sm:p-8">
      {/* Top Bar */}
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-cream-900 text-gold-400 flex items-center justify-center shadow-creamy">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="font-extrabold text-base text-cream-950 tracking-tight">
              TravelLedger <span className="text-gold-600">ERP</span>
            </div>
            <div className="text-[11px] text-cream-500 font-medium">
              {agencyProfile.agencyName} • Travel & Accounting Workspace
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenPortal('book')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-cream-200 text-cream-800 hover:border-gold-400 text-xs font-bold shadow-sm transition-all"
          >
            <Globe className="w-3.5 h-3.5 text-gold-600" />
            <span>Packages Portal</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenPortal('track')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-cream-200 text-cream-800 hover:border-gold-400 text-xs font-bold shadow-sm transition-all"
          >
            <SearchCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Track Booking</span>
          </button>
        </div>
      </div>

      {/* Main Split Card */}
      <div className="max-w-5xl w-full mx-auto my-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Brand Panel */}
        <div className="lg:col-span-7 bg-gradient-to-br from-cream-900 via-cream-800 to-cream-950 rounded-3xl p-8 text-white shadow-creamy-lg flex flex-col justify-between border border-cream-700/40">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-gold-500/20 text-gold-300 border border-gold-400/30 uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5" />
              TravelLedger ERP • Multi-Branch Edition
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight text-cream-50">
              Complete travel agency operations & <span className="text-gold-400">double-entry books</span> in one place.
            </h1>
            <p className="text-sm text-cream-300 leading-relaxed max-w-lg">
              Manage Umrah & tour bookings, pilgrim visas, GDS air ticketing, client khatas, maker-checker vouchers, CRM pipelines, and financial statements across every branch.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-8 pt-6 border-t border-white/10 text-xs">
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <div className="text-gold-300 font-extrabold text-sm">Multi-Branch</div>
              <div className="text-cream-400 text-[11px] mt-0.5">Branch-isolated ledgers</div>
            </div>
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <div className="text-emerald-300 font-extrabold text-sm">Balanced Books</div>
              <div className="text-cream-400 text-[11px] mt-0.5">Trial Balance & P&L</div>
            </div>
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <div className="text-sky-300 font-extrabold text-sm">Client Portal</div>
              <div className="text-cream-400 text-[11px] mt-0.5">Online booking & tracking</div>
            </div>
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="lg:col-span-5 creamy-card p-7 sm:p-8 flex flex-col justify-center">
          <div className="mb-6">
            <h2 className="text-xl font-extrabold text-cream-950">Sign In</h2>
            <p className="text-xs text-cream-500 mt-1">
              Access your agency desk with your staff username and password.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-xs font-bold text-cream-700 block mb-1.5">Username</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
                className="w-full px-3.5 py-2.5 text-sm bg-cream-50 border border-cream-200 rounded-xl text-cream-950 font-semibold focus:outline-none focus:ring-2 focus:ring-gold-500/40 focus:border-gold-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-cream-700 block mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-cream-50 border border-cream-200 rounded-xl text-cream-950 font-semibold focus:outline-none focus:ring-2 focus:ring-gold-500/40 focus:border-gold-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-cream-400 hover:text-cream-700"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-cream-900 hover:bg-cream-950 text-gold-300 font-bold text-sm shadow-creamy active:scale-[0.99] transition-all disabled:opacity-60"
            >
              <KeyRound className="w-4 h-4" />
              <span>{submitting ? 'Signing In...' : 'Sign In to Workspace'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-cream-200 flex items-center justify-between gap-2">
            <span className="text-[11px] text-cream-500">Testing locally?</span>
            <button
              type="button"
              disabled={submitting}
              onClick={handleQuickDemo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gold-50 hover:bg-gold-100 border border-gold-300 text-gold-900 text-xs font-bold transition-all"
            >
              <Sparkles className="w-3.5 h-3.5 text-gold-600" />
              <span>Quick Admin Sign-In</span>
            </button>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="max-w-6xl w-full mx-auto text-center text-[11px] text-cream-500">
        TravelLedger ERP • Cream & Gold Edition
      </div>
    </div>
  );
};
