import React, { useState, useEffect } from 'react';
import { useAccounting } from '../../context/AccountingContext';
import {
  Lock,
  KeyRound,
  Cpu,
  Building2,
  Delete,
  HardDrive,
  Edit3,
  CheckCircle2,
  FileSpreadsheet,
} from 'lucide-react';

interface LockScreenProps {
  onOpenNewAgencyModal: () => void;
}

export const LockScreen: React.FC<LockScreenProps> = () => {
  const {
    agencyProfile,
    deviceFingerprint,
    unlockApp,
    updateAgencyProfile,
    clearDataForNewAgency,
  } = useAccounting();

  const isSetupNeeded = agencyProfile.isConfigured === false;
  const [isSetupMode, setIsSetupMode] = useState<boolean>(isSetupNeeded);

  const [setupAgencyName, setSetupAgencyName] = useState(
    agencyProfile.agencyName === 'Al-Haramain Travels & Tours' || agencyProfile.agencyName === 'My Travel Agency'
      ? ''
      : agencyProfile.agencyName
  );
  const [setupTagline] = useState(agencyProfile.tagline || 'Complete Travel & Tourism Accounting');
  const [setupCity, setSetupCity] = useState(agencyProfile.address || '');
  const [setupPin, setSetupPin] = useState(agencyProfile.pinCode || '1234');
  const [setupModeType, setSetupModeType] = useState<'clean' | 'demo'>('clean');

  const [pin, setPin] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  const handleKeyPress = (digit: string) => {
    if (pin.length < 4) {
      const nextPin = pin + digit;
      setPin(nextPin);
      if (nextPin.length === 4) {
        verifyPin(nextPin);
      }
    }
  };

  const handleDelete = () => {
    setPin(prev => prev.slice(0, -1));
    setFeedbackMsg('');
  };

  const verifyPin = (pinToTest: string) => {
    const success = unlockApp(pinToTest);
    if (!success) {
      setFeedbackMsg('Incorrect PIN. Please try again.');
      setTimeout(() => {
        setPin('');
      }, 650);
    }
  };

  const handleSaveSetup = (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = setupAgencyName.trim() || 'My Travel Agency';
    const finalPin = setupPin.trim() || '1234';

    if (setupModeType === 'clean') {
      clearDataForNewAgency(finalName, finalPin);
    } else {
      updateAgencyProfile({
        agencyName: finalName,
        tagline: setupTagline,
        address: setupCity,
        pinCode: finalPin,
        isConfigured: true,
      });
      unlockApp(finalPin);
    }
    setIsSetupMode(false);
  };

  useEffect(() => {
    if (isSetupMode) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleKeyPress(e.key);
      } else if (e.key === 'Backspace') {
        handleDelete();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pin, isSetupMode]);

  return (
    <div className="fixed inset-0 z-50 bg-[#F7F4EE] flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-md bg-white border border-[#1C1917]/10 rounded-xl shadow-creamy p-6 sm:p-8 my-4">
        {/* Hardware & Privacy Badge */}
        <div className="flex items-center justify-between mb-5 pb-3 border-b border-[#1C1917]/10">
          <div className="flex items-center gap-2">
            <span className="inline-flex rounded-full h-2 w-2 bg-sage-600" />
            <span className="text-[11px] font-medium text-[#57534E] flex items-center gap-1 font-mono tabular-nums">
              <Cpu className="w-3.5 h-3.5 text-[#78716C]" strokeWidth={1.5} />
              {deviceFingerprint}
            </span>
          </div>
          <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[#F7F4EE] text-[#57534E] border border-[#1C1917]/10 flex items-center gap-1">
            <HardDrive className="w-3 h-3 text-sage-600" strokeWidth={1.5} />
            Local Vault
          </span>
        </div>

        {isSetupMode ? (
          <div>
            <div className="text-center mb-5">
              <div className="inline-flex w-12 h-12 rounded-lg bg-[#1C1917] items-center justify-center text-[#FAF8F4] mb-3">
                <Building2 className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <h1 className="text-lg font-semibold text-[#1C1917] tracking-tight">
                Agency ledger setup
              </h1>
              <p className="text-xs text-[#78716C] mt-1">
                Configure your agency name and 4-digit security PIN
              </p>
            </div>

            <form onSubmit={handleSaveSetup} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">
                  Travel agency name *
                </label>
                <input
                  type="text"
                  required
                  value={setupAgencyName}
                  onChange={(e) => setSetupAgencyName(e.target.value)}
                  placeholder="e.g. Khan Travels, Falcon Aviation"
                  className="w-full px-3.5 py-2 text-xs bg-[#FAF8F4] border border-[#1C1917]/15 rounded-lg text-[#1C1917] focus:ring-2 focus:ring-sage-600/20 focus:border-sage-600 font-medium"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#57534E] mb-1">
                    City / Address
                  </label>
                  <input
                    type="text"
                    value={setupCity}
                    onChange={(e) => setSetupCity(e.target.value)}
                    placeholder="e.g. Lahore / Karachi"
                    className="w-full px-3 py-1.5 text-xs bg-[#FAF8F4] border border-[#1C1917]/15 rounded-lg text-[#1C1917]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#57534E] mb-1">
                    4-digit PIN
                  </label>
                  <input
                    type="password"
                    maxLength={4}
                    value={setupPin}
                    onChange={(e) => setSetupPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="1234"
                    className="w-full px-3 py-1.5 text-xs bg-[#FAF8F4] border border-[#1C1917]/15 rounded-lg text-[#1C1917] font-mono tabular-nums text-center"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#57534E] mb-1.5">
                  Initial accounting books
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                    setupModeType === 'clean'
                      ? 'bg-[#F7F4EE] border-sage-600 text-[#1C1917]'
                      : 'bg-white border-[#1C1917]/10 text-[#57534E] hover:bg-[#FAF8F4]'
                  }`}>
                    <input
                      type="radio"
                      name="setupMode"
                      checked={setupModeType === 'clean'}
                      onChange={() => setSetupModeType('clean')}
                      className="sr-only"
                    />
                    <div className="text-[11px] font-semibold flex items-center gap-1.5">
                      <FileSpreadsheet className="w-3.5 h-3.5 text-sage-600" strokeWidth={1.5} />
                      Clean 0-balance
                    </div>
                    <p className="text-[10px] text-[#78716C] mt-0.5 leading-tight">
                      Start with empty books for live agency accounts
                    </p>
                  </label>

                  <label className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                    setupModeType === 'demo'
                      ? 'bg-[#F7F4EE] border-sage-600 text-[#1C1917]'
                      : 'bg-white border-[#1C1917]/10 text-[#57534E] hover:bg-[#FAF8F4]'
                  }`}>
                    <input
                      type="radio"
                      name="setupMode"
                      checked={setupModeType === 'demo'}
                      onChange={() => setSetupModeType('demo')}
                      className="sr-only"
                    />
                    <div className="text-[11px] font-semibold flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-sage-600" strokeWidth={1.5} />
                      Practice demo
                    </div>
                    <p className="text-[10px] text-[#78716C] mt-0.5 leading-tight">
                      Include sample tickets and ledger entries
                    </p>
                  </label>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-lg bg-sage-600 hover:bg-[#144531] text-white font-medium text-xs transition-colors flex items-center justify-center gap-1.5"
                >
                  <span>Initialize accounting workspace</span>
                </button>
              </div>

              {agencyProfile.isConfigured && (
                <button
                  type="button"
                  onClick={() => setIsSetupMode(false)}
                  className="w-full text-center text-xs text-[#78716C] hover:text-[#1C1917] py-1"
                >
                  Cancel and return to PIN screen
                </button>
              )}
            </form>
          </div>
        ) : (
          <div>
            <div className="text-center mb-5">
              <div className="inline-flex w-12 h-12 rounded-lg bg-[#1C1917] items-center justify-center text-[#FAF8F4] mb-3">
                <Building2 className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <div className="flex items-center justify-center gap-1.5">
                <h1 className="text-lg font-semibold text-[#1C1917] tracking-tight">
                  {agencyProfile.agencyName}
                </h1>
                <button
                  onClick={() => setIsSetupMode(true)}
                  className="p-1 rounded-md hover:bg-[#EFECE6] text-[#78716C] hover:text-[#1C1917] transition-colors"
                  title="Rename Agency"
                >
                  <Edit3 className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              </div>
              <p className="text-xs text-[#78716C] mt-1">
                Double-entry accounting & khata register
              </p>
            </div>

            <div className="mb-5 p-2.5 rounded-lg bg-[#F7F4EE] border border-[#1C1917]/10 text-center">
              <p className="text-[11px] text-[#57534E] leading-relaxed">
                <strong className="text-[#1C1917]">Private local storage:</strong> This ledger is stored locally on your device.
              </p>
            </div>

            <div className="text-center mb-5">
              <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-[#57534E] mb-2.5">
                <Lock className="w-3.5 h-3.5 text-[#78716C]" strokeWidth={1.5} />
                <span>Enter 4-digit security PIN</span>
              </div>

              <div className="flex justify-center gap-3">
                {[0, 1, 2, 3].map(idx => (
                  <div
                    key={idx}
                    className={`w-3 h-3 rounded-full transition-colors ${
                      pin.length > idx
                        ? 'bg-sage-600'
                        : 'bg-[#EFECE6] border border-[#1C1917]/20'
                    }`}
                  />
                ))}
              </div>

              {feedbackMsg ? (
                <p className="text-xs font-medium text-rose-700 mt-2">
                  {feedbackMsg}
                </p>
              ) : (
                <p className="text-[11px] text-[#78716C] mt-2">
                  Default PIN: <code className="bg-[#EFECE6] text-[#1C1917] px-1.5 py-0.5 rounded font-mono font-medium tabular-nums">{agencyProfile.pinCode || '1234'}</code>
                </p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 max-w-[250px] mx-auto mb-5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(digit => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleKeyPress(digit)}
                  className="h-11 rounded-lg bg-[#FAF8F4] hover:bg-[#EFECE6] text-[#1C1917] font-semibold text-base border border-[#1C1917]/10 transition-colors flex items-center justify-center tabular-nums"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  const targetPin = agencyProfile.pinCode || '1234';
                  setPin(targetPin);
                  verifyPin(targetPin);
                }}
                className="h-11 rounded-lg bg-[#F7F4EE] hover:bg-[#EFECE6] text-[#1C1917] text-[10px] font-medium border border-[#1C1917]/10 transition-colors flex flex-col items-center justify-center leading-tight"
                title="Auto unlock with PIN"
              >
                <KeyRound className="w-3.5 h-3.5 mb-0.5 text-sage-600" strokeWidth={1.5} />
                Quick unlock
              </button>
              <button
                type="button"
                onClick={() => handleKeyPress('0')}
                className="h-11 rounded-lg bg-[#FAF8F4] hover:bg-[#EFECE6] text-[#1C1917] font-semibold text-base border border-[#1C1917]/10 transition-colors flex items-center justify-center tabular-nums"
              >
                0
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="h-11 rounded-lg bg-[#FAF8F4] hover:bg-rose-50 text-[#57534E] hover:text-rose-700 border border-[#1C1917]/10 transition-colors flex items-center justify-center"
                title="Delete digit"
              >
                <Delete className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="pt-3 border-t border-[#1C1917]/10 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setIsSetupMode(true)}
                className="w-full py-2 px-3 rounded-lg bg-[#F7F4EE] hover:bg-[#EFECE6] text-[#1C1917] text-xs font-medium border border-[#1C1917]/10 transition-colors flex items-center justify-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#57534E]" strokeWidth={1.5} />
                Rename agency
              </button>

              <div className="text-center text-[10px] text-[#78716C] font-mono tabular-nums">
                Hardware Vault: {deviceFingerprint} · Local storage
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
