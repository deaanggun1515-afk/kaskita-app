import React, { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { hashPin } from '../utils/format';

interface LockScreenProps {
  organizationName: string;
  treasurerName: string;
  expectedPinHash: string;
  onUnlock: () => void;
}

export const LockScreen: React.FC<LockScreenProps> = ({
  organizationName,
  treasurerName,
  expectedPinHash,
  onUnlock,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) {
      setError('Masukkan PIN akses bendahara.');
      return;
    }
    setChecking(true);
    setError('');
    try {
      const hashed = await hashPin(pin.trim());
      if (hashed === expectedPinHash) {
        onUnlock();
      } else {
        setError('PIN tidak sesuai. Akses keuangan ditolak.');
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0F294A] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl border border-white/15 bg-white p-8 shadow-2xl">
        <div className="flex items-center gap-3 text-[#0F294A]">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#0F294A] text-white">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">KasKita Terkunci</h1>
            <p className="text-sm text-slate-500">{organizationName}</p>
          </div>
        </div>

        <p className="mt-5 text-sm leading-relaxed text-slate-600">
          Informasi keuangan dilindungi. Masukkan PIN bendahara ({treasurerName}) untuk membuka akses data kas.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="pin-unlock" className="block text-sm font-medium text-slate-700">
              PIN Akses Bendahara
            </label>
            <input
              id="pin-unlock"
              type="password"
              inputMode="numeric"
              autoFocus
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Masukkan PIN Anda"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-base font-mono-num tracking-widest text-slate-900 focus:border-[#0F294A] focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20"
            />
          </div>

          {error && (
            <p className="text-sm font-medium text-rose-600" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={checking}
            className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#16A34A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#15803D] disabled:opacity-60"
          >
            <ShieldCheck className="h-4 w-4" />
            {checking ? 'Memeriksa PIN...' : 'Buka Akses Bendahara'}
          </button>
        </form>
      </div>
    </div>
  );
};
