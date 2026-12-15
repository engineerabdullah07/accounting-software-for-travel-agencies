// TravelLedger ERP — Full-Stack Travel Agency & Accounting Types

export type AccountCategory = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE';

export interface Account {
  id: string;
  code: string;
  name: string;
  category: AccountCategory;
  subCategory: string;
  branchId?: string | null;
  balance: number;
  isSystem?: boolean;
}

export type PartyType = 'CUSTOMER' | 'SUPPLIER';
export type PartySegment = 'B2C' | 'B2B' | 'SUPPLIER';

export interface Party {
  id: string;
  type: PartyType;
  segment?: PartySegment;
  name: string;
  companyName?: string;
  phone: string;
  email?: string;
  address?: string;
  cnic?: string;
  ntn?: string;
  creditLimit?: number;
  creditDays?: number;
  openingBalance: number;
  openingBalanceType?: 'DR' | 'CR';
  currentBalance: number;
  branchId?: string;
  createdAt?: string;
}

export type ServiceType =
  | 'AIR_TICKET'
  | 'HOTEL'
  | 'VISA'
  | 'UMRAH_HAJJ'
  | 'TOUR_PACKAGE'
  | 'VISIT_VISA'
  | 'WORK_VISA'
  | 'STUDY_VISA'
  | 'INSURANCE'
  | 'OTHER';

export interface SaleInvoiceItem {
  id: string;
  serviceType: ServiceType;
  description: string;
  pnr?: string;
  ticketNumber?: string;
  passengerName?: string;
  sector?: string;
  travelDate?: string;
  supplierId: string;
  costPrice: number;
  salePrice: number;
  margin: number;
}

export interface SaleInvoice {
  id: string;
  invoiceNumber: string;
  branchId?: string;
  bookingId?: string | null;
  date: string;
  dueDate: string;
  customerId: string;
  customerName: string;
  paymentType: 'CREDIT' | 'CASH' | 'BANK';
  depositAccountId?: string;
  items: SaleInvoiceItem[];
  totalCost: number;
  totalSale: number;
  totalProfit: number;
  paidAmount: number;
  balanceDue: number;
  status: 'PAID' | 'PARTIAL' | 'UNPAID';
  notes?: string;
  createdBy?: string;
}

export interface SupplierBill {
  id: string;
  billNumber: string;
  branchId?: string;
  date: string;
  dueDate: string;
  supplierId: string;
  supplierName: string;
  description: string;
  amount: number;
  paidAmount: number;
  balanceDue: number;
  status: 'PAID' | 'PARTIAL' | 'UNPAID';
  billMode?: 'EXPENSE' | 'SETTLEMENT';
  expenseAccountId?: string;
  expenseAccountCode?: string;
  paymentAccountId?: string;
  paymentAccountCode?: string;
}

export type VoucherType = 'RV' | 'PV' | 'JV' | 'CN' | 'DN' | 'SV' | 'CRV' | 'BRV' | 'CPV' | 'BPV';
export type ApprovalStatus = 'APPROVED' | 'PENDING' | 'REJECTED';

export interface Voucher {
  id: string;
  voucherNumber: string;
  branchId?: string;
  bookingId?: string | null;
  type: VoucherType;
  date: string;
  partyId?: string;
  partyName?: string;
  debitAccountId: string;
  debitAccountName: string;
  creditAccountId: string;
  creditAccountName: string;
  amount: number;
  paymentMethod: 'CASH' | 'BANK_TRANSFER' | 'CHEQUE' | 'ONLINE' | 'ADJUSTMENT';
  chequeOrRefNo?: string;
  narration: string;
  approvalStatus?: ApprovalStatus;
  approvedBy?: string;
  approvedAt?: string;
  createdBy?: string;
  createdAt?: string;
}

export interface LedgerTransaction {
  id: string;
  date: string;
  voucherNo: string;
  type: string;
  particulars: string;
  debit: number;
  credit: number;
  runningBalance: number;
  approvalStatus?: ApprovalStatus;
}

export type UserRole = 'ADMIN' | 'MANAGER' | 'ACCOUNTANT' | 'BOOKING_STAFF' | 'OFFICE_STAFF' | 'VIEW_ONLY';

export interface UserPermissions {
  see: boolean;
  addEdit: boolean;
  delete: boolean;
  approve: boolean;
  accountsReports: boolean;
  paySalary: boolean;
  sendReminders: boolean;
  settings: boolean;
}

export interface AuthUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  branchId: string | null;
  permissions: UserPermissions;
  isActive: boolean;
  createdAt: string;
}

export interface Branch {
  id: string;
  code: string;
  name: string;
  city: string;
  phone: string;
  address: string;
  isActive: boolean;
  createdAt: string;
}

export type PackageCategory = 'UMRAH' | 'HAJJ' | 'TOUR' | 'VISA';

export interface PackageItem {
  id: string;
  title: string;
  category: PackageCategory;
  durationDays: number;
  priceAdult: number;
  priceChild: number;
  priceInfant: number;
  airline: string;
  hotelMakkah: string;
  hotelMadinah: string;
  description: string;
  showOnline: boolean;
  isActive: boolean;
  createdAt?: string;
}

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
export type BookingCategory = 'UMRAH' | 'HAJJ' | 'TOUR' | 'VISA' | 'HOTEL' | 'AIR_TICKET' | 'INSURANCE' | 'OTHER';

