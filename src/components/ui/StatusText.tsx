import React from 'react';
import { AlertCircle, CheckCircle2, Clock, MinusCircle } from 'lucide-react';
import { MemberDuesStatus } from '../../types';

export const DuesStatusText: React.FC<{ status: MemberDuesStatus | 'Sebagian' }> = ({
  status,
}) => {
  if (status === 'Lunas') {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#15803D] whitespace-nowrap">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        Lunas
      </span>
    );
  }
  if (status === 'Pembayaran Sebagian' || status === 'Sebagian') {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-700 whitespace-nowrap">
        <Clock className="h-4 w-4 shrink-0" />
        {status}
      </span>
    );
  }
  if (status === 'Terlambat') {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-rose-700 whitespace-nowrap">
        <AlertCircle className="h-4 w-4 shrink-0" />
        Terlambat
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 whitespace-nowrap">
      <MinusCircle className="h-4 w-4 shrink-0 text-slate-400" />
      Belum Membayar
    </span>
  );
};
