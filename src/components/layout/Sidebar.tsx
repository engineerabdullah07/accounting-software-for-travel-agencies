import React from 'react';
import {
  LayoutDashboard,
  Receipt,
  FileText,
  CreditCard,
  Users,
  Building,
  Wallet,
  Scale,
  BookOpen,
  Database,
  Plane,
  Briefcase,
  UserCheck,
  Package,
  Target,
  PhoneCall,
  BellRing,
  UserCog,
  CalendarCheck,
  GitBranch,
  Shield,
  History,
  Settings,
  HelpCircle,
} from 'lucide-react';
import { useAccounting } from '../../context/AccountingContext';

export type NavTab =
  | 'dashboard'
  | 'bookings'
  | 'pilgrims'
  | 'tickets'
  | 'packages'
  | 'sales'
  | 'bills'
  | 'vouchers'
  | 'clientLedgers'
  | 'supplierLedgers'
  | 'cashBank'
  | 'leads'
  | 'followups'
  | 'reminders'
  | 'reports'
  | 'coa'
  | 'employees'
  | 'attendance'
  | 'branches'
  | 'users'
  | 'activity'
  | 'settings'
  | 'guide'
  | 'data';

interface SidebarProps {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

interface NavItem {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | number;
  perm?: 'accountsReports' | 'settings' | 'see';
  moduleKey?: 'bookings' | 'pilgrims' | 'tickets' | 'packages' | 'leads' | 'followups' | 'reminders' | 'hr';
}

interface NavSection {
  title: string;
  items: NavItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab, mobileOpen, onCloseMobile }) => {
  const { vouchers, leads, airTickets, agencyProfile, hasPerm } = useAccounting();

  const pendingVouchersCount = vouchers.filter(v => v.approvalStatus === 'PENDING').length;
  const onHoldTicketsCount = airTickets.filter(t => t.status === 'ON_HOLD').length;
  const openLeadsCount = leads.filter(l => l.stage !== 'WON' && l.stage !== 'LOST').length;
  const mods = agencyProfile.customize?.modules;

  const navSections: NavSection[] = [
    {
      title: 'OVERVIEW',
      items: [
        { id: 'dashboard', label: 'Executive Dashboard', icon: LayoutDashboard },
      ],
    },
    {
      title: 'TRAVEL DESK',
      items: [
        { id: 'bookings', label: 'Bookings & Umrah', icon: Briefcase, moduleKey: 'bookings' },
        { id: 'pilgrims', label: 'Pilgrims & Visas', icon: UserCheck, moduleKey: 'pilgrims' },
        { id: 'tickets', label: 'Air Ticketing', icon: Plane, badge: onHoldTicketsCount || undefined, moduleKey: 'tickets' },
        { id: 'packages', label: 'Tour Packages', icon: Package, moduleKey: 'packages' },
        { id: 'sales', label: 'Sales Invoices', icon: Receipt },
      ],
    },
    {
      title: 'CRM & REMINDERS',
      items: [
        { id: 'leads', label: 'Leads Pipeline', icon: Target, badge: openLeadsCount || undefined, moduleKey: 'leads' },
        { id: 'followups', label: 'Follow-ups', icon: PhoneCall, moduleKey: 'followups' },
        { id: 'reminders', label: 'Payment Reminders', icon: BellRing, moduleKey: 'reminders' },
      ],
    },
    {
      title: 'ACCOUNTS & KHATAS',
      items: [
        { id: 'vouchers', label: 'Vouchers Center', icon: CreditCard, badge: pendingVouchersCount > 0 ? `${pendingVouchersCount} Pending` : undefined },
        { id: 'bills', label: 'Supplier Bills', icon: FileText },
        { id: 'clientLedgers', label: 'Client Khatas', icon: Users },
        { id: 'supplierLedgers', label: 'Supplier Ledgers', icon: Building },
        { id: 'cashBank', label: 'Cash & Bank Books', icon: Wallet },
      ],
    },
    {
      title: 'REPORTS & TEAM',
      items: [
        { id: 'reports', label: 'Reports & Statements', icon: Scale, perm: 'accountsReports' },
        { id: 'coa', label: 'Chart of Accounts', icon: BookOpen, perm: 'accountsReports' },
        { id: 'employees', label: 'Employees & Payroll', icon: UserCog, moduleKey: 'hr' },
        { id: 'attendance', label: 'Staff Attendance', icon: CalendarCheck, moduleKey: 'hr' },
      ],
    },
    {
      title: 'ADMIN & TOOLS',
      items: [
        { id: 'branches', label: 'Branches', icon: GitBranch, perm: 'settings' },
        { id: 'users', label: 'Users & Roles', icon: Shield, perm: 'settings' },
        { id: 'activity', label: 'Activity Log', icon: History, perm: 'settings' },
        { id: 'settings', label: 'Agency Settings', icon: Settings, perm: 'settings' },
        { id: 'data', label: 'Excel Import & Backup', icon: Database },
        { id: 'guide', label: 'Operations Guide', icon: HelpCircle },
      ],
    },
  ];

  const handleSelect = (id: NavTab) => {
    setActiveTab(id);
    if (onCloseMobile) onCloseMobile();
  };

  return (
    <aside
      className={`${
        mobileOpen ? 'fixed inset-y-0 left-0 z-50 flex' : 'hidden lg:flex'
      } w-64 bg-white border-r border-cream-200 flex-col shrink-0 min-h-[calc(100vh-4rem)]`}
    >
      <div className="p-4 flex-1 space-y-5 overflow-y-auto">
        {navSections.map((section, idx) => {
          const visibleItems = section.items.filter(item => {
            if (item.perm && !hasPerm(item.perm)) return false;
            if (item.moduleKey && mods && mods[item.moduleKey] === false) return false;
            return true;
          });
          if (visibleItems.length === 0) return null;

          return (
            <div key={idx} className="space-y-1">
              <h3 className="px-3 text-[10px] font-bold text-cream-400 tracking-wider uppercase">
                {section.title}
              </h3>
              <div className="space-y-0.5">
                {visibleItems.map(item => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleSelect(item.id)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isActive
                          ? 'bg-cream-900 text-gold-300 shadow-creamy'
                          : 'text-cream-700 hover:bg-cream-100 hover:text-cream-950'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-gold-400' : 'text-cream-500'}`} />
                        <span className="truncate">{item.label}</span>
                      </div>
                      {item.badge !== undefined && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                            isActive
                              ? 'bg-gold-500/20 text-gold-300 border border-gold-400/30'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="p-4 border-t border-cream-200 bg-cream-50/60">
        <div className="text-xs font-bold text-cream-950 truncate">{agencyProfile.agencyName}</div>
        <p className="text-[11px] text-cream-500 mt-0.5">TravelLedger ERP • Balanced Books</p>
      </div>
    </aside>
  );
};
