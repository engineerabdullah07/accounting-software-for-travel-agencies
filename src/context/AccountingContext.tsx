import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  Account,
  Party,
  SaleInvoice,
  SupplierBill,
  Voucher,
  LedgerTransaction,
  AgencyProfile,
  AuthUser,
  Branch,
  PackageItem,
  Booking,
  Pilgrim,
  AirTicket,
  Lead,
  Employee,
  AttendanceRecord,
  AppNotification,
  ActivityLog,
  UserPermissions,
} from '../types';
import { apiRequest, getAuthToken, setAuthToken } from '../api/client';
import { getDeviceFingerprint } from '../utils/fingerprint';

interface Toast {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  title: string;
  message: string;
}

interface AccountingContextType {
  // Auth & Branch
  currentUser: AuthUser | null;
  isAuthLoading: boolean;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
  hasPerm: (perm: keyof UserPermissions) => boolean;
  branches: Branch[];
  activeBranchId: string;
  setActiveBranchId: (id: string) => void;
  users: AuthUser[];

  // Core Data
  accounts: Account[];
  parties: Party[];
  packages: PackageItem[];
  bookings: Booking[];
  pilgrims: Pilgrim[];
  airTickets: AirTicket[];
  salesInvoices: SaleInvoice[];
  supplierBills: SupplierBill[];
  vouchers: Voucher[];
  leads: Lead[];
  employees: Employee[];
  attendance: AttendanceRecord[];
  notifications: AppNotification[];
  activityLogs: ActivityLog[];

  // Agency & Lock
  agencyProfile: AgencyProfile;
  deviceFingerprint: string;
  isLocked: boolean;
  unlockApp: (pin: string) => Promise<boolean>;
  lockApp: () => void;
  updateAgencyProfile: (profile: Partial<AgencyProfile>) => Promise<void>;
  clearDataForNewAgency: (agencyName: string, pin: string) => Promise<void>;

  // Currency & Formatting
  activeCurrency: string;
  currencySymbol: string;
  setActiveCurrency: (curr: string) => void;
  formatMoney: (amount: number) => string;

  // UI Feedback
  isOperating: boolean;
  operationStatusText: string;
  operationProgress: number;
  toasts: Toast[];
  showToast: (title: string, message: string, type?: Toast['type']) => void;
  dismissToast: (id: string) => void;
  refreshAll: () => Promise<void>;

  // Accounting Mutations
  addSaleInvoice: (invoice: Omit<SaleInvoice, 'id' | 'invoiceNumber' | 'totalCost' | 'totalSale' | 'totalProfit' | 'balanceDue' | 'status'>) => Promise<SaleInvoice>;
  importTicketCsvRows: (rows: Array<{ date: string; pnr: string; ticketNo: string; paxName: string; sector: string; costPrice: number; salePrice: number; customerId: string; supplierId: string }>) => Promise<{ importedCount: number; invoices: SaleInvoice[] }>;
  addSupplierBill: (bill: Omit<SupplierBill, 'id' | 'billNumber' | 'balanceDue' | 'status'>) => Promise<SupplierBill>;
  addVoucher: (voucher: Omit<Voucher, 'id' | 'voucherNumber'> & { requireApproval?: boolean }) => Promise<Voucher>;
  approveVoucher: (id: string) => Promise<void>;
  approveVouchersBulk: (ids: string[]) => Promise<void>;
  addParty: (party: Omit<Party, 'id' | 'currentBalance' | 'segment'> & { segment?: Party['segment'] }) => Promise<void>;
  addAccount: (account: Omit<Account, 'id' | 'balance'>) => Promise<void>;

