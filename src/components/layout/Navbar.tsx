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
    <header className="sticky top-0 z-40 bg-[#FAF8F4]/95 backdrop-blur-sm border-b border-[#1C1917]/10">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Left: Hamburger + Branding */}
          <div className="flex items-center gap-2.5">
            <button
              onClick={onToggleMobileMenu}
              className="lg:hidden p-2 rounded-lg bg-white border border-[#1C1917]/10 text-[#57534E]"
              title="Open Navigation"
            >
              <Menu className="w-4 h-4" strokeWidth={1.5} />
            </button>

            <button
              onClick={onOpenSecurityModal}
              className="text-left group flex items-center gap-2.5 p-1 -m-1 rounded-lg hover:bg-[#EFECE6]/70 transition-colors"
              title="Agency Settings & Security"
            >
              <div className="w-9 h-9 rounded-lg bg-[#1C1917] flex items-center justify-center text-[#FAF8F4] border border-[#1C1917]/15">
                <Building2 className="w-4 h-4" strokeWidth={1.5} />
              </div>
              <div className="hidden sm:block">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-sm tracking-tight text-[#1C1917] truncate max-w-[170px]">
                    {agencyProfile.agencyName}
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-[#EFECE6] text-[#57534E] border border-[#1C1917]/10">
                    ERP
                  </span>
                </div>
                <p className="text-[11px] text-[#78716C] font-normal truncate max-w-[200px]">
                  {agencyProfile.licenseNo}
                </p>
              </div>
            </button>
          </div>

          {/* Global Search */}
          <div className="flex-1 max-w-md hidden md:block relative">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#78716C]" strokeWidth={1.5} />
              <input
                type="text"
                value={searchVal}
                onChange={(e) => setSearchVal(e.target.value)}
                placeholder="Search bookings, PNRs, pilgrims, clients, vouchers"
                className="w-full pl-9 pr-4 py-1.5 text-xs bg-white border border-[#1C1917]/10 rounded-lg text-[#1C1917] placeholder-[#78716C] focus:outline-none focus:ring-2 focus:ring-sage-600/20 focus:border-sage-600"
              />
            </div>

            {searchResults.length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 bg-white border border-[#1C1917]/10 rounded-xl shadow-creamy-lg p-2 z-50 max-h-80 overflow-y-auto">
                {searchResults.map((r, i) => (
                  <button
                    key={`${r.category}-${r.id}-${i}`}
                    onClick={() => {
                      onNavigate(r.tab);
                      setSearchVal('');
                      setSearchResults([]);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-[#F7F4EE] text-left text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#1C1917]">{r.title}</div>
                      <div className="text-[11px] text-[#78716C]">{r.sub}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[#EFECE6] text-[#57534E] border border-[#1C1917]/10">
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
              <div className="hidden xl:flex items-center gap-1.5 bg-white border border-[#1C1917]/10 rounded-lg px-2.5 py-1.5">
                <GitBranch className="w-4 h-4 text-[#78716C]" strokeWidth={1.5} />
                <select
                  value={activeBranchId}
                  onChange={(e) => setActiveBranchId(e.target.value)}
                  className="text-xs font-medium text-[#1C1917] bg-transparent focus:outline-none"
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
            <div className="hidden sm:flex items-center bg-white border border-[#1C1917]/10 rounded-lg p-0.5">
              <div className="px-1.5 text-xs text-[#78716C] flex items-center">
                <Coins className="w-4 h-4" strokeWidth={1.5} />
              </div>
              {currencies.map(curr => (
                <button
                  key={curr}
                  onClick={() => setActiveCurrency(curr)}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors ${
                    activeCurrency === curr ? 'bg-[#1C1917] text-[#FAF8F4]' : 'text-[#57534E] hover:bg-[#EFECE6]'
                  }`}
                >
                  {curr}
                </button>
              ))}
            </div>

            {/* Online Portal Shortcut */}
            <button
              onClick={() => onOpenPortal('book')}
              className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-[#1C1917]/10 text-[#1C1917] hover:bg-[#F7F4EE] text-xs font-medium"
              title="Open Public Online Booking Portal"
            >
              <Globe className="w-4 h-4 text-[#57534E]" strokeWidth={1.5} />
              <span>Portal</span>
            </button>

            {/* Notifications Bell */}
            <div className="relative">
              <button
                onClick={() => {
                  setShowNotifs(!showNotifs);
                  setShowQuickMenu(false);
                }}
                className="relative p-2 rounded-lg bg-white border border-[#1C1917]/10 text-[#57534E] hover:text-[#1C1917] hover:bg-[#F7F4EE]"
                title="Notifications"
              >
                <Bell className="w-4 h-4" strokeWidth={1.5} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-700 text-white text-[9px] font-semibold flex items-center justify-center tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {showNotifs && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-[#1C1917]/10 rounded-xl shadow-creamy-lg p-3 z-50">
                  <div className="flex items-center justify-between pb-2 border-b border-[#1C1917]/10">
                    <span className="text-xs font-semibold text-[#1C1917] tabular-nums">Notifications ({unreadCount} unread)</span>
                    <button
                      onClick={() => markAllNotificationsRead()}
                      className="text-[11px] font-medium text-sage-600 hover:underline flex items-center gap-1"
                    >
                      <CheckCheck className="w-3.5 h-3.5" strokeWidth={1.5} /> Mark all read
                    </button>
                  </div>
                  <div className="mt-2 max-h-72 overflow-y-auto space-y-1.5">
                    {notifications.length === 0 ? (
                      <div className="py-6 text-center text-xs text-[#78716C]">No notifications yet</div>
                    ) : (
                      notifications.slice(0, 10).map(n => (
                        <button
                          key={n.id}
                          onClick={() => {
                            markNotificationRead(n.id);
                            onNavigate((n.linkTab as NavTab) || 'dashboard');
                            setShowNotifs(false);
                          }}
                          className={`w-full text-left p-2.5 rounded-lg border text-xs transition-colors ${
                            n.isRead ? 'bg-white border-[#1C1917]/10 text-[#57534E]' : 'bg-[#F7F4EE] border-[#1C1917]/15 text-[#1C1917]'
                          }`}
                        >
                          <div className="font-semibold">{n.title}</div>
                          <div className="text-[11px] text-[#57534E] mt-0.5">{n.message}</div>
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
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sage-600 hover:bg-[#144531] text-white text-xs font-medium"
                >
                  <Plus className="w-4 h-4" strokeWidth={1.5} />
                  <span className="hidden sm:inline">Quick Add</span>
                </button>

                {showQuickMenu && (
                  <div className="absolute right-0 mt-2 w-60 bg-white border border-[#1C1917]/10 rounded-xl shadow-creamy-lg p-1.5 z-50 space-y-0.5 text-xs">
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
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-[#F7F4EE] text-[#1C1917] font-medium text-left"
                        >
                          <Icon className="w-4 h-4 text-[#78716C]" strokeWidth={1.5} />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* User + Lock + Logout */}
            <div className="flex items-center gap-1.5 pl-2 border-l border-[#1C1917]/10">
              <div className="hidden xl:block text-right pr-1">
                <div className="text-[11px] font-semibold text-[#1C1917] leading-tight">{currentUser?.fullName}</div>
                <div className="text-[10px] font-medium text-[#78716C]">{currentUser?.role}</div>
              </div>
              <button
                onClick={lockApp}
                className="p-2 rounded-lg bg-white border border-[#1C1917]/10 text-[#57534E] hover:text-[#1C1917] hover:bg-[#F7F4EE]"
                title="Lock Screen with PIN"
              >
                <Lock className="w-4 h-4" strokeWidth={1.5} />
              </button>
              <button
                onClick={logout}
                className="p-2 rounded-lg bg-white border border-[#1C1917]/10 text-[#57534E] hover:text-rose-700 hover:bg-rose-50"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
