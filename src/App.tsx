import React, { useState, useEffect } from 'react';
import { AccountingProvider, useAccounting } from './context/AccountingContext';
import { Navbar } from './components/layout/Navbar';
import { Sidebar, NavTab } from './components/layout/Sidebar';
import { LoadingBar } from './components/ui/LoadingBar';
import { ToastContainer } from './components/ui/ToastContainer';

// Views
import { DashboardView } from './components/views/DashboardView';
import { BookingsView } from './components/views/BookingsView';
import { PilgrimsView } from './components/views/PilgrimsView';
import { AirTicketsView } from './components/views/AirTicketsView';
import { PackagesView } from './components/views/PackagesView';
import { SalesInvoicesView } from './components/views/SalesInvoicesView';
import { SupplierBillsView } from './components/views/SupplierBillsView';
import { VouchersView } from './components/views/VouchersView';
import { ClientLedgersView } from './components/views/ClientLedgersView';
import { SupplierLedgersView } from './components/views/SupplierLedgersView';
import { CashBankView } from './components/views/CashBankView';
import { LeadsView } from './components/views/LeadsView';
import { FollowUpsView } from './components/views/FollowUpsView';
import { RemindersView } from './components/views/RemindersView';
import { ReportsView } from './components/views/ReportsView';
import { ChartOfAccountsView } from './components/views/ChartOfAccountsView';
import { EmployeesAttendanceView } from './components/views/EmployeesAttendanceView';
import { AdminViews } from './components/views/AdminViews';
import { DataBackupView } from './components/views/DataBackupView';
import { PublicPortalView } from './components/views/PublicPortalView';

// Modals & Security
import { NewSaleInvoiceModal } from './components/modals/NewSaleInvoiceModal';
import { NewSupplierBillModal } from './components/modals/NewSupplierBillModal';
import { NewVoucherModal } from './components/modals/NewVoucherModal';
import { NewPartyModal } from './components/modals/NewPartyModal';
import { PrintSaleInvoiceModal } from './components/modals/PrintSaleInvoiceModal';
import { LoginView } from './components/security/LoginView';
import { LockScreen } from './components/security/LockScreen';
import { AgencySecurityModal } from './components/security/AgencySecurityModal';

import { SaleInvoice, SupplierBill, Party, VoucherType, Voucher } from './types';
import { Printer, X } from 'lucide-react';

