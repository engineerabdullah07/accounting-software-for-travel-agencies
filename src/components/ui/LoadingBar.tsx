import React from 'react';
import { useAccounting } from '../../context/AccountingContext';
import { Loader2 } from 'lucide-react';

export const LoadingBar: React.FC = () => {
  const { isOperating, operationStatusText, operationProgress } = useAccounting();

  if (!isOperating) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-50 pointer-events-none">
      {/* Progress Line */}
      <div className="h-1 w-full bg-[#EFECE6] overflow-hidden">
        <div
          className="h-full bg-sage-600 transition-[width] duration-300 ease-out"
          style={{ width: `${Math.max(operationProgress, 12)}%` }}
        />
      </div>

      {/* Status Badge */}
      <div className="flex justify-center pt-2">
        <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#1C1917] text-[#FAF8F4] text-xs font-medium border border-[#1C1917]/15 shadow-creamy animate-fade-in">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-gold-300" strokeWidth={1.5} />
          <span>{operationStatusText || 'Processing financial transaction'}</span>
          <span className="text-[#D8C294] font-mono text-[11px] font-medium tabular-nums">{operationProgress}%</span>
        </div>
      </div>
    </div>
  );
};
