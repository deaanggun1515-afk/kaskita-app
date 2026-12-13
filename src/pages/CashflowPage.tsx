import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Ban,
  Plus,
  Search,
} from 'lucide-react';
import { CashTransaction, CashTransactionType } from '../types';
import { ActionResult } from '../store/useKasKitaStore';
import { formatDateID, formatRupiah, getTodayISO } from '../utils/format';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

interface CashflowPageProps {
  financialSummary: {
    initialBalance: number;
    totalIncome: number;
    totalExpense: number;
    currentBalance: number;
  };
  cashTransactions: CashTransaction[];
  onAddCashTransaction: (input: {
    date: string;
    type: CashTransactionType;
    category: string;
    description: string;
    amount: number;
    receiptNote: string;
  }) => ActionResult;
  onCancelCashTransaction: (txId: string, reason: string) => ActionResult;
}

const INCOME_CATEGORIES = [
  'Dana Kegiatan',
  'Sumbangan',
  'Pemasukan Lainnya',
];

const EXPENSE_CATEGORIES = [
  'Pembelian Perlengkapan',
  'Biaya Kegiatan',
  'Konsumsi',
  'Pengeluaran Lainnya',
];

export const CashflowPage: React.FC<CashflowPageProps> = ({
  financialSummary,
  cashTransactions,
  onAddCashTransaction,
  onCancelCashTransaction,
}) => {
  const [typeFilter, setTypeFilter] = useState<'semua' | CashTransactionType>('semua');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal state for new transaction
  const [modalOpen, setModalOpen] = useState(false);
  const [txType, setTxType] = useState<CashTransactionType>('pemasukan');
  const [txDate, setTxDate] = useState(getTodayISO());
  const [txCategory, setTxCategory] = useState(INCOME_CATEGORIES[0]);
  const [txDescription, setTxDescription] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txReceipt, setTxReceipt] = useState('');
  const [formError, setFormError] = useState('');

  // Pending confirmation before commit
  const [pendingTx, setPendingTx] = useState<{
    date: string;
    type: CashTransactionType;
    category: string;
    description: string;
    amount: number;
    receiptNote: string;
  } | null>(null);

  // Cancel modal
  const [cancelTarget, setCancelTarget] = useState<CashTransaction | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState('');

  const openModalWithType = (type: CashTransactionType) => {
    setTxType(type);
    setTxDate(getTodayISO());
    setTxCategory(type === 'pemasukan' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
    setTxDescription('');
    setTxAmount('');
    setTxReceipt('');
    setFormError('');
    setModalOpen(true);
  };

  const handlePrepareTx = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const num = Math.round(Number(txAmount));
    if (!Number.isFinite(num) || num <= 0) {
      setFormError('Nominal transaksi harus lebih dari Rp0.');
      return;
    }
    if (!txDescription.trim()) {
      setFormError('Keterangan transaksi wajib diisi.');
      return;
    }
    setPendingTx({
      date: txDate,
      type: txType,
      category: txCategory,
      description: txDescription.trim(),
      amount: num,
      receiptNote: txReceipt.trim(),
    });
  };

  const handleConfirmTx = () => {
    if (!pendingTx) return;
    const res = onAddCashTransaction(pendingTx);
    if (!res.ok) {
      setFormError(res.error ?? 'Gagal menyimpan transaksi.');
      setPendingTx(null);
      return;
    }
    setPendingTx(null);
    setModalOpen(false);
  };

  const handleConfirmCancel = () => {
    if (!cancelTarget) return;
    const res = onCancelCashTransaction(cancelTarget.id, cancelReason);
    if (!res.ok) {
      setCancelError(res.error ?? 'Gagal membatalkan transaksi.');
      return;
    }
    setCancelTarget(null);
    setCancelReason('');
    setCancelError('');
  };

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cashTransactions
      .filter((t) => {
        const matchType = typeFilter === 'semua' || t.type === typeFilter;
        const matchQuery =
          !q ||
          t.description.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          t.id.toLowerCase().includes(q);
        return matchType && matchQuery;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [cashTransactions, typeFilter, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Header & Action Buttons */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Pemasukan dan Pengeluaran Kas</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Catat pemasukan non-iuran serta seluruh pengeluaran kas dengan bukti transaksi yang jelas.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openModalWithType('pemasukan')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#16A34A] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#15803D] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Catat Pemasukan
          </button>
          <button
            type="button"
            onClick={() => openModalWithType('pengeluaran')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#163A66] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Catat Pengeluaran
          </button>
        </div>
      </div>

      {/* Formula Summary Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Saldo Awal Kas</p>
          <p className="mt-1 font-mono-num text-lg font-bold text-slate-900">
            {formatRupiah(financialSummary.initialBalance)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Pemasukan (+)</p>
          <p className="mt-1 font-mono-num text-lg font-bold text-[#15803D]">
            {formatRupiah(financialSummary.totalIncome)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Pengeluaran (−)</p>
          <p className="mt-1 font-mono-num text-lg font-bold text-rose-700">
            {formatRupiah(financialSummary.totalExpense)}
          </p>
        </div>
        <div className="rounded-xl bg-[#0F294A] p-4 text-white">
          <p className="text-xs font-medium text-slate-300">Saldo Akhir Kas (=)</p>
          <p className="mt-1 font-mono-num text-lg font-bold">
            {formatRupiah(financialSummary.currentBalance)}
          </p>
        </div>
      </section>

      {/* Filter & Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start">
            {(
              [
                { key: 'semua', label: 'Semua' },
                { key: 'pemasukan', label: 'Pemasukan' },
                { key: 'pengeluaran', label: 'Pengeluaran' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setTypeFilter(tab.key)}
                className={`min-h-[34px] rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  typeFilter === tab.key
                    ? 'bg-white text-[#0F294A] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kategori atau keterangan..."
              className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-1.5 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
            />
          </div>
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500">
            Belum ada catatan pemasukan atau pengeluaran pada filter ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Jenis</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4">Keterangan</th>
                  <th className="py-3 px-4">Bukti / Referensi</th>
                  <th className="py-3 px-4 text-right">Nominal</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredTransactions.map((tx) => {
                  const isCanceled = tx.status === 'dibatalkan';
                  return (
                    <tr
                      key={tx.id}
                      className={`hover:bg-slate-50/80 ${isCanceled ? 'bg-slate-50 text-slate-400' : ''}`}
                    >
                      <td className="py-3 px-4 font-mono-num text-slate-600">
                        {formatDateID(tx.date)}
                      </td>
                      <td className="py-3 px-4">
                        {tx.type === 'pemasukan' ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#15803D] whitespace-nowrap">
                            <ArrowDownLeft className="h-4 w-4" />
                            Pemasukan
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-rose-700 whitespace-nowrap">
                            <ArrowUpRight className="h-4 w-4" />
                            Pengeluaran
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800">{tx.category}</td>
                      <td className="py-3 px-4 text-slate-700">
                        <span className={isCanceled ? 'line-through' : ''}>{tx.description}</span>
                        {isCanceled && (
                          <span className="ml-2 text-xs text-rose-600 font-medium">
                            (Dibatalkan)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500">
                        {tx.receiptNote || '-'}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono-num font-semibold ${
                          isCanceled
                            ? 'line-through text-slate-400'
                            : tx.type === 'pemasukan'
                              ? 'text-[#15803D]'
                              : 'text-rose-700'
                        }`}
                      >
                        {tx.type === 'pemasukan' ? '+' : '−'}
                        {formatRupiah(tx.amount)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {!isCanceled && !tx.linkedPaymentId ? (
                          <button
                            type="button"
                            onClick={() => {
                              setCancelTarget(tx);
                              setCancelReason('');
                              setCancelError('');
                            }}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                          >
                            <Ban className="h-3.5 w-3.5" />
                            Batalkan
                          </button>
                        ) : tx.linkedPaymentId ? (
                          <span className="text-xs text-slate-400">Dari Iuran</span>
                        ) : (
                          <span className="text-xs text-slate-400">Dibatalkan</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Add Transaction Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={txType === 'pemasukan' ? 'Catat Pemasukan Kas' : 'Catat Pengeluaran Kas'}
        subtitle="Untuk pembayaran iuran anggota rutin, gunakan menu Pembayaran agar status anggota ikut terbarui."
      >
        <form onSubmit={handlePrepareTx} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tx-type" className="block text-sm font-medium text-slate-700">
                Jenis Transaksi *
              </label>
              <select
                id="tx-type"
                value={txType}
                onChange={(e) => {
                  const next = e.target.value as CashTransactionType;
                  setTxType(next);
                  setTxCategory(
                    next === 'pemasukan' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]
                  );
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
              >
                <option value="pemasukan">Pemasukan</option>
                <option value="pengeluaran">Pengeluaran</option>
              </select>
            </div>

            <div>
              <label htmlFor="tx-date" className="block text-sm font-medium text-slate-700">
                Tanggal Transaksi *
              </label>
              <input
                id="tx-date"
                type="date"
                required
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tx-cat" className="block text-sm font-medium text-slate-700">
                Kategori *
              </label>
              <select
                id="tx-cat"
                value={txCategory}
                onChange={(e) => setTxCategory(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
              >
                {(txType === 'pemasukan' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="tx-amount" className="block text-sm font-medium text-slate-700">
                Nominal (Rp) *
              </label>
              <input
                id="tx-amount"
                type="number"
                min={1}
                required
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                placeholder="Contoh: 50000"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="tx-desc" className="block text-sm font-medium text-slate-700">
              Keterangan *
            </label>
            <input
              id="tx-desc"
              type="text"
              required
              value={txDescription}
              onChange={(e) => setTxDescription(e.target.value)}
              placeholder={
                txType === 'pemasukan'
                  ? 'Contoh: Sumbangan acara class meeting'
                  : 'Contoh: Pembelian spidol dan penghapus papan tulis'
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="tx-receipt" className="block text-sm font-medium text-slate-700">
              Bukti Transaksi / Nomor Nota (Opsional)
            </label>
            <input
              id="tx-receipt"
              type="text"
              value={txReceipt}
              onChange={(e) => setTxReceipt(e.target.value)}
              placeholder="Contoh: Nota Toko ATK #042 / Transfer BCA"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
            />
          </div>

          {formError && (
            <p className="text-sm font-medium text-rose-600" role="alert">
              {formError}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-[#16A34A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#15803D]"
            >
              Lanjutkan ke Konfirmasi
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirm Cash Transaction */}
      <ConfirmDialog
        open={Boolean(pendingTx)}
        onClose={() => setPendingTx(null)}
        onConfirm={handleConfirmTx}
        title="Konfirmasi Transaksi Kas"
        description={
          pendingTx?.type === 'pengeluaran'
            ? 'Pengeluaran ini akan langsung mengurangi saldo kas saat disimpan.'
            : 'Pemasukan ini akan langsung menambah saldo kas saat disimpan.'
        }
        confirmLabel="Konfirmasi & Simpan"
        variant="primary"
        details={
          pendingTx
            ? [
                {
                  label: 'Jenis',
                  value: pendingTx.type === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran',
                },
                { label: 'Kategori', value: pendingTx.category },
                { label: 'Tanggal', value: formatDateID(pendingTx.date) },
                { label: 'Nominal', value: formatRupiah(pendingTx.amount) },
                { label: 'Keterangan', value: pendingTx.description },
                { label: 'Bukti', value: pendingTx.receiptNote || '-' },
              ]
            : undefined
        }
      />

      {/* Cancel Cash Transaction */}
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        title="Batalkan Transaksi Kas"
        description="Transaksi yang dibatalkan tidak lagi dihitung dalam saldo kas, namun riwayat pembatalannya tetap disimpan."
        confirmLabel="Ya, Batalkan"
        variant="danger"
        details={
          cancelTarget
            ? [
                { label: 'ID Transaksi', value: cancelTarget.id },
                { label: 'Kategori', value: cancelTarget.category },
                { label: 'Nominal', value: formatRupiah(cancelTarget.amount) },
              ]
            : undefined
        }
      >
        <div className="space-y-2">
          <label htmlFor="cancel-tx-reason" className="block text-sm font-medium text-slate-700">
            Alasan Pembatalan
          </label>
          <input
            id="cancel-tx-reason"
            type="text"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Contoh: Salah pencatatan"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
          />
          {cancelError && <p className="text-sm text-rose-600">{cancelError}</p>}
        </div>
      </ConfirmDialog>
    </div>
  );
};