const MainAppContent: React.FC = () => {
  const { currentUser, isAuthLoading, isLocked, agencyProfile, formatMoney } = useAccounting();
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Public Portal Mode (#/book or #/track)
  const [portalMode, setPortalMode] = useState<'book' | 'track' | null>(() => {
    const h = window.location.hash;
    if (h === '#/book') return 'book';
    if (h === '#/track') return 'track';
    return null;
  });

  useEffect(() => {
    const onHash = () => {
      const h = window.location.hash;
      if (h === '#/book') setPortalMode('book');
      else if (h === '#/track') setPortalMode('track');
      else setPortalMode(null);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const openPortal = (mode: 'book' | 'track') => {
    window.location.hash = `#/${mode}`;
    setPortalMode(mode);
  };

  const closePortal = () => {
    window.location.hash = '';
    setPortalMode(null);
  };

  // Modals & External Open Flags
  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false);
  const [isBillModalOpen, setIsBillModalOpen] = useState(false);
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);
  const [voucherType, setVoucherType] = useState<VoucherType>('RV');
  const [voucherPartyId, setVoucherPartyId] = useState<string | undefined>(undefined);
  const [voucherAmount, setVoucherAmount] = useState<number | undefined>(undefined);

  const [isPartyModalOpen, setIsPartyModalOpen] = useState(false);
  const [partyModalDefaultType, setPartyModalDefaultType] = useState<'CUSTOMER' | 'SUPPLIER'>('CUSTOMER');

  const [openNewBooking, setOpenNewBooking] = useState(false);
  const [openNewTicket, setOpenNewTicket] = useState(false);
  const [openNewLead, setOpenNewLead] = useState(false);
  const [openNewPackage, setOpenNewPackage] = useState(false);

  const [activePrintInvoice, setActivePrintInvoice] = useState<SaleInvoice | null>(null);
  const [activePrintVoucher, setActivePrintVoucher] = useState<Voucher | null>(null);
  const [isSecurityModalOpen, setIsSecurityModalOpen] = useState(false);

  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  const handlePromptInstall = () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then((choiceResult: any) => {
        if (choiceResult.outcome === 'accepted') setDeferredPrompt(null);
      });
    } else {
      setIsSecurityModalOpen(true);
    }
  };

  const handleQuickAction = (
    actionType: 'sale' | 'receipt' | 'payment' | 'voucher' | 'party' | 'booking' | 'ticket' | 'lead' | 'package'
  ) => {
    if (actionType === 'sale') setIsSaleModalOpen(true);
    else if (actionType === 'receipt') {
      setVoucherType('RV');
      setVoucherPartyId(undefined);
      setVoucherAmount(undefined);
      setIsVoucherModalOpen(true);
    } else if (actionType === 'payment') {
      setVoucherType('PV');
      setVoucherPartyId(undefined);
      setVoucherAmount(undefined);
      setIsVoucherModalOpen(true);
    } else if (actionType === 'voucher') {
      setVoucherType('JV');
      setVoucherPartyId(undefined);
      setVoucherAmount(undefined);
      setIsVoucherModalOpen(true);
    } else if (actionType === 'party') {
      setPartyModalDefaultType('CUSTOMER');
      setIsPartyModalOpen(true);
    } else if (actionType === 'booking') {
      setActiveTab('bookings');
      setOpenNewBooking(true);
    } else if (actionType === 'ticket') {
      setActiveTab('tickets');
      setOpenNewTicket(true);
    } else if (actionType === 'lead') {
      setActiveTab('leads');
      setOpenNewLead(true);
    } else if (actionType === 'package') {
      setActiveTab('packages');
      setOpenNewPackage(true);
    }
  };

  const handleReceiveFromCustomer = (party: Party) => {
    setVoucherType('RV');
    setVoucherPartyId(party.id);
    setVoucherAmount(party.currentBalance > 0 ? party.currentBalance : 50000);
    setIsVoucherModalOpen(true);
  };

  const handlePayToSupplier = (party: Party) => {
    setVoucherType('PV');
    setVoucherPartyId(party.id);
    setVoucherAmount(party.currentBalance > 0 ? party.currentBalance : 100000);
    setIsVoucherModalOpen(true);
  };

  const handlePayAgainstBill = (bill: SupplierBill) => {
    setVoucherType('PV');
    setVoucherPartyId(bill.supplierId);
    setVoucherAmount(bill.balanceDue);
    setIsVoucherModalOpen(true);
  };

  const handleReceiveAgainstInvoice = (inv: SaleInvoice) => {
    setVoucherType('RV');
    setVoucherPartyId(inv.customerId);
    setVoucherAmount(inv.balanceDue);
    setIsVoucherModalOpen(true);
  };

  if (portalMode) {
    return (
      <>
        <ToastContainer />
        <PublicPortalView initialMode={portalMode} onBackToStaff={closePortal} />
      </>
    );
  }

  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center">
        <div className="creamy-card p-6 text-center space-y-2">
          <div className="text-sm font-extrabold text-cream-950">Loading TravelLedger ERP...</div>
          <div className="text-xs text-cream-500">Opening your agency workspace</div>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#FAF8F5]">
        <LoadingBar />
        <ToastContainer />
        <LoginView onOpenPortal={openPortal} />
      </div>
    );
  }

  if (isLocked) {
    return (
      <div className="min-h-screen bg-[#FAF8F5]">
        <LoadingBar />
        <ToastContainer />
        <LockScreen onOpenNewAgencyModal={() => setIsSecurityModalOpen(true)} />
        <AgencySecurityModal
          isOpen={isSecurityModalOpen}
          onClose={() => setIsSecurityModalOpen(false)}
          onPromptInstall={handlePromptInstall}
          canInstall={!!deferredPrompt}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-cream-900 flex flex-col">
      <LoadingBar />
      <ToastContainer />

      <Navbar
        onNavigate={(tab) => setActiveTab(tab)}
        onOpenQuickAction={handleQuickAction}
        onOpenSecurityModal={() => setIsSecurityModalOpen(true)}
        onToggleMobileMenu={() => setMobileMenuOpen(!mobileMenuOpen)}
        onOpenPortal={openPortal}
      />

      <div className="flex-1 flex max-w-[1440px] w-full mx-auto relative">
        {mobileMenuOpen && (
          <div className="fixed inset-0 bg-black/30 z-40 lg:hidden" onClick={() => setMobileMenuOpen(false)} />
        )}

        <Sidebar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <main className="flex-1 p-5 sm:p-7 overflow-y-auto min-w-0">
          {activeTab === 'dashboard' && (
            <DashboardView onNavigate={(tab) => setActiveTab(tab)} onOpenQuickAction={handleQuickAction} />
          )}

          {activeTab === 'bookings' && (
            <BookingsView externalOpenNew={openNewBooking} onCloseExternalNew={() => setOpenNewBooking(false)} />
          )}

          {activeTab === 'pilgrims' && <PilgrimsView />}

          {activeTab === 'tickets' && (
            <AirTicketsView externalOpenNew={openNewTicket} onCloseExternalNew={() => setOpenNewTicket(false)} />
          )}

          {activeTab === 'packages' && (
            <PackagesView externalOpenNew={openNewPackage} onCloseExternalNew={() => setOpenNewPackage(false)} />
          )}

          {activeTab === 'sales' && (
            <SalesInvoicesView
              onOpenNewSale={() => setIsSaleModalOpen(true)}
              onPrintInvoice={(inv) => setActivePrintInvoice(inv)}
              onReceivePayment={handleReceiveAgainstInvoice}
            />
          )}

          {activeTab === 'bills' && (
            <SupplierBillsView onOpenNewBill={() => setIsBillModalOpen(true)} onPayBill={handlePayAgainstBill} />
          )}

          {activeTab === 'vouchers' && (
            <VouchersView
              onOpenQuickAction={handleQuickAction}
              onPrintVoucher={(v) => setActivePrintVoucher(v)}
            />
          )}

          {activeTab === 'clientLedgers' && (
            <ClientLedgersView
              onOpenNewParty={() => {
                setPartyModalDefaultType('CUSTOMER');
                setIsPartyModalOpen(true);
              }}
              onReceivePayment={handleReceiveFromCustomer}
            />
          )}

          {activeTab === 'supplierLedgers' && (
            <SupplierLedgersView
              onOpenNewParty={() => {
                setPartyModalDefaultType('SUPPLIER');
                setIsPartyModalOpen(true);
              }}
              onPaySupplier={handlePayToSupplier}
            />
          )}

          {activeTab === 'cashBank' && <CashBankView />}

          {activeTab === 'leads' && (
            <LeadsView
              externalOpenNew={openNewLead}
              onCloseExternalNew={() => setOpenNewLead(false)}
              onNavigate={(t) => setActiveTab(t)}
            />
          )}

          {activeTab === 'followups' && <FollowUpsView />}

          {activeTab === 'reminders' && <RemindersView />}

          {activeTab === 'reports' && <ReportsView />}

          {activeTab === 'coa' && <ChartOfAccountsView />}

          {activeTab === 'employees' && <EmployeesAttendanceView mode="employees" />}

          {activeTab === 'attendance' && <EmployeesAttendanceView mode="attendance" />}

          {(activeTab === 'branches' ||
            activeTab === 'users' ||
            activeTab === 'activity' ||
            activeTab === 'settings' ||
            activeTab === 'guide') && <AdminViews mode={activeTab} />}

          {activeTab === 'data' && <DataBackupView />}
        </main>
      </div>

      {/* Modals */}
      <NewSaleInvoiceModal isOpen={isSaleModalOpen} onClose={() => setIsSaleModalOpen(false)} />
      <NewSupplierBillModal isOpen={isBillModalOpen} onClose={() => setIsBillModalOpen(false)} />
      <NewVoucherModal
        isOpen={isVoucherModalOpen}
        onClose={() => setIsVoucherModalOpen(false)}
        initialType={voucherType}
        initialPartyId={voucherPartyId}
        initialAmount={voucherAmount}
      />
      <NewPartyModal isOpen={isPartyModalOpen} onClose={() => setIsPartyModalOpen(false)} defaultType={partyModalDefaultType} />
      <PrintSaleInvoiceModal isOpen={!!activePrintInvoice} invoice={activePrintInvoice} onClose={() => setActivePrintInvoice(null)} />

      {/* Printable Voucher Modal */}
      {activePrintVoucher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 my-8 text-xs">
            <div className="flex justify-between items-center pb-3 border-b print:hidden">
              <span className="font-bold uppercase text-cream-500">Accounting Voucher Printout</span>
              <div className="flex gap-2">
                <button onClick={() => window.print()} className="px-3 py-1.5 rounded-xl bg-gold-500 text-white font-bold flex items-center gap-1">
                  <Printer className="w-3.5 h-3.5" /> Print
                </button>
                <button onClick={() => setActivePrintVoucher(null)} className="p-1.5 rounded-xl border"><X className="w-4 h-4" /></button>
              </div>
            </div>
            <div className="border-2 border-cream-900 rounded-xl p-5 space-y-3">
              <div className="flex justify-between border-b pb-3">
                <div>
                  <h2 className="text-lg font-extrabold">{agencyProfile.agencyName}</h2>
                  <div className="text-cream-500">{agencyProfile.address} • {agencyProfile.phone}</div>
                </div>
                <div className="text-right font-mono">
                  <div className="font-extrabold text-sm">{activePrintVoucher.voucherNumber}</div>
                  <div>Date: {activePrintVoucher.date}</div>
                  <div className="font-bold">{activePrintVoucher.approvalStatus || 'APPROVED'}</div>
                </div>
              </div>
              <div className="space-y-1.5">
                <div><strong>Party:</strong> {activePrintVoucher.partyName || '-'}</div>
                <div><strong>Debit Account:</strong> {activePrintVoucher.debitAccountName}</div>
                <div><strong>Credit Account:</strong> {activePrintVoucher.creditAccountName}</div>
                <div><strong>Method / Ref:</strong> {activePrintVoucher.paymentMethod} {activePrintVoucher.chequeOrRefNo ? `(${activePrintVoucher.chequeOrRefNo})` : ''}</div>
                <div><strong>Narration:</strong> {activePrintVoucher.narration}</div>
              </div>
              <div className="pt-3 border-t flex justify-between items-center font-mono text-base font-extrabold">
                <span>Amount:</span>
                <span>{formatMoney(activePrintVoucher.amount)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      <AgencySecurityModal
        isOpen={isSecurityModalOpen}
        onClose={() => setIsSecurityModalOpen(false)}
        onPromptInstall={handlePromptInstall}
        canInstall={!!deferredPrompt}
      />
    </div>
  );
};

export function App() {
  return (
    <AccountingProvider>
      <MainAppContent />
    </AccountingProvider>
  );
}

export default App;