  // Travel & CRM & HR & Admin Mutations
  createBooking: (payload: any) => Promise<Booking>;
  updateBooking: (id: string, payload: Partial<Booking>) => Promise<void>;
  addPilgrim: (payload: Partial<Pilgrim> & { bookingId: string; fullName: string }) => Promise<void>;
  updatePilgrim: (id: string, payload: Partial<Pilgrim>) => Promise<void>;
  createTicket: (payload: any) => Promise<AirTicket>;
  updateTicket: (id: string, payload: Partial<AirTicket>) => Promise<void>;
  createPackage: (payload: Omit<PackageItem, 'id'>) => Promise<void>;
  updatePackage: (id: string, payload: Partial<PackageItem>) => Promise<void>;
  createLead: (payload: any) => Promise<void>;
  updateLead: (id: string, payload: any) => Promise<void>;
  createEmployee: (payload: any) => Promise<void>;
  payEmployeeSalary: (employeeId: string, amount?: number, payFromAccountId?: string) => Promise<void>;
  markAttendance: (payload: { employeeId: string; date: string; status: string; checkIn?: string; checkOut?: string; notes?: string }) => Promise<void>;
  createBranch: (payload: { code: string; name: string; city: string; phone: string; address: string }) => Promise<void>;
  createUser: (payload: { username: string; fullName: string; role: string; branchId: string | null; password: string }) => Promise<void>;
  updateUserRights: (id: string, payload: { role?: string; branchId?: string | null; permissions?: UserPermissions; isActive?: boolean }) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;

  // Ledger & Report Helpers
  getPartyLedger: (partyId: string, fromDate?: string, toDate?: string, includeUnapproved?: boolean) => LedgerTransaction[];
  getAccountLedger: (accountId: string, fromDate?: string, toDate?: string, includeUnapproved?: boolean) => LedgerTransaction[];
  getDayBook: (date: string) => Array<{ time: string; voucherNo: string; type: string; narration: string; debit: number; credit: number }>;

  // Maintenance
  resetToSampleData: () => void;
  exportDatabaseJSON: () => void;
  importDatabaseJSON: (jsonStr: string) => boolean;
}

const AccountingContext = createContext<AccountingContextType | undefined>(undefined);