export interface Booking {
  id: string;
  bookingNumber: string;
  branchId: string;
  customerId?: string | null;
  customerName: string;
  customerPhone?: string;
  category: BookingCategory;
  packageId?: string | null;
  packageTitle?: string;
  status: BookingStatus;
  source: 'OFFICE' | 'ONLINE';
  destination: string;
  travelDate: string;
  returnDate: string;
  airline: string;
  flightNo: string;
  pnr: string;
  hotelMakkah: string;
  hotelMadinah: string;
  totalAmount: number;
  totalCost: number;
  paidAmount: number;
  balanceDue: number;
  notes: string;
  createdBy?: string;
  createdAt: string;
}

export type VisaStatus = 'NOT_APPLIED' | 'APPLIED' | 'ISSUED' | 'REJECTED';

export interface Pilgrim {
  id: string;
  bookingId: string;
  branchId: string;
  fullName: string;
  gender: 'MALE' | 'FEMALE' | 'PENDING';
  ageGroup: 'ADULT' | 'CHILD' | 'INFANT';
  passportNo: string;
  passportExpiry: string;
  dob: string;
  cnic: string;
  mahram: string;
  relation: string;
  visaStatus: VisaStatus;
  notes: string;
  createdAt?: string;
}

export type TicketStatus = 'ON_HOLD' | 'ISSUED' | 'REISSUED' | 'REFUNDED' | 'VOID' | 'CANCELLED';

export interface TicketSegment {
  from: string;
  to: string;
  flight: string;
  date: string;
  dep: string;
  arr: string;
  rbd: string;
}

export interface TicketPassenger {
  name: string;
  type: 'ADT' | 'CHD' | 'INF';
  passport: string;
  eticket: string;
  fare: number;
  tax: number;
  cost: number;
  sell: number;
}

export interface AirTicket {
  id: string;
  ticketRef: string;
  branchId: string;
  bookingId?: string | null;
  customerId: string;
  customerName: string;
  supplierId?: string | null;
  supplierName: string;
  pnr: string;
  airline: string;
  airlinePnr: string;
  gds: string;
  status: TicketStatus;
  issueDate: string;
  timeLimit: string;
  tripType: 'ONE_WAY' | 'ROUND_TRIP' | 'MULTI_CITY';
  cabin: 'ECONOMY' | 'PREMIUM_ECONOMY' | 'BUSINESS' | 'FIRST';
  baggage: string;
  farePackage: 'SAVER' | 'VALUE' | 'FLEX';
  refundPolicy: string;
  refundCharges: number;
  dateChangeFee: number;
  totalCost: number;
  totalSale: number;
  profit: number;
  paidAmount: number;
  balanceDue: number;
  segments: TicketSegment[];
  passengers: TicketPassenger[];
  notes: string;
  createdBy?: string;
  createdAt: string;
}

export type LeadStage = 'NEW' | 'CONTACTED' | 'FOLLOW_UP' | 'QUOTED' | 'WON' | 'LOST';

export interface LeadActivity {
  date: string;
  note: string;
  by: string;
}

export interface Lead {
  id: string;
  branchId: string;
  name: string;
  phone: string;
  email: string;
  source: string;
  category: string;
  stage: LeadStage;
  temperature: 'HOT' | 'WARM' | 'COLD';
  estimatedValue: number;
  nextFollowUp: string;
  assignedTo: string;
  notes: string;
  activities: LeadActivity[];
  convertedBookingId?: string | null;
  convertedPartyId?: string | null;
  createdAt: string;
}

export interface Employee {
  id: string;
  branchId: string;
  fullName: string;
  designation: string;
  phone: string;
  email: string;
  baseSalary: number;
  joinDate: string;
  isActive: boolean;
  createdAt?: string;
}

export type AttendanceStatus = 'PRESENT' | 'LATE' | 'HALF_DAY' | 'ABSENT' | 'LEAVE' | 'HOLIDAY';

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  branchId: string;
  date: string;
  status: AttendanceStatus;
  checkIn: string;
  checkOut: string;
  notes: string;
}

export interface AppNotification {
  id: string;
  branchId: string;
  type: 'ONLINE_BOOKING' | 'APPROVAL' | 'VISA' | 'PNR_HOLD' | 'SYSTEM';
  title: string;
  message: string;
  linkTab: string;
  refId: string;
  isRead: boolean;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  branchId: string;
  userId: string;
  username: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  ipAddress: string;
  createdAt: string;
}

export interface AgencyCustomize {
  modules: {
    bookings: boolean;
    pilgrims: boolean;
    tickets: boolean;
    packages: boolean;
    leads: boolean;
    followups: boolean;
    reminders: boolean;
    hr: boolean;
  };
  dashboardWidgets: {
    chart: boolean;
    visaStats: boolean;
    departures: boolean;
    approvals: boolean;
    followups: boolean;
    onHoldTickets: boolean;
  };
}

export interface AgencyProfile {
  agencyName: string;
  tagline: string;
  licenseNo: string;
  ntn?: string;
  phone: string;
  email: string;
  address: string;
  bankDetails?: string;
  invoiceTerms?: string;
  pinCode: string;
  isLockEnabled: boolean;
  whatsappMode?: 'LINK' | 'API';
  whatsappApiUrl?: string;
  whatsappApiToken?: string;
  reminderTemplate?: string;
  officeStartTime?: string;
  officeEndTime?: string;
  weeklyOff?: string;
  customize?: AgencyCustomize;
  deviceFingerprint: string;
  createdAt: string;
  isConfigured?: boolean;
}
