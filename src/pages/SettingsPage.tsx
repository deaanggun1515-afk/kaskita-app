import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  Lock,
  RotateCcw,
  Save,
  Upload,
} from 'lucide-react';
import { AppSettings, BillingFrequency, KasKitaData } from '../types';
import { ActionResult } from '../store/useKasKitaStore';
import { hashPin } from '../utils/format';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

interface SettingsPageProps {
  data: KasKitaData;
  onUpdateGeneralSettings: (partial: Partial<AppSettings>) => ActionResult;
  onUpdateDuesConfig: (input: {
    duesAmount: number;
    billingFrequency: BillingFrequency;
    dueDay: number;
    note: string;
  }) => ActionResult;
  onImportBackup: (rawJson: string) => ActionResult;
  onResetAllData: () => void;
  onLoadSampleData: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  data,
  onUpdateGeneralSettings,
  onUpdateDuesConfig,
  onImportBackup,
  onResetAllData,
  onLoadSampleData,
}) => {
  const { settings } = data;
  const [orgName, setOrgName] = useState(settings.organizationName);
  const [treasurerName, setTreasurerName] = useState(settings.treasurerName);
  const [initialBalance, setInitialBalance] = useState(String(settings.initialBalance));
  const [duesAmount, setDuesAmount] = useState(String(settings.duesAmount));
  const [billingFrequency, setBillingFrequency] = useState<BillingFrequency>(
    settings.billingFrequency
  );
  const [dueDay, setDueDay] = useState(String(settings.dueDay));
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');

  // PIN Security state
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [lockOnReload, setLockOnReload] = useState(settings.lockOnReload);
  const [pinMessage, setPinMessage] = useState('');
  const [pinError, setPinError] = useState('');

  // Backup / Reset
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [backupMsg, setBackupMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  useEffect(() => {
    setOrgName(settings.organizationName);
    setTreasurerName(settings.treasurerName);
    setInitialBalance(String(settings.initialBalance));
    setDuesAmount(String(settings.duesAmount));
    setBillingFrequency(settings.billingFrequency);
    setDueDay(String(settings.dueDay));
    setLockOnReload(settings.lockOnReload);
  }, [settings]);

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMessage('');
    setSaveError('');

    const parsedInit = Number(initialBalance);
    const parsedDues = Number(duesAmount);
    const parsedDueDay = Number(dueDay);

    if (!orgName.trim()) {
      setSaveError('Nama kelas atau organisasi wajib diisi.');
      return;
    }
    if (!treasurerName.trim()) {
      setSaveError('Nama bendahara wajib diisi.');
      return;
    }
    if (!Number.isFinite(parsedInit) || parsedInit < 0) {
      setSaveError('Saldo awal kas tidak boleh bernilai negatif.');
      return;
    }
    if (!Number.isFinite(parsedDues) || parsedDues <= 0) {
      setSaveError('Nominal iuran rutin harus lebih dari Rp0.');
      return;
    }

    onUpdateGeneralSettings({
      organizationName: orgName.trim(),
      treasurerName: treasurerName.trim(),
      initialBalance: Math.round(parsedInit),
    });

    const duesChanged =
      Math.round(parsedDues) !== settings.duesAmount ||
      billingFrequency !== settings.billingFrequency ||
      Math.round(parsedDueDay) !== settings.dueDay;

    if (duesChanged) {
      const res = onUpdateDuesConfig({
        duesAmount: parsedDues,
        billingFrequency,
        dueDay: parsedDueDay,
        note: 'Diubah melalui menu Pengaturan Aplikasi',
      });
      if (!res.ok) {
        setSaveError(res.error ?? 'Gagal memperbarui aturan iuran.');
        return;
      }
    }

    setSaveMessage('Seluruh pengaturan aplikasi berhasil disimpan.');
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinMessage('');
    setPinError('');

    if (newPin.trim().length < 4) {
      setPinError('PIN minimal terdiri dari 4 angka/karakter.');
      return;
    }
    if (newPin !== confirmPin) {
      setPinError('Konfirmasi PIN tidak cocok.');
      return;
    }
    const hashed = await hashPin(newPin.trim());
    onUpdateGeneralSettings({
      pinHash: hashed,
      lockOnReload,
    });
    setNewPin('');
    setConfirmPin('');
    setPinMessage('PIN keamanan bendahara berhasil diaktifkan.');
  };

  const handleDisablePin = () => {
    onUpdateGeneralSettings({ pinHash: null, lockOnReload: false });
    setLockOnReload(false);
    setPinMessage('Kunci PIN telah dinonaktifkan.');
    setPinError('');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cadangan-kaskita-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setBackupMsg({ type: 'ok', text: 'File cadangan JSON berhasil diunduh.' });
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const res = onImportBackup(text);
      if (!res.ok) {
        setBackupMsg({ type: 'err', text: res.error ?? 'Gagal memulihkan cadangan.' });
      } else {
        setBackupMsg({ type: 'ok', text: 'Data berhasil dipulihkan dari file cadangan.' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* General & Financial Settings */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-lg font-bold text-slate-900">Identitas Kelas / Organisasi &amp; Kas</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Atur nama organisasi, nama bendahara, saldo awal kas, dan ketentuan standar iuran rutin.
          </p>
        </div>

        <form onSubmit={handleSaveGeneral} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-org" className="block text-sm font-medium text-slate-700">
                Nama Kelas atau Organisasi *
              </label>
              <input
                id="set-org"
                type="text"
                required
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="set-treasurer" className="block text-sm font-medium text-slate-700">
                Nama Bendahara *
              </label>
              <input
                id="set-treasurer"
                type="text"
                required
                value={treasurerName}
                onChange={(e) => setTreasurerName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-init-bal" className="block text-sm font-medium text-slate-700">
                Saldo Awal Kas (Rp) *
              </label>
              <input
                id="set-init-bal"
                type="number"
                min={0}
                required
                value={initialBalance}
                onChange={(e) => setInitialBalance(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono-num text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
              <p className="mt-1 text-xs text-slate-500">
                Saldo awal sebelum pencatatan transaksi dimulai.
              </p>
            </div>

            <div>
              <label htmlFor="set-dues" className="block text-sm font-medium text-slate-700">
                Nominal Iuran Rutin (Rp) *
              </label>
              <input
                id="set-dues"
                type="number"
                min={100}
                required
                value={duesAmount}
                onChange={(e) => setDuesAmount(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono-num text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-freq" className="block text-sm font-medium text-slate-700">
                Periode Pembayaran *
              </label>
              <select
                id="set-freq"
                value={billingFrequency}
                onChange={(e) => setBillingFrequency(e.target.value as BillingFrequency)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
              >
                <option value="bulanan">Bulanan</option>
                <option value="mingguan">Mingguan</option>
              </select>
            </div>

            <div>
              <label htmlFor="set-dueday" className="block text-sm font-medium text-slate-700">
                {billingFrequency === 'bulanan'
                  ? 'Tanggal Jatuh Tempo (1–31) *'
                  : 'Hari Jatuh Tempo (1–7) *'}
              </label>
              <input
                id="set-dueday"
                type="number"
                min={1}
                max={billingFrequency === 'bulanan' ? 31 : 7}
                required
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono-num text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>
          </div>

          {saveError && (
            <p className="text-sm font-medium text-rose-600" role="alert">
              {saveError}
            </p>
          )}
          {saveMessage && (
            <p className="inline-flex items-center gap-1.5 text-sm font-medium text-[#15803D]" role="status">
              <CheckCircle2 className="h-4 w-4" />
              {saveMessage}
            </p>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#16A34A] px-5 py-2 text-sm font-semibold text-white hover:bg-[#15803D]"
            >
              <Save className="h-4 w-4" />
              Simpan Pengaturan
            </button>
          </div>
        </form>
      </section>

      {/* PIN Security Section */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#0F294A]" />
              Perlindungan Akses Bendahara (PIN Lokal)
            </h3>
            <p className="mt-0.5 text-sm text-slate-500">
              Lindungi informasi keuangan kas agar tidak dapat dibuka oleh pihak yang tidak memiliki izin pada perangkat ini.
            </p>
          </div>
          <span
            className={`text-xs font-semibold whitespace-nowrap ${
              settings.pinHash ? 'text-[#15803D]' : 'text-slate-500'
            }`}
          >
            {settings.pinHash ? 'PIN Aktif' : 'Belum Diatur'}
          </span>
        </div>

        <form onSubmit={handleSavePin} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pin-new" className="block text-sm font-medium text-slate-700">
                {settings.pinHash ? 'PIN Baru (min. 4 karakter)' : 'Buat PIN Akses (min. 4 karakter)'}
              </label>
              <input
                id="pin-new"
                type="password"
                inputMode="numeric"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="Contoh: 1234"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="pin-confirm" className="block text-sm font-medium text-slate-700">
                Konfirmasi PIN
              </label>
              <input
                id="pin-confirm"
                type="password"
                inputMode="numeric"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                placeholder="Ulangi PIN"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={lockOnReload}
              onChange={(e) => {
                setLockOnReload(e.target.checked);
                if (settings.pinHash) {
                  onUpdateGeneralSettings({ lockOnReload: e.target.checked });
                }
              }}
              className="h-4 w-4 rounded border-slate-300 text-[#0F294A] focus:ring-[#0F294A]"
            />
            Minta PIN secara otomatis setiap kali halaman dimuat ulang
          </label>

          {pinError && <p className="text-sm font-medium text-rose-600">{pinError}</p>}
          {pinMessage && <p className="text-sm font-medium text-[#15803D]">{pinMessage}</p>}

          <div className="flex flex-wrap items-center justify-end gap-3">
            {settings.pinHash && (
              <button
                type="button"
                onClick={handleDisablePin}
                className="min-h-[40px] rounded-lg border border-rose-200 px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50"
              >
                Nonaktifkan PIN
              </button>
            )}
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-[#0F294A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#163A66]"
            >
              {settings.pinHash ? 'Perbarui PIN' : 'Aktifkan PIN'}
            </button>
          </div>
        </form>
      </section>

      {/* Backup & Restore */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="border-b border-slate-100 pb-4">
          <h3 className="text-base font-bold text-slate-900">Cadangan Data &amp; Pemulihan</h3>
          <p className="mt-0.5 text-sm text-slate-500">
            Data tersimpan otomatis di penyimpanan browser perangkat ini. Unduh cadangan JSON secara berkala agar data aman jika Anda berpindah perangkat.
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Unduh Cadangan (JSON)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-4 w-4" />
            Pulihkan dari File JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJson}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => {
              onLoadSampleData();
              setBackupMsg({
                type: 'ok',
                text: 'Contoh data anggota, periode, pembayaran, dan transaksi kas berhasil dimuat.',
              });
            }}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Database className="h-4 w-4 text-[#0F294A]" />
            Muat Contoh Data
          </button>

          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-rose-200 bg-white px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 ml-auto"
          >
            <RotateCcw className="h-4 w-4" />
            Kosongkan Semua Data
          </button>
        </div>

        {backupMsg && (
          <p
            className={`mt-3 text-sm font-medium ${
              backupMsg.type === 'ok' ? 'text-[#15803D]' : 'text-rose-600'
            }`}
          >
            {backupMsg.text}
          </p>
        )}
      </section>

      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={() => {
          onResetAllData();
          setResetConfirmOpen(false);
          setBackupMsg({ type: 'ok', text: 'Seluruh data kas telah dikosongkan.' });
        }}
        title="Kosongkan Seluruh Data KasKita?"
        description="Tindakan ini akan menghapus seluruh daftar anggota, periode iuran, riwayat pembayaran, dan catatan transaksi kas agar Anda dapat memulai pencatatan dari nol. Unduh cadangan JSON terlebih dahulu jika data masih diperlukan."
        confirmLabel="Ya, Kosongkan Data"
        variant="danger"
      />
    </div>
  );
};