export const AccountingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const deviceFingerprint = getDeviceFingerprint();

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [activeBranchId, setActiveBranchId] = useState<string>('ALL');
  const [users, setUsers] = useState<AuthUser[]>([]);

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [parties, setParties] = useState<Party[]>([]);
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [pilgrims, setPilgrims] = useState<Pilgrim[]>([]);
  const [airTickets, setAirTickets] = useState<AirTicket[]>([]);
  const [salesInvoices, setSalesInvoices] = useState<SaleInvoice[]>([]);
  const [supplierBills, setSupplierBills] = useState<SupplierBill[]>([]);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);

  const [agencyProfile, setAgencyProfile] = useState<AgencyProfile>({
    agencyName: 'My Travel Agency',
    tagline: 'Complete Travel & Tourism Accounting',
    licenseNo: 'IATA-LIC-001',
    phone: '+92 300 0000000',
    email: 'accounts@travelagency.com',
    address: 'Office #1, Commercial Area',
    pinCode: '',
    isLockEnabled: false,
    deviceFingerprint,
    createdAt: new Date().toISOString(),
  });

  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [activeCurrency, setActiveCurrency] = useState<string>('PKR');
  const currencySymbol = activeCurrency === 'USD' ? '$' : activeCurrency === 'SAR' ? 'SAR' : activeCurrency === 'AED' ? 'AED' : 'Rs';

  const [isOperating, setIsOperating] = useState(false);
  const [operationStatusText, setOperationStatusText] = useState('');
  const [operationProgress, setOperationProgress] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const showToast = useCallback((title: string, message: string, type: Toast['type'] = 'success') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts(prev => [...prev, { id, title, message, type }]);
    setTimeout(() => dismissToast(id), 4000);
  }, [dismissToast]);

  const withProgress = async <T,>(label: string, fn: () => Promise<T>): Promise<T> => {
    setIsOperating(true);
    setOperationStatusText(label);
    setOperationProgress(35);
    try {
      const res = await fn();
      setOperationProgress(100);
      return res;
    } finally {
      setTimeout(() => {
        setIsOperating(false);
        setOperationProgress(0);
        setOperationStatusText('');
      }, 220);
    }
  };

  const refreshAll = useCallback(async (branchOverride?: string) => {
    const token = getAuthToken();
    if (!token) return;
    const branchParam = branchOverride ?? activeBranchId;
    const data = await apiRequest(`/api/bootstrap?branchId=${encodeURIComponent(branchParam)}`);
    setBranches(data.branches || []);
    setAccounts(data.accounts || []);
    setParties(data.parties || []);
    setPackages(data.packages || []);
    setBookings(data.bookings || []);
    setPilgrims(data.pilgrims || []);
    setAirTickets(data.airTickets || []);
    setSalesInvoices(data.salesInvoices || []);
    setSupplierBills(data.supplierBills || []);
    setVouchers(data.vouchers || []);
    setLeads(data.leads || []);
    setEmployees(data.employees || []);
    setAttendance(data.attendance || []);
    setNotifications(data.notifications || []);
    setActivityLogs(data.activityLogs || []);
    setUsers(data.users || []);
    if (data.agencyProfile) {
      setAgencyProfile({ ...data.agencyProfile, deviceFingerprint, createdAt: new Date().toISOString() });
    }
  }, [activeBranchId, deviceFingerprint]);

  // Initial auth restore
  useEffect(() => {
    let mounted = true;
    (async () => {
      const token = getAuthToken();
      if (!token) {
        if (mounted) setIsAuthLoading(false);
        return;
      }
      try {
        const me = await apiRequest<{ user: AuthUser }>('/api/auth/me');
        if (!mounted) return;
        setCurrentUser(me.user);
        const initialBranch = me.user.branchId || 'ALL';
        setActiveBranchId(initialBranch);
        await refreshAll(initialBranch);
      } catch {
        setAuthToken(null);
      } finally {
        if (mounted) setIsAuthLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Re-fetch when branch switcher changes
  useEffect(() => {
    if (currentUser) {
      refreshAll(activeBranchId).catch(() => {});
    }
  }, [activeBranchId, currentUser?.id]);

  // Poll notifications every 30s while signed in
  useEffect(() => {
    if (!currentUser) return;
    const timer = setInterval(() => {
      refreshAll().catch(() => {});
    }, 30000);
    return () => clearInterval(timer);
  }, [currentUser, refreshAll]);

  const login = async (username: string, password: string): Promise<boolean> => {
    try {
      const data = await withProgress('Authenticating TravelLedger Workspace...', () =>
        apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ username, password }),
        })
      );
      setAuthToken(data.token);
      const initialBranch = data.user.branchId || 'ALL';
      setActiveBranchId(initialBranch);
      await refreshAll(initialBranch);
      setCurrentUser(data.user);
      showToast('Signed In', `Signed in as ${data.user.fullName} (${data.user.role}).`, 'success');
      return true;
    } catch (err: any) {
      showToast('Sign In Failed', err?.message || 'Invalid credentials', 'error');
      return false;
    }
  };

  const logout = () => {
    setAuthToken(null);
    setCurrentUser(null);
    setIsLocked(false);
    showToast('Signed Out', 'You have safely signed out of TravelLedger ERP.', 'info');
  };

  const hasPerm = (perm: keyof UserPermissions): boolean => {
    if (!currentUser) return false;
    if (currentUser.role === 'ADMIN') return true;
    return Boolean(currentUser.permissions?.[perm]);
  };

  const unlockApp = async (pin: string): Promise<boolean> => {
    try {
      await apiRequest('/api/auth/verify-pin', {
        method: 'POST',
        body: JSON.stringify({ pin: pin.trim() }),
      });
      setIsLocked(false);
      showToast('Workspace Unlocked', `Unlocked ${agencyProfile.agencyName}.`, 'success');
      return true;
    } catch {
      showToast('Incorrect PIN', 'Please enter the 4-digit security PIN.', 'error');
      return false;
    }
  };

  const lockApp = () => {
    setIsLocked(true);
    showToast('Screen Locked', 'Workspace locked. Enter PIN to resume.', 'info');
  };

  const updateAgencyProfile = async (profileUpdate: Partial<AgencyProfile>) => {
    await withProgress('Saving Agency Settings...', () =>
      apiRequest('/api/settings', { method: 'PATCH', body: JSON.stringify(profileUpdate) })
    );
    await refreshAll();
    showToast('Settings Saved', 'Agency configuration saved successfully.', 'success');
  };

  const clearDataForNewAgency = async (newAgencyName: string, newPin: string) => {
    await withProgress('Initializing Clean Agency Database...', () =>
      apiRequest('/api/data/reset-agency', {
        method: 'POST',
        body: JSON.stringify({ agencyName: newAgencyName, pinCode: newPin }),
      })
    );
    await refreshAll();
    showToast('Workspace Reset', `Fresh ledger created for ${newAgencyName}.`, 'success');
  };

  const formatMoney = (amount: number): string => {
    return `${currencySymbol} ${Number(amount || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
  };

  // ==================== MUTATIONS ====================
  const addSaleInvoice: AccountingContextType['addSaleInvoice'] = async (data) => {
    const res = await withProgress('Posting Sales Invoice & Updating Ledgers...', () =>
      apiRequest('/api/sales-invoices', {
        method: 'POST',
        body: JSON.stringify({ ...data, branchId: activeBranchId === 'ALL' ? 'br-ho' : activeBranchId }),
      })
    );
    await refreshAll();
    showToast('Invoice Posted', `${res.invoice.invoiceNumber} saved to database.`);
    return res.invoice;
  };

  const importTicketCsvRows: AccountingContextType['importTicketCsvRows'] = async (rows) => {
    const res = await withProgress(`Importing ${rows.length} Ticket Invoice(s) Atomically...`, () =>
      apiRequest<{ importedCount: number; invoices: SaleInvoice[] }>('/api/tickets/import', {
        method: 'POST',
        body: JSON.stringify({ rows, branchId: activeBranchId === 'ALL' ? 'br-ho' : activeBranchId }),
      })
    );
    await refreshAll();
    showToast('Import Complete', `${res.importedCount} ticket invoice(s) posted atomically.`);
    return res;
  };

  const addSupplierBill: AccountingContextType['addSupplierBill'] = async (data) => {
    const res = await withProgress('Logging Supplier Bill...', () =>
      apiRequest('/api/supplier-bills', {
        method: 'POST',
        body: JSON.stringify({ ...data, branchId: activeBranchId === 'ALL' ? 'br-ho' : activeBranchId }),
      })
    );
    await refreshAll();
    showToast('Bill Logged', `${res.bill.billNumber} recorded for ${data.supplierName}.`);
    return res.bill;
  };

  const addVoucher: AccountingContextType['addVoucher'] = async (data) => {
    const res = await withProgress(`Saving ${data.type} Voucher...`, () =>
      apiRequest('/api/vouchers', {
        method: 'POST',
        body: JSON.stringify({ ...data, branchId: activeBranchId === 'ALL' ? 'br-ho' : activeBranchId }),
      })
    );
    await refreshAll();
    showToast(
      res.voucher.approvalStatus === 'PENDING' ? 'Queued for Approval' : 'Voucher Posted',
      `${res.voucher.voucherNumber} (${formatMoney(res.voucher.amount)}) ${res.voucher.approvalStatus.toLowerCase()}.`
    );
    return res.voucher;
  };

  const approveVoucher = async (id: string) => {
    await withProgress('Approving & Posting Voucher...', () =>
      apiRequest(`/api/vouchers/${id}/approve`, { method: 'POST' })
    );
    await refreshAll();
    showToast('Voucher Approved', 'Ledger and party balances updated.');
  };

  const approveVouchersBulk = async (ids: string[]) => {
    const res = await withProgress(`Approving ${ids.length} Vouchers...`, () =>
      apiRequest('/api/vouchers/approve-bulk', { method: 'POST', body: JSON.stringify({ ids }) })
    );
    await refreshAll();
    showToast('Bulk Approval Complete', `${res.approvedCount} voucher(s) approved and posted.`);
  };

  const addParty: AccountingContextType['addParty'] = async (party) => {
    await withProgress(`Adding ${party.type}...`, () =>
      apiRequest('/api/parties', {
        method: 'POST',
        body: JSON.stringify({ ...party, branchId: activeBranchId === 'ALL' ? 'br-ho' : activeBranchId }),
      })
    );
    await refreshAll();
    showToast('Party Saved', `${party.name} added to directory.`);
  };

  const addAccount: AccountingContextType['addAccount'] = async (account) => {
    await withProgress('Adding GL Account...', () =>
      apiRequest('/api/accounts', { method: 'POST', body: JSON.stringify(account) })
    );
    await refreshAll();
    showToast('Account Created', `${account.code} - ${account.name} added to COA.`);
  };

  const createBooking = async (payload: any): Promise<Booking> => {
    const res = await withProgress('Creating Travel Booking & Travellers...', () =>
      apiRequest('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({ ...payload, branchId: payload.branchId || (activeBranchId === 'ALL' ? 'br-ho' : activeBranchId) }),
      })
    );
    await refreshAll();
    showToast('Booking Created', `${res.booking.bookingNumber} confirmed for ${res.booking.customerName}.`);
    return res.booking;
  };

  const updateBooking = async (id: string, payload: Partial<Booking>) => {
    await withProgress('Updating Booking...', () =>
      apiRequest(`/api/bookings/${id}`, { method: 'PATCH', body: JSON.stringify(payload) })
    );
    await refreshAll();
    showToast('Booking Updated', 'Booking details saved.');
  };

  const addPilgrim = async (payload: Partial<Pilgrim> & { bookingId: string; fullName: string }) => {
    await withProgress('Adding Pilgrim...', () =>
      apiRequest('/api/pilgrims', { method: 'POST', body: JSON.stringify(payload) })
    );
    await refreshAll();
    showToast('Pilgrim Added', `${payload.fullName} added to booking.`);
  };

  const updatePilgrim = async (id: string, payload: Partial<Pilgrim>) => {
    await withProgress('Updating Pilgrim / Visa Status...', () =>
      apiRequest(`/api/pilgrims/${id}`, { method: 'PATCH', body: JSON.stringify(payload) })
    );
    await refreshAll();
    showToast('Pilgrim Updated', 'Pilgrim & visa status saved.');
  };

  const createTicket = async (payload: any): Promise<AirTicket> => {
    const res = await withProgress('Issuing / Logging Air Ticket...', () =>
      apiRequest('/api/tickets', {
        method: 'POST',
        body: JSON.stringify({ ...payload, branchId: payload.branchId || (activeBranchId === 'ALL' ? 'br-ho' : activeBranchId) }),
      })
    );
    await refreshAll();
    showToast('Ticket Saved', `${res.ticket.ticketRef} (PNR: ${res.ticket.pnr}) saved.`);
    return res.ticket;
  };

  const updateTicket = async (id: string, payload: Partial<AirTicket>) => {
    await withProgress('Updating Ticket Status...', () =>
      apiRequest(`/api/tickets/${id}`, { method: 'PATCH', body: JSON.stringify(payload) })
    );
    await refreshAll();
    showToast('Ticket Updated', 'Ticket record updated.');
  };

  const createPackage = async (payload: Omit<PackageItem, 'id'>) => {
    await withProgress('Creating Package...', () =>
      apiRequest('/api/packages', { method: 'POST', body: JSON.stringify(payload) })
    );
    await refreshAll();
    showToast('Package Created', `${payload.title} added to catalog.`);
  };

  const updatePackage = async (id: string, payload: Partial<PackageItem>) => {
    await withProgress('Updating Package...', () =>
      apiRequest(`/api/packages/${id}`, { method: 'PATCH', body: JSON.stringify(payload) })
    );
    await refreshAll();
    showToast('Package Updated', 'Package settings updated.');
  };

  const createLead = async (payload: any) => {
    await withProgress('Creating CRM Lead...', () =>
      apiRequest('/api/leads', {
        method: 'POST',
        body: JSON.stringify({ ...payload, branchId: activeBranchId === 'ALL' ? 'br-ho' : activeBranchId }),
      })
    );
    await refreshAll();
    showToast('Lead Added', `${payload.name} added to CRM pipeline.`);
  };

  const updateLead = async (id: string, payload: any) => {
    await withProgress('Updating Lead...', () =>
      apiRequest(`/api/leads/${id}`, { method: 'PATCH', body: JSON.stringify(payload) })
    );
    await refreshAll();
    showToast('Lead Updated', 'CRM stage & follow-up updated.');
  };

  const createEmployee = async (payload: any) => {
    await withProgress('Adding Employee...', () =>
      apiRequest('/api/employees', { method: 'POST', body: JSON.stringify(payload) })
    );
    await refreshAll();
    showToast('Staff Added', `${payload.fullName} added to employee directory.`);
  };

  const payEmployeeSalary = async (employeeId: string, amount?: number, payFromAccountId?: string) => {
    const res = await withProgress('Posting Salary Payment Voucher...', () =>
      apiRequest(`/api/employees/${employeeId}/pay-salary`, {
        method: 'POST',
        body: JSON.stringify({ amount, payFromAccountId }),
      })
    );
    await refreshAll();
    showToast('Salary Paid', `Salary voucher ${res.voucherNumber} posted to accounts.`);
  };

  const markAttendance = async (payload: { employeeId: string; date: string; status: string; checkIn?: string; checkOut?: string; notes?: string }) => {
    await apiRequest('/api/attendance', { method: 'POST', body: JSON.stringify(payload) });
    await refreshAll();
    showToast('Attendance Marked', `Updated attendance to ${payload.status}.`);
  };

  const createBranch = async (payload: { code: string; name: string; city: string; phone: string; address: string }) => {
    await withProgress('Creating Branch & Cash Account...', () =>
      apiRequest('/api/branches', { method: 'POST', body: JSON.stringify(payload) })
    );
    await refreshAll();
    showToast('Branch Added', `${payload.name} (${payload.code}) + Cash Account created.`);
  };

  const createUser = async (payload: { username: string; fullName: string; role: string; branchId: string | null; password: string }) => {
    await withProgress('Creating Staff Account...', () =>
      apiRequest('/api/users', { method: 'POST', body: JSON.stringify(payload) })
    );
    await refreshAll();
    showToast('User Created', `Account ${payload.username} created.`);
  };

  const updateUserRights = async (id: string, payload: { role?: string; branchId?: string | null; permissions?: UserPermissions; isActive?: boolean }) => {
    await withProgress('Updating User Permissions...', () =>
      apiRequest(`/api/users/${id}/rights`, { method: 'PATCH', body: JSON.stringify(payload) })
    );
    await refreshAll();
    showToast('Permissions Updated', 'User access rights updated.');
  };

  const markAllNotificationsRead = async () => {
    await apiRequest('/api/notifications/read-all', { method: 'POST' });
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
  };

  const markNotificationRead = async (id: string) => {
    await apiRequest(`/api/notifications/${id}/read`, { method: 'POST' });
    setNotifications(prev => prev.map(n => (n.id === id ? { ...n, isRead: true } : n)));
  };

  // ==================== LEDGER HELPERS ====================
  const getPartyLedger = (partyId: string, fromDate?: string, toDate?: string, includeUnapproved = false): LedgerTransaction[] => {
    const party = parties.find(p => p.id === partyId);
    if (!party) return [];

    const isCustomer = party.type === 'CUSTOMER';
    const txs: Array<{
      date: string;
      voucherNo: string;
      type: string;
      particulars: string;
      debit: number;
      credit: number;
      approvalStatus?: Voucher['approvalStatus'];
    }> = [];

    if (isCustomer) {
      salesInvoices
        .filter(inv => inv.customerId === partyId)
        .forEach(inv => {
          const itemDesc = inv.items.map(i => `${i.description}${i.pnr ? ` (PNR: ${i.pnr})` : ''}`).join(', ');
          txs.push({ date: inv.date, voucherNo: inv.invoiceNumber, type: 'SALE_INVOICE', particulars: itemDesc, debit: inv.totalSale, credit: 0, approvalStatus: 'APPROVED' });
          if (inv.paidAmount > 0) {
            txs.push({ date: inv.date, voucherNo: `${inv.invoiceNumber}-RCPT`, type: 'RECEIPT', particulars: `Direct payment via ${inv.paymentType}`, debit: 0, credit: inv.paidAmount, approvalStatus: 'APPROVED' });
          }
        });

      bookings
        .filter(b => b.customerId === partyId && b.status !== 'CANCELLED')
        .forEach(b => {
          txs.push({
            date: b.createdAt.split('T')[0],
            voucherNo: b.bookingNumber,
            type: 'BOOKING',
            particulars: `${b.category} Booking: ${b.packageTitle || b.destination}`,
            debit: b.totalAmount,
            credit: 0,
            approvalStatus: 'APPROVED',
          });
        });
    } else {
      salesInvoices.forEach(inv => {
        inv.items.forEach(item => {
          if (item.supplierId === partyId) {
            txs.push({
              date: inv.date,
              voucherNo: inv.invoiceNumber,
              type: 'SUPPLIER_PAYABLE',
              particulars: `Ticket/Service: ${item.passengerName || item.description} (${item.pnr || ''})`,
              debit: 0,
              credit: item.costPrice,
              approvalStatus: 'APPROVED',
            });
          }
        });
      });
      supplierBills
        .filter(b => b.supplierId === partyId && b.billMode !== 'SETTLEMENT')
        .forEach(b => {
          txs.push({ date: b.date, voucherNo: b.billNumber, type: 'SUPPLIER_BILL', particulars: b.description, debit: 0, credit: b.amount, approvalStatus: 'APPROVED' });
        });
    }

    vouchers.forEach(v => {
      if (!includeUnapproved && v.approvalStatus === 'PENDING') return;
      if (v.partyId === partyId) {
        if (isCustomer && (v.type === 'RV' || v.type === 'CRV' || v.type === 'BRV' || v.type === 'CN')) {
          txs.push({ date: v.date, voucherNo: v.voucherNumber, type: v.type, particulars: `${v.narration} (${v.paymentMethod})`, debit: 0, credit: v.amount, approvalStatus: v.approvalStatus });
        } else if (!isCustomer && (v.type === 'PV' || v.type === 'CPV' || v.type === 'BPV' || v.type === 'DN')) {
          txs.push({ date: v.date, voucherNo: v.voucherNumber, type: v.type, particulars: `${v.narration} (${v.paymentMethod})`, debit: v.amount, credit: 0, approvalStatus: v.approvalStatus });
        }
      }
    });

    txs.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const filteredTxs = txs.filter(t => {
      if (fromDate && t.date < fromDate) return false;
      if (toDate && t.date > toDate) return false;
      return true;
    });

    let runningBal = party.openingBalance || 0;
    return filteredTxs.map((t, idx) => {
      runningBal += isCustomer ? t.debit - t.credit : t.credit - t.debit;
      return { id: `tx-${idx}`, ...t, runningBalance: runningBal };
    });
  };

  const getAccountLedger = (accountId: string, fromDate?: string, toDate?: string, includeUnapproved = false): LedgerTransaction[] => {
    const acc = accounts.find(a => a.id === accountId);
    if (!acc) return [];
    const txs: Array<{ date: string; voucherNo: string; type: string; particulars: string; debit: number; credit: number; approvalStatus?: Voucher['approvalStatus'] }> = [];

    vouchers.forEach(v => {
      if (!includeUnapproved && v.approvalStatus === 'PENDING') return;
      if (fromDate && v.date < fromDate) return;
      if (toDate && v.date > toDate) return;
      if (v.debitAccountId === accountId) {
        txs.push({ date: v.date, voucherNo: v.voucherNumber, type: v.type, particulars: `${v.narration} (Cr. ${v.creditAccountName})`, debit: v.amount, credit: 0, approvalStatus: v.approvalStatus });
      }
      if (v.creditAccountId === accountId) {
        txs.push({ date: v.date, voucherNo: v.voucherNumber, type: v.type, particulars: `${v.narration} (Dr. ${v.debitAccountName})`, debit: 0, credit: v.amount, approvalStatus: v.approvalStatus });
      }
    });

    txs.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    let bal = 0;
    return txs.map((t, idx) => {
      bal += acc.category === 'ASSET' || acc.category === 'EXPENSE' ? t.debit - t.credit : t.credit - t.debit;
      return { id: `acc-tx-${idx}`, ...t, runningBalance: bal };
    });
  };

  const getDayBook = (date: string) => {
    return vouchers
      .filter(v => v.date === date && v.approvalStatus !== 'REJECTED')
      .map(v => ({
        time: v.approvalStatus === 'PENDING' ? 'PENDING' : 'APPROVED',
        voucherNo: v.voucherNumber,
        type: v.type,
        narration: v.narration || `${v.debitAccountName} / ${v.creditAccountName}`,
        debit: v.amount,
        credit: v.amount,
      }));
  };

  const resetToSampleData = () => {
    refreshAll().then(() => showToast('Refreshed', 'Synced latest records from server.')).catch(() => showToast('Refresh failed', 'Try again.', 'error'));
  };

  const exportDatabaseJSON = () => {
    const dump = {
      branches, accounts, parties, packages, bookings, pilgrims, airTickets,
      salesInvoices, supplierBills, vouchers, leads, employees, attendance,
      version: '3.0.0', exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TravelLedger_ERP_Backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    showToast('Snapshot downloaded', 'Currently loaded records exported to JSON.');
  };

  const importDatabaseJSON = (jsonStr: string): boolean => {
    try {
      const parsed = JSON.parse(jsonStr);
      if (Array.isArray(parsed.accounts) && Array.isArray(parsed.parties)) {
        showToast('Snapshot inspected', parsed.accounts.length+' accounts and '+parsed.parties.length+' parties. No changes made.');
        return true;
      }
      showToast('Invalid File', 'Missing required accounting tables.', 'error');
      return false;
    } catch {
      showToast('Import Error', 'Failed to parse JSON file.', 'error');
      return false;
    }
  };

  return (
    <AccountingContext.Provider
      value={{
        currentUser, isAuthLoading, login, logout, hasPerm,
        branches, activeBranchId, setActiveBranchId, users,
        accounts, parties, packages, bookings, pilgrims, airTickets,
        salesInvoices, supplierBills, vouchers, leads, employees, attendance,
        notifications, activityLogs,
        agencyProfile, deviceFingerprint, isLocked, unlockApp, lockApp,
        updateAgencyProfile, clearDataForNewAgency,
        activeCurrency, currencySymbol, setActiveCurrency, formatMoney,
        isOperating, operationStatusText, operationProgress, toasts, showToast, dismissToast,
        refreshAll,
        addSaleInvoice, importTicketCsvRows, addSupplierBill, addVoucher, approveVoucher, approveVouchersBulk,
        addParty, addAccount,
        createBooking, updateBooking, addPilgrim, updatePilgrim,
        createTicket, updateTicket, createPackage, updatePackage,
        createLead, updateLead, createEmployee, payEmployeeSalary, markAttendance,
        createBranch, createUser, updateUserRights,
        markAllNotificationsRead, markNotificationRead,
        getPartyLedger, getAccountLedger, getDayBook,
        resetToSampleData, exportDatabaseJSON, importDatabaseJSON,
      }}
    >
      {children}
    </AccountingContext.Provider>
  );
};

export const useAccounting = () => {
  const context = useContext(AccountingContext);
  if (!context) throw new Error('useAccounting must be used within an AccountingProvider');
  return context;
};
