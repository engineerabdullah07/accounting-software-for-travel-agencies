import React, { useState, useEffect } from 'react';
import { useAccounting } from '../../context/AccountingContext';
import { apiRequest } from '../../api/client';
import { NavTab } from './Sidebar';
import {
  Building2,
  Plus,
  Search,
  Coins,
  ArrowDownLeft,
  ArrowUpRight,
  Receipt,
  Bell,
  GitBranch,
  Lock,
  LogOut,
  Menu,
  Briefcase,
  Plane,
  Target,
  Package,
  Users,
  Globe,
  CheckCheck,
} from 'lucide-react';

interface NavbarProps {
  onNavigate: (tab: NavTab) => void;
  onOpenQuickAction: (actionType: 'sale' | 'receipt' | 'payment' | 'voucher' | 'party' | 'booking' | 'ticket' | 'lead' | 'package') => void;
  onOpenSecurityModal: () => void;
  onToggleMobileMenu: () => void;
  onOpenPortal: (mode: 'book' | 'track') => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onNavigate,
  onOpenQuickAction,
  onOpenSecurityModal,
  onToggleMobileMenu,
  onOpenPortal,
}) => {
  const {
    currentUser,
    logout,
    branches,
    activeBranchId,
    setActiveBranchId,
    activeCurrency,
    setActiveCurrency,
    agencyProfile,
    notifications,
    markAllNotificationsRead,
    markNotificationRead,
    lockApp,
    hasPerm,
  } = useAccounting();

  const [showQuickMenu, setShowQuickMenu] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [searchVal, setSearchVal] = useState('');
  const [searchResults, setSearchResults] = useState<Array<{ id: string; title: string; sub: string; category: string; tab: NavTab }>>([]);

  const currencies = ['PKR', 'USD', 'SAR', 'AED'];
  const unreadCount = notifications.filter(n => !n.isRead).length;

  useEffect(() => {
    const q = searchVal.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiRequest<{ results: any[] }>(`/api/search?q=${encodeURIComponent(q)}`);
        setSearchResults(res.results || []);
      } catch {
        setSearchResults([]);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [searchVal]);

  return (
    <header className="sticky top-0 z-40 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-cream-200">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Left: Hamburger + Branding */}
          <div className="flex items-center gap-2.5">
            <button
              onClick={onToggleMobileMenu}
              className="lg:hidden p-2 rounded-xl bg-white border border-cream-200 text-cream-700"
              title="Open Navigation"
            >
              <Menu className="w-4 h-4" />
            </button>

            <button
              onClick={onOpenSecurityModal}
              className="text-left group flex items-center gap-2.5 p-1 -m-1 rounded-xl hover:bg-cream-100 transition-colors"
              title="Agency Settings & Security"
            >
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cream-950 to-cream-800 flex items-center justify-center text-gold-400 shadow-creamy border border-cream-700/30">
                <Building2 className="w-4 h-4 text-gold-400" />
              </div>
              <div className="hidden sm:block">
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-sm tracking-tight text-cream-950 truncate max-w-[170px]">
                    {agencyProfile.agencyName}
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-gold-100 text-gold-800 border border-gold-200 uppercase">
                    ERP
                  </span>
                </div>
                <p className="text-[10px] text-cream-500 font-medium truncate max-w-[200px]">
                  {agencyProfile.licenseNo}
                </p>
              </div>
            </button>
          </div>

          {/* Global Search */}
          <div className="flex-1 max-w-md hidden md:block relative">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-cream-400" />
              <input
                type="text"
                value={searchVal}
                onChange={(e) => setSearchVal(e.target.value)}
                placeholder="Search Bookings, PNRs, Pilgrims, Clients, Vouchers, Leads..."
                className="w-full pl-9 pr-4 py-1.5 text-xs bg-white border border-cream-200 rounded-xl text-cream-900 placeholder-cream-400 focus:outline-none focus:ring-2 focus:ring-gold-500/40 shadow-sm"
              />
            </div>

            {searchResults.length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 bg-white border border-cream-200 rounded-2xl shadow-creamy-lg p-2 z-50 max-h-80 overflow-y-auto">
                {searchResults.map((r, i) => (
                  <button
                    key={`${r.category}-${r.id}-${i}`}
                    onClick={() => {
                      onNavigate(r.tab);
                      setSearchVal('');
                      setSearchResults([]);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-cream-50 text-left text-xs"
                  >
                    <div>
                      <div className="font-bold text-cream-950">{r.title}</div>
                      <div className="text-[11px] text-cream-500">{r.sub}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gold-50 text-gold-800 border border-gold-200">
                      {r.category}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Tools */}
          <div className="flex items-center gap-2">
            {/* Branch Switcher */}
            {!currentUser?.branchId && (
              <div className="hidden xl:flex items-center gap-1.5 bg-white border border-cream-200 rounded-xl px-2.5 py-1 shadow-sm">
                <GitBranch className="w-3.5 h-3.5 text-gold-600" />
                <select
                  value={activeBranchId}
                  onChange={(e) => setActiveBranchId(e.target.value)}
                  className="text-xs font-bold text-cream-900 bg-transparent focus:outline-none"
                >
                  <option value="ALL">All Branches</option>
                  {branches.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.code})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Currency Switcher */}
            <div className="hidden sm:flex items-center bg-white border border-cream-200 rounded-xl p-0.5 shadow-sm">
              <div className="px-1.5 text-xs text-cream-500 flex items-center">
                <Coins className="w-3.5 h-3.5 text-gold-600" />
              </div>
              {currencies.map(curr => (
                <button
                  key={curr}
                  onClick={() => setActiveCurrency(curr)}
                  className={`px-2 py-1 text-[11px] font-bold rounded-lg transition-all ${
                    activeCurrency === curr ? 'bg-cream-900 text-gold-300' : 'text-cream-600 hover:bg-cream-100'
                  }`}
                >
                  {curr}
                </button>
              ))}
            </div>

            {/* Online Portal Shortcut */}
            <button
              onClick={() => onOpenPortal('book')}
              className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-cream-200 text-cream-800 hover:border-gold-400 text-xs font-bold shadow-sm"
              title="Open Public Online Booking Portal"
            >
              <Globe className="w-3.5 h-3.5 text-gold-600" />
              <span>Portal</span>
            </button>

            {/* Notifications Bell */}
            <div className="relative">
              <button
                onClick={() => {
                  setShowNotifs(!showNotifs);
                  setShowQuickMenu(false);
                }}
                className="relative p-2 rounded-xl bg-white border border-cream-200 text-cream-700 hover:border-gold-400 shadow-sm"
                title="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white text-[9px] font-extrabold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {showNotifs && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-cream-200 rounded-2xl shadow-creamy-lg p-3 z-50">
                  <div className="flex items-center justify-between pb-2 border-b border-cream-100">
                    <span className="text-xs font-extrabold text-cream-950">Notifications ({unreadCount} unread)</span>
                    <button
                      onClick={() => markAllNotificationsRead()}
                      className="text-[11px] font-bold text-gold-700 hover:text-gold-900 flex items-center gap-1"
                    >
                      <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                    </button>
                  </div>
                  <div className="mt-2 max-h-72 overflow-y-auto space-y-1.5">
                    {notifications.length === 0 ? (
                      <div className="py-6 text-center text-xs text-cream-400">No notifications yet.</div>
                    ) : (
                      notifications.slice(0, 10).map(n => (
                        <button
                          key={n.id}
                          onClick={() => {
                            markNotificationRead(n.id);
                            onNavigate((n.linkTab as NavTab) || 'dashboard');
                            setShowNotifs(false);
                          }}
                          className={`w-full text-left p-2.5 rounded-xl border text-xs transition-colors ${
                            n.isRead ? 'bg-white border-cream-100 text-cream-600' : 'bg-gold-50/70 border-gold-200 text-cream-950'
                          }`}
                        >
                          <div className="font-bold">{n.title}</div>
                          <div className="text-[11px] opacity-80 mt-0.5">{n.message}</div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Quick Add (+) */}
            {hasPerm('addEdit') && (
              <div className="relative">
                <button
                  onClick={() => {
                    setShowQuickMenu(!showQuickMenu);
                    setShowNotifs(false);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cream-900 hover:bg-cream-950 text-gold-300 text-xs font-bold shadow-creamy"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Quick Add</span>
                </button>

                {showQuickMenu && (
                  <div className="absolute right-0 mt-2 w-60 bg-white border border-cream-200 rounded-2xl shadow-creamy-lg p-2 z-50 space-y-0.5 text-xs">
                    {[
                      { key: 'booking' as const, label: 'New Umrah / Tour Booking', icon: Briefcase },
                      { key: 'ticket' as const, label: 'New Air Ticket / PNR', icon: Plane },
                      { key: 'sale' as const, label: 'New Sales Invoice', icon: Receipt },
                      { key: 'lead' as const, label: 'New CRM Lead', icon: Target },
                      { key: 'receipt' as const, label: 'Receive Payment (RV)', icon: ArrowDownLeft },
                      { key: 'payment' as const, label: 'Pay Supplier / Exp (PV)', icon: ArrowUpRight },
                      { key: 'party' as const, label: 'New Client / Supplier', icon: Users },
                      { key: 'package' as const, label: 'New Tour / Umrah Package', icon: Package },
                    ].map(item => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.key}
                          onClick={() => {
                            setShowQuickMenu(false);
                            onOpenQuickAction(item.key);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-cream-50 text-cream-800 font-semibold text-left"
                        >
                          <Icon className="w-3.5 h-3.5 text-gold-600" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* User + Lock + Logout */}
            <div className="flex items-center gap-1.5 pl-1 border-l border-cream-200">
              <div className="hidden xl:block text-right pr-1">
                <div className="text-[11px] font-bold text-cream-950 leading-tight">{currentUser?.fullName}</div>
                <div className="text-[9px] font-bold text-gold-700 uppercase">{currentUser?.role}</div>
              </div>
              <button
                onClick={lockApp}
                className="p-2 rounded-xl bg-white border border-cream-200 text-cream-600 hover:text-cream-950"
                title="Lock Screen with PIN"
              >
                <Lock className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={logout}
                className="p-2 rounded-xl bg-white border border-cream-200 text-rose-600 hover:bg-rose-50"
                title="Sign Out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
