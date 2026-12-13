import React from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  details?: { label: string; value: string }[];
  children?: React.ReactNode;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  variant = 'danger',
  details,
  children,
}) => {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidthClass="max-w-md">
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          {variant === 'danger' ? (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#16A34A]" />
          )}
          <p className="text-sm leading-relaxed text-slate-700">{description}</p>
        </div>

        {details && details.length > 0 && (
          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-slate-50 px-4">
            {details.map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                <span className="text-slate-500">{item.label}</span>
                <span className="font-semibold text-slate-900 tabular-nums text-right">
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        )}

        {children}

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[40px] rounded-lg px-4 py-2 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 ${
              variant === 'danger'
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-[#16A34A] hover:bg-[#15803D]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
};
