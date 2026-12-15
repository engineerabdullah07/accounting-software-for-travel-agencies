import React, { useState, useEffect, useId } from 'react';
import { useAccounting } from '../../context/AccountingContext';
import { FileText, X } from 'lucide-react';

interface NewSupplierBillModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NewSupplierBillModal: React.FC<NewSupplierBillModalProps> = ({ isOpen, onClose }) => {
  const { parties, accounts, addSupplierBill } = useAccounting();
  const baseId = useId();

  const suppliers = parties.filter(p => p.type === 'SUPPLIER');
  const expenseAccounts = accounts.filter(a => a.category === 'EXPENSE');
  const paymentAccounts = accounts.filter(
    a => a.category === 'ASSET' && (a.subCategory === 'Cash & Cash Equivalents' || a.subCategory === 'Bank Accounts')
  );

  const defaultExpenseCode = expenseAccounts.find(a => a.code === '5020')?.code || expenseAccounts[0]?.code || '';
  const defaultPaymentCode = paymentAccounts.find(a => a.code === '1030')?.code || paymentAccounts[0]?.code || '';

  const [supplierId, setSupplierId] = useState<string>(suppliers[0]?.id || '');
  const [billMode, setBillMode] = useState<'EXPENSE' | 'SETTLEMENT'>('EXPENSE');
  const [expenseAccountCode, setExpenseAccountCode] = useState<string>(defaultExpenseCode);
  const [paymentAccountCode, setPaymentAccountCode] = useState<string>(defaultPaymentCode);
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState<string>(new Date(Date.now() + 10 * 86400000).toISOString().split('T')[0]);
  const [description, setDescription] = useState<string>('IATA BSP Fortnightly Remittance Statement');
  const [amount, setAmount] = useState<number>(350000);
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    if (!supplierId && suppliers[0]?.id) setSupplierId(suppliers[0].id);
    if (!expenseAccountCode && defaultExpenseCode) setExpenseAccountCode(defaultExpenseCode);
    if (!paymentAccountCode && defaultPaymentCode) setPaymentAccountCode(defaultPaymentCode);
  }, [isOpen, suppliers, expenseAccounts, paymentAccounts, supplierId, expenseAccountCode, paymentAccountCode, defaultExpenseCode, defaultPaymentCode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const needsPaymentAccount = billMode === 'SETTLEMENT' || Number(paidAmount) > 0;
  const parsedAmount = billMode === 'SETTLEMENT' ? Number(paidAmount) : Number(amount);
  const parsedPaid = Number(paidAmount);
  const invalidAmount = !Number.isFinite(parsedAmount) || parsedAmount <= 0;
  const invalidPaid =
    !Number.isFinite(parsedPaid) ||
    parsedPaid < 0 ||
    parsedPaid > parsedAmount ||
    (billMode === 'SETTLEMENT' && parsedPaid <= 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');

    const sup = suppliers.find(s => s.id === supplierId) || suppliers[0];
    if (!sup) {
      setErrorMsg('Please add or select a valid supplier.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg('Total bill amount must be greater than zero.');
      return;
    }
    if (!Number.isFinite(parsedPaid) || parsedPaid < 0 || parsedPaid > parsedAmount) {
      setErrorMsg('Paid amount must be between 0 and total bill amount.');
      return;
    }
    if (billMode === 'SETTLEMENT' && parsedPaid <= 0) {
      setErrorMsg('Paid amount must be greater than zero in Settlement mode.');
      return;
    }
    if (billMode === 'EXPENSE' && !expenseAccountCode) {
      setErrorMsg('Please select an Expense / COGS account.');
      return;
    }
    if (needsPaymentAccount && !paymentAccountCode) {
      setErrorMsg('Please select a Cash or Bank payment account.');
      return;
    }

    setSubmitting(true);
    try {
      await addSupplierBill({
        date,
        dueDate,
        supplierId: sup.id,
        supplierName: sup.name,
        description: description.trim(),
        amount: parsedAmount,
        paidAmount: parsedPaid,
        billMode,
        ...(billMode === 'EXPENSE' ? { expenseAccountCode } : {}),
        ...(needsPaymentAccount ? { paymentAccountCode } : {}),
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to save supplier bill.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-y-auto animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${baseId}-title`}
    >
      <div className="bg-white rounded-2xl border border-cream-200 shadow-creamy-lg max-w-md w-full p-6 space-y-4 my-8">

        <div className="flex items-center justify-between pb-3 border-b border-cream-200">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center">
              <FileText className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 id={`${baseId}-title`} className="text-base font-bold text-cream-950">Log Supplier / Airline Bill</h3>
              <p className="text-xs text-cream-500">Record statement payable to airline, consolidator or bedbank</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close supplier bill modal"
            onClick={onClose}
            disabled={submitting}
            className="text-cream-400 hover:text-cream-800 text-sm font-bold p-1 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-600"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs" aria-labelledby={`${baseId}-title`}>
          <fieldset className="p-2.5 rounded-xl bg-cream-50/70 border border-cream-200 space-y-1.5">
            <legend className="text-cream-700 font-bold px-1">Accounting Posting Mode</legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label
                htmlFor={`${baseId}-mode-expense`}
                className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition-colors ${
                  billMode === 'EXPENSE' ? 'bg-white border-gold-500 text-cream-950 font-bold' : 'border-cream-200 text-cream-700'
                }`}
              >
                <input
                  id={`${baseId}-mode-expense`}
                  type="radio"
                  name="billMode"
                  value="EXPENSE"
                  checked={billMode === 'EXPENSE'}
                  onChange={() => { setBillMode('EXPENSE'); setErrorMsg(''); }}
                  className="accent-gold-600"
                />
                <span>New Expense / COGS</span>
              </label>
              <label
                htmlFor={`${baseId}-mode-settlement`}
                className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition-colors ${
                  billMode === 'SETTLEMENT' ? 'bg-white border-gold-500 text-cream-950 font-bold' : 'border-cream-200 text-cream-700'
                }`}
              >
                <input
                  id={`${baseId}-mode-settlement`}
                  type="radio"
                  name="billMode"
                  value="SETTLEMENT"
                  checked={billMode === 'SETTLEMENT'}
                  onChange={() => {
                    setBillMode('SETTLEMENT');
                    if (Number(paidAmount) <= 0) setPaidAmount(Number(amount) || 0);
                    else setAmount(Number(paidAmount));
                    setErrorMsg('');
                  }}
                  className="accent-gold-600"
                />
                <span>Settle Payable (AP)</span>
              </label>
            </div>
          </fieldset>

          <div>
            <label htmlFor={`${baseId}-supplier`} className="text-cream-600 font-semibold block mb-1">Supplier / Airline</label>
            <select
              id={`${baseId}-supplier`}
              name="supplierId"
              value={supplierId}
              onChange={(e) => { setSupplierId(e.target.value); setErrorMsg(''); }}
              className="w-full px-2.5 py-1.5 bg-cream-50/70 border border-cream-200 rounded-lg text-cream-900 font-bold"
            >
              {suppliers.map(s => (
                <option key={s.id} value={s.id}>{s.name} ({s.companyName})</option>
              ))}
            </select>
          </div>

          {billMode === 'EXPENSE' && (
            <div>
              <label htmlFor={`${baseId}-expense-acc`} className="text-cream-600 font-semibold block mb-1">Expense / Cost Account (Dr.)</label>
              <select
                id={`${baseId}-expense-acc`}
                name="expenseAccountCode"
                required
                value={expenseAccountCode}
                onChange={(e) => { setExpenseAccountCode(e.target.value); setErrorMsg(''); }}
                className="w-full px-2.5 py-1.5 bg-cream-50/70 border border-cream-200 rounded-lg text-cream-900 font-semibold"
              >
                {expenseAccounts.map(a => (
                  <option key={a.id} value={a.code}>{a.code} - {a.name}</option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor={`${baseId}-date`} className="text-cream-600 font-semibold block mb-1">Bill Date</label>
              <input
                id={`${baseId}-date`}
                name="date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-cream-50/70 border border-cream-200 rounded-lg text-cream-900 font-medium"
              />
            </div>
            <div>
              <label htmlFor={`${baseId}-due-date`} className="text-cream-600 font-semibold block mb-1">Payment Due Date</label>
              <input
                id={`${baseId}-due-date`}
                name="dueDate"
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-cream-50/70 border border-cream-200 rounded-lg text-cream-900 font-medium"
              />
            </div>
          </div>

          <div>
            <label htmlFor={`${baseId}-description`} className="text-cream-600 font-semibold block mb-1">Bill Description / Statement Period</label>
            <input
              id={`${baseId}-description`}
              name="description"
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Fortnight 2 Billing"
              className="w-full px-2.5 py-1.5 bg-cream-50/70 border border-cream-200 rounded-lg text-cream-900"
            />
          </div>

          {billMode === 'EXPENSE' ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor={`${baseId}-amount`} className="text-cream-600 font-semibold block mb-1">Total Bill Amount</label>
                <input
                  id={`${baseId}-amount`}
                  name="amount"
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  aria-invalid={invalidAmount ? 'true' : 'false'}
                  value={amount}
                  onChange={(e) => { setAmount(Number(e.target.value)); setErrorMsg(''); }}
                  className="w-full px-2.5 py-1.5 bg-cream-50/70 border border-cream-200 rounded-lg font-mono font-bold text-cream-900"
                />
              </div>
              <div>
                <label htmlFor={`${baseId}-paid-amount`} className="text-cream-600 font-semibold block mb-1">Advance / Paid Amount</label>
                <input
                  id={`${baseId}-paid-amount`}
                  name="paidAmount"
                  type="number"
                  step="any"
                  min="0"
                  max={Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : undefined}
                  aria-invalid={invalidPaid ? 'true' : 'false'}
                  value={paidAmount}
                  onChange={(e) => { setPaidAmount(Number(e.target.value)); setErrorMsg(''); }}
                  className="w-full px-2.5 py-1.5 bg-cream-50/70 border border-cream-200 rounded-lg font-mono font-bold text-emerald-800"
                />
              </div>
            </div>
          ) : (
            <div>
              <label htmlFor={`${baseId}-paid-amount`} className="text-cream-600 font-semibold block mb-1">Settlement Paid Amount</label>
              <input
                id={`${baseId}-paid-amount`}
                name="paidAmount"
                type="number"
                step="any"
                min="0.01"
                required
                aria-invalid={invalidPaid ? 'true' : 'false'}
                value={paidAmount}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setPaidAmount(val);
                  setAmount(val);
                  setErrorMsg('');
                }}
                className="w-full px-2.5 py-1.5 bg-cream-50/70 border border-cream-200 rounded-lg font-mono font-bold text-emerald-800"
              />
              <p className="text-[11px] text-cream-500 mt-1">
                Debits AP (2010) and credits Cash/Bank for this payment without creating a new payable balance.
              </p>
            </div>
          )}

          {needsPaymentAccount && (
            <div>
              <label htmlFor={`${baseId}-payment-acc`} className="text-cream-600 font-semibold block mb-1">Paid From Cash / Bank Account (Cr.)</label>
              <select
                id={`${baseId}-payment-acc`}
                name="paymentAccountCode"
                required
                value={paymentAccountCode}
                onChange={(e) => { setPaymentAccountCode(e.target.value); setErrorMsg(''); }}
                className="w-full px-2.5 py-1.5 bg-cream-50/70 border border-cream-200 rounded-lg text-cream-900 font-semibold"
              >
                {paymentAccounts.map(a => (
                  <option key={a.id} value={a.code}>{a.code} - {a.name}</option>
                ))}
              </select>
            </div>
          )}

          {errorMsg && (
            <p role="alert" className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
              {errorMsg}
            </p>
          )}

          <div className="pt-3 border-t border-cream-200 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-xl border border-cream-200 text-cream-700 font-semibold hover:bg-cream-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-gold-500 hover:bg-gold-600 disabled:opacity-60 text-white font-bold shadow-creamy active:scale-95 transition-all"
            >
              {submitting ? 'Saving…' : 'Record Supplier Bill'}
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};
