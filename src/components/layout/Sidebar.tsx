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
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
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
      title: 'Overview',
      items: [
        { id: 'dashboard', label: 'Executive Dashboard', icon: LayoutDashboard },
      ],
    },
    {
      title: 'Travel Desk',
      items: [
        { id: 'bookings', label: 'Bookings & Umrah', icon: Briefcase, moduleKey: 'bookings' },
        { id: 'pilgrims', label: 'Pilgrims & Visas', icon: UserCheck, moduleKey: 'pilgrims' },
        { id: 'tickets', label: 'Air Ticketing', icon: Plane, badge: onHoldTicketsCount || undefined, moduleKey: 'tickets' },
        { id: 'packages', label: 'Tour Packages', icon: Package, moduleKey: 'packages' },
        { id: 'sales', label: 'Sales Invoices', icon: Receipt },
      ],
    },
    {
      title: 'CRM & Reminders',
      items: [
        { id: 'leads', label: 'Leads Pipeline', icon: Target, badge: openLeadsCount || undefined, moduleKey: 'leads' },
        { id: 'followups', label: 'Follow-ups', icon: PhoneCall, moduleKey: 'followups' },
        { id: 'reminders', label: 'Payment Reminders', icon: BellRing, moduleKey: 'reminders' },
      ],
    },
    {
      title: 'Accounts & Khatas',
      items: [
        { id: 'vouchers', label: 'Vouchers Center', icon: CreditCard, badge: pendingVouchersCount > 0 ? `${pendingVouchersCount} Pending` : undefined },
        { id: 'bills', label: 'Supplier Bills', icon: FileText },
        { id: 'clientLedgers', label: 'Client Khatas', icon: Users },
        { id: 'supplierLedgers', label: 'Supplier Ledgers', icon: Building },
        { id: 'cashBank', label: 'Cash & Bank Books', icon: Wallet },
      ],
    },
    {
      title: 'Reports & Team',
      items: [
        { id: 'reports', label: 'Reports & Statements', icon: Scale, perm: 'accountsReports' },
        { id: 'coa', label: 'Chart of Accounts', icon: BookOpen, perm: 'accountsReports' },
        { id: 'employees', label: 'Employees & Payroll', icon: UserCog, moduleKey: 'hr' },
        { id: 'attendance', label: 'Staff Attendance', icon: CalendarCheck, moduleKey: 'hr' },
      ],
    },
    {
      title: 'Admin & Tools',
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
      } w-64 bg-[#F7F4EE] border-r border-[#1C1917]/10 flex-col shrink-0 min-h-[calc(100vh-4rem)]`}
    >
      <div className="p-3.5 flex-1 space-y-5 overflow-y-auto">
        {navSections.map((section, idx) => {
          const visibleItems = section.items.filter(item => {
            if (item.perm && !hasPerm(item.perm)) return false;
            if (item.moduleKey && mods && mods[item.moduleKey] === false) return false;
            return true;
          });
          if (visibleItems.length === 0) return null;

          return (
            <div key={idx} className="space-y-1">
              <h3 className="px-3 text-[11px] font-medium text-[#78716C] tracking-[0.01em]">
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
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-colors ${
                        isActive
                          ? 'bg-white text-[#1C1917] font-semibold border border-[#1C1917]/10 shadow-creamy'
                          : 'text-[#57534E] font-medium hover:bg-[#EFECE6]/70 hover:text-[#1C1917] border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${isActive ? 'text-sage-600' : 'text-[#78716C]'}`}
                          strokeWidth={1.5}
                        />
                        <span className="truncate">{item.label}</span>
                      </div>
                      {item.badge !== undefined && (
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-[10px] font-medium shrink-0 tabular-nums ${
                            isActive
                              ? 'bg-sage-50 text-sage-600 border border-sage-600/20'
                              : 'bg-[#EFECE6] text-[#57534E] border border-[#1C1917]/10'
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

      <div className="p-4 border-t border-[#1C1917]/10 bg-[#FAF8F4]">
        <div className="text-xs font-semibold text-[#1C1917] truncate">{agencyProfile.agencyName}</div>
        <p className="text-[11px] text-[#78716C] mt-0.5">TravelLedger ERP · Balanced Books</p>
      </div>
    </aside>
  );
};
