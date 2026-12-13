import React, { useState } from 'react';
import { CalendarPlus, Edit2, History, Save } from 'lucide-react';
import {
  AppSettings,
  BillingFrequency,
  DuesChangeHistory,
  DuesPeriod,
} from '../types';
import { ActionResult } from '../store/useKasKitaStore';
import {
  clampDueDayToMonth,
  formatDateID,
  formatDateTimeID,
  formatRupiah,
  getMonthLabel,
  getTodayISO,
} from '../utils/format';
import { Modal } from '../components/ui/Modal';

interface DuesPageProps {
  settings: AppSettings;
  periods: DuesPeriod[];
  duesHistory: DuesChangeHistory[];
  onUpdateDuesConfig: (input: {
    duesAmount: number;
    billingFrequency: BillingFrequency;
    dueDay: number;
    note: string;
    applyToPeriodId?: string;
  }) => ActionResult;
  onAddPeriod: (input: {
    id?: string;
    label: string;
    frequency: BillingFrequency;
    nominal: number;
    dueDate: string;
  }) => ActionResult;
  onUpdatePeriod: (
    periodId: string,
    input: { label: string; nominal: number; dueDate: string }
  ) => ActionResult;
}

export const DuesPage: React.FC<DuesPageProps> = ({
  settings,
  periods,
  duesHistory,
  onUpdateDuesConfig,
  onAddPeriod,
  onUpdatePeriod,
}) => {
  // Default dues configuration form
  const [duesAmount, setDuesAmount] = useState(String(settings.duesAmount));
  const [frequency, setFrequency] = useState<BillingFrequency>(settings.billingFrequency);
  const [dueDay, setDueDay] = useState(String(settings.dueDay));
  const [changeNote, setChangeNote] = useState('');
  const [applyToPeriodId, setApplyToPeriodId] = useState<string>('');
  const [configMessage, setConfigMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Add period modal
  const [periodModalOpen, setPeriodModalOpen] = useState(false);
  const [editingPeriod, setEditingPeriod] = useState<DuesPeriod | null>(null);
  const [periodMode, setPeriodMode] = useState<BillingFrequency>(settings.billingFrequency);
  const [monthValue, setMonthValue] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [customLabel, setCustomLabel] = useState('');
  const [periodNominal, setPeriodNominal] = useState(String(settings.duesAmount));
  const [periodDueDate, setPeriodDueDate] = useState(getTodayISO());
  const [periodError, setPeriodError] = useState('');

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    setConfigMessage(null);
    const num = Number(duesAmount);
    const day = Number(dueDay);
    const res = onUpdateDuesConfig({
      duesAmount: num,
      billingFrequency: frequency,
      dueDay: day,
      note: changeNote,
      applyToPeriodId: applyToPeriodId || undefined,
    });
    if (!res.ok) {
      setConfigMessage({ type: 'err', text: res.error ?? 'Gagal menyimpan pengaturan iuran.' });
      return;
    }
    setChangeNote('');
    setApplyToPeriodId('');
    setConfigMessage({
      type: 'ok',
      text: 'Pengaturan iuran rutin diperbarui dan dicatat ke riwayat perubahan.',
    });
  };

  const openNewPeriodModal = () => {
    setEditingPeriod(null);
    setPeriodMode(settings.billingFrequency);
    const now = new Date();
    const nextMonthDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const ym = `${nextMonthDate.getFullYear()}-${String(nextMonthDate.getMonth() + 1).padStart(2, '0')}`;
    setMonthValue(ym);
    setCustomLabel(
      settings.billingFrequency === 'bulanan'
        ? getMonthLabel(nextMonthDate.getFullYear(), nextMonthDate.getMonth())
        : ''
    );
    setPeriodNominal(String(settings.duesAmount));
    setPeriodDueDate(
      clampDueDayToMonth(nextMonthDate.getFullYear(), nextMonthDate.getMonth(), settings.dueDay)
    );
    setPeriodError('');
    setPeriodModalOpen(true);
  };

  const openEditPeriodModal = (p: DuesPeriod) => {
    setEditingPeriod(p);
    setPeriodMode(p.frequency);
    setCustomLabel(p.label);
    setPeriodNominal(String(p.nominal));
    setPeriodDueDate(p.dueDate);
    setPeriodError('');
    setPeriodModalOpen(true);
  };

  const handleMonthChange = (ym: string) => {
    setMonthValue(ym);
    const [yStr, mStr] = ym.split('-');
    const y = parseInt(yStr, 10);
    const mIdx = parseInt(mStr, 10) - 1;
    if (!Number.isNaN(y) && !Number.isNaN(mIdx)) {
      setCustomLabel(getMonthLabel(y, mIdx));
      setPeriodDueDate(clampDueDayToMonth(y, mIdx, settings.dueDay));
    }
  };

  const handleSubmitPeriod = (e: React.FormEvent) => {
    e.preventDefault();
    setPeriodError('');
    const nominalNum = Number(periodNominal);

    if (editingPeriod) {
      const res = onUpdatePeriod(editingPeriod.id, {
        label: customLabel,
        nominal: nominalNum,
        dueDate: periodDueDate,
      });
      if (!res.ok) {
        setPeriodError(res.error ?? 'Gagal memperbarui periode.');
        return;
      }
      setPeriodModalOpen(false);
      return;
    }

    const res = onAddPeriod({
      id: periodMode === 'bulanan' ? monthValue : undefined,
      label: customLabel,
      frequency: periodMode,
      nominal: nominalNum,
      dueDate: periodDueDate,
    });
    if (!res.ok) {
      setPeriodError(res.error ?? 'Gagal menambahkan periode.');
      return;
    }
    setPeriodModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Default Dues Configuration */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-lg font-bold text-slate-900">Pengaturan Standar Iuran Rutin</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Tentukan nominal standar, frekuensi pembayaran, dan tanggal jatuh tempo. Setiap perubahan nominal akan tersimpan dalam riwayat kesepakatan.
          </p>
        </div>

        <form onSubmit={handleSaveConfig} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="cfg-nominal" className="block text-sm font-medium text-slate-700">
                Nominal Iuran (Rp) *
              </label>
              <input
                id="cfg-nominal"
                type="number"
                min={100}
                step={500}
                required
                value={duesAmount}
                onChange={(e) => setDuesAmount(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="cfg-freq" className="block text-sm font-medium text-slate-700">
                Periode Pembayaran *
              </label>
              <select
                id="cfg-freq"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as BillingFrequency)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
              >
                <option value="bulanan">Bulanan</option>
                <option value="mingguan">Mingguan</option>
              </select>
            </div>

            <div>
              <label htmlFor="cfg-due" className="block text-sm font-medium text-slate-700">
                {frequency === 'bulanan' ? 'Tanggal Jatuh Tempo (1–31) *' : 'Hari Jatuh Tempo (1–7) *'}
              </label>
              <input
                id="cfg-due"
                type="number"
                min={1}
                max={frequency === 'bulanan' ? 31 : 7}
                required
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cfg-note" className="block text-sm font-medium text-slate-700">
                Catatan / Alasan Perubahan Kesepakatan
              </label>
              <input
                id="cfg-note"
                type="text"
                value={changeNote}
                onChange={(e) => setChangeNote(e.target.value)}
                placeholder="Contoh: Hasil rapat kelas semester genap"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="cfg-apply" className="block text-sm font-medium text-slate-700">
                Terapkan Nominal Baru ke Periode (Opsional)
              </label>
              <select
                id="cfg-apply"
                value={applyToPeriodId}
                onChange={(e) => setApplyToPeriodId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
              >
                <option value="">Hanya berlaku untuk periode baru selanjutnya</option>
                {periods.map((p) => (
                  <option key={p.id} value={p.id}>
                    Ubah juga periode: {p.label} (saat ini {formatRupiah(p.nominal)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {configMessage && (
            <p
              className={`text-sm font-medium ${
                configMessage.type === 'ok' ? 'text-[#15803D]' : 'text-rose-600'
              }`}
              role="status"
            >
              {configMessage.text}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#16A34A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#15803D]"
            >
              <Save className="h-4 w-4" />
              Simpan Pengaturan Iuran
            </button>
          </div>
        </form>
      </section>

      {/* Isolated Period Management */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Daftar Periode Iuran Tersendiri</h3>
            <p className="text-xs text-slate-500">
              Setiap periode memiliki tagihan dan jatuh tempo tersendiri agar pembayaran antar bulan/minggu tidak tercampur.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewPeriodModal}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#0F294A] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#163A66] whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <CalendarPlus className="h-4 w-4" />
            Buat Periode Baru
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Periode</th>
                <th className="py-3 px-4">Jenis</th>
                <th className="py-3 px-4 text-right">Nominal Iuran</th>
                <th className="py-3 px-4">Tanggal Jatuh Tempo</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {periods.map((period) => (
                <tr key={period.id} className="hover:bg-slate-50/80">
                  <td className="py-3 px-4 font-semibold text-slate-900">{period.label}</td>
                  <td className="py-3 px-4 text-slate-600 capitalize">{period.frequency}</td>
                  <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#0F294A]">
                    {formatRupiah(period.nominal)}
                  </td>
                  <td className="py-3 px-4 font-mono-num text-slate-600">
                    {formatDateID(period.dueDate)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => openEditPeriodModal(period)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      Ubah
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Dues Change History */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
          <History className="h-4 w-4 text-[#0F294A]" />
          <h3 className="text-base font-bold text-slate-900">Riwayat Perubahan Nominal Iuran</h3>
        </div>

        {duesHistory.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500">
            Belum ada riwayat perubahan nominal iuran.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Waktu Perubahan</th>
                  <th className="py-3 px-4 text-right">Nominal Lama</th>
                  <th className="py-3 px-4 text-right">Nominal Baru</th>
                  <th className="py-3 px-4">Periode</th>
                  <th className="py-3 px-4">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {duesHistory.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-mono-num text-xs text-slate-600">
                      {formatDateTimeID(item.changedAt)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num text-slate-500">
                      {formatRupiah(item.previousNominal)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#15803D]">
                      {formatRupiah(item.newNominal)}
                    </td>
                    <td className="py-3 px-4 text-slate-700 capitalize">
                      {item.newFrequency} (tgl/hari ke-{item.newDueDay})
                    </td>
                    <td className="py-3 px-4 text-slate-700">{item.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Add / Edit Period Modal */}
      <Modal
        open={periodModalOpen}
        onClose={() => setPeriodModalOpen(false)}
        title={editingPeriod ? 'Edit Periode Iuran' : 'Buat Periode Iuran Baru'}
        subtitle="Tentukan label periode, nominal iuran, dan tanggal jatuh tempo."
      >
        <form onSubmit={handleSubmitPeriod} className="space-y-4">
          {!editingPeriod && (
            <div>
              <label htmlFor="p-mode" className="block text-sm font-medium text-slate-700">
                Jenis Periode
              </label>
              <select
                id="p-mode"
                value={periodMode}
                onChange={(e) => {
                  const next = e.target.value as BillingFrequency;
                  setPeriodMode(next);
                  if (next === 'bulanan') {
                    handleMonthChange(monthValue);
                  } else {
                    setCustomLabel('');
                  }
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
              >
                <option value="bulanan">Bulanan</option>
                <option value="mingguan">Mingguan</option>
              </select>
            </div>
          )}

          {!editingPeriod && periodMode === 'bulanan' && (
            <div>
              <label htmlFor="p-month" className="block text-sm font-medium text-slate-700">
                Pilih Bulan &amp; Tahun *
              </label>
              <input
                id="p-month"
                type="month"
                required
                value={monthValue}
                onChange={(e) => handleMonthChange(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="p-label" className="block text-sm font-medium text-slate-700">
              Nama Periode *
            </label>
            <input
              id="p-label"
              type="text"
              required
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              placeholder={
                periodMode === 'mingguan'
                  ? 'Contoh: Minggu 2 · Desember 2026'
                  : 'Contoh: Januari 2027'
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="p-nominal" className="block text-sm font-medium text-slate-700">
                Nominal Iuran (Rp) *
              </label>
              <input
                id="p-nominal"
                type="number"
                min={100}
                step={500}
                required
                value={periodNominal}
                onChange={(e) => setPeriodNominal(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="p-due" className="block text-sm font-medium text-slate-700">
                Tanggal Jatuh Tempo *
              </label>
              <input
                id="p-due"
                type="date"
                required
                value={periodDueDate}
                onChange={(e) => setPeriodDueDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>
          </div>

          {periodError && (
            <p className="text-sm font-medium text-rose-600" role="alert">
              {periodError}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setPeriodModalOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-[#16A34A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#15803D]"
            >
              {editingPeriod ? 'Simpan Perubahan' : 'Buat Periode'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
