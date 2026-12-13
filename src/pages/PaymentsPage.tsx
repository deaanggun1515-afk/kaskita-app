import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Edit2,
  Eye,
  History,
  Receipt,
  Search,
} from 'lucide-react';
import {
  DuesPeriod,
  Member,
  MemberPeriodSummary,
  Payment,
} from '../types';
import { ActionResult } from '../store/useKasKitaStore';
import {
  formatDateID,
  formatDateTimeID,
  formatRupiah,
  getTodayISO,
} from '../utils/format';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { DuesStatusText } from '../components/ui/StatusText';

interface PaymentsPageProps {
  organizationName: string;
  treasurerName: string;
  members: Member[];
  periods: DuesPeriod[];
  payments: Payment[];
  getMemberPeriodSummaries: (periodId: string) => MemberPeriodSummary[];
  prefillSelection?: { memberId?: string; periodId?: string } | null;
  onClearPrefill?: () => void;
  onAddPayment: (input: {
    memberId: string;
    periodId: string;
    amount: number;
    paymentDate: string;
    note: string;
  }) => ActionResult;
  onEditPayment: (
    paymentId: string,
    input: { amount: number; paymentDate: string; note: string; reason: string }
  ) => ActionResult;
  onCancelPayment: (paymentId: string, reason: string) => ActionResult;
}

export const PaymentsPage: React.FC<PaymentsPageProps> = ({
  organizationName,
  treasurerName,
  members,
  periods,
  payments,
  getMemberPeriodSummaries,
  prefillSelection,
  onClearPrefill,
  onAddPayment,
  onEditPayment,
  onCancelPayment,
}) => {
  const activeMembers = useMemo(
    () => members.filter((m) => m.status === 'aktif'),
    [members]
  );

  // Payment creation form state
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>(periods[0]?.id ?? '');
  const [selectedMemberId, setSelectedMemberId] = useState<string>(activeMembers[0]?.id ?? '');
  const [amountInput, setAmountInput] = useState<string>('');
  const [paymentDate, setPaymentDate] = useState<string>(getTodayISO());
  const [note, setNote] = useState<string>('');
  const [formError, setFormError] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');

  // Confirm modal before committing payment
  const [pendingConfirm, setPendingConfirm] = useState<{
    memberName: string;
    periodLabel: string;
    amount: number;
    remainingAfter: number;
    paymentDate: string;
    note: string;
  } | null>(null);

  // View tab: 'transactions' | 'rekap'
  const [activeTab, setActiveTab] = useState<'transactions' | 'rekap'>('transactions');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPeriodId, setFilterPeriodId] = useState<string>('semua');

  // Receipt / detail modal
  const [detailPayment, setDetailPayment] = useState<Payment | null>(null);

  // Edit payment modal
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editReason, setEditReason] = useState('');
  const [editError, setEditError] = useState('');

  // Cancel payment confirm modal
  const [cancelTarget, setCancelTarget] = useState<Payment | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Apply prefill when coming from Dashboard / Unpaid page
  useEffect(() => {
    if (!prefillSelection) return;
    if (prefillSelection.periodId) {
      setSelectedPeriodId(prefillSelection.periodId);
    }
    if (prefillSelection.memberId) {
      setSelectedMemberId(prefillSelection.memberId);
    }
    onClearPrefill?.();
  }, [prefillSelection, onClearPrefill]);

  // Keep selectedMemberId valid
  useEffect(() => {
    if (!selectedMemberId && activeMembers.length > 0) {
      setSelectedMemberId(activeMembers[0].id);
    }
  }, [activeMembers, selectedMemberId]);

  useEffect(() => {
    if (!selectedPeriodId && periods.length > 0) {
      setSelectedPeriodId(periods[0].id);
    }
  }, [periods, selectedPeriodId]);

  const currentPeriod = useMemo(
    () => periods.find((p) => p.id === selectedPeriodId) ?? periods[0] ?? null,
    [periods, selectedPeriodId]
  );

  const selectedMemberSummary = useMemo(() => {
    if (!currentPeriod || !selectedMemberId) return null;
    return (
      getMemberPeriodSummaries(currentPeriod.id).find(
        (s) => s.member.id === selectedMemberId
      ) ?? null
    );
  }, [currentPeriod, selectedMemberId, getMemberPeriodSummaries]);

  // Auto-suggest remaining balance when member or period changes
  useEffect(() => {
    if (selectedMemberSummary) {
      setAmountInput(
        selectedMemberSummary.remainingAmount > 0
          ? String(selectedMemberSummary.remainingAmount)
          : ''
      );
    }
  }, [selectedMemberId, selectedPeriodId, selectedMemberSummary?.remainingAmount]);

  const handlePreparePayment = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSuccessMsg('');

    if (!currentPeriod) {
      setFormError('Buat periode iuran terlebih dahulu di menu Iuran Rutin.');
      return;
    }
    const member = activeMembers.find((m) => m.id === selectedMemberId);
    if (!member) {
      setFormError('Pilih anggota aktif terlebih dahulu.');
      return;
    }

    const numericAmount = Math.round(Number(amountInput));
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError('Nominal pembayaran harus lebih dari Rp0.');
      return;
    }
    if (!paymentDate) {
      setFormError('Tanggal pembayaran wajib diisi.');
      return;
    }

    const remaining = selectedMemberSummary?.remainingAmount ?? currentPeriod.nominal;
    if (remaining <= 0) {
      setFormError(
        `${member.fullName} sudah melunasi iuran periode ${currentPeriod.label}. Pembayaran ganda dicegah.`
      );
      return;
    }
    if (numericAmount > remaining) {
      setFormError(
        `Nominal melebihi sisa kekurangan (${formatRupiah(remaining)}).`
      );
      return;
    }

    setPendingConfirm({
      memberName: member.fullName,
      periodLabel: currentPeriod.label,
      amount: numericAmount,
      remainingAfter: Math.max(0, remaining - numericAmount),
      paymentDate,
      note: note.trim(),
    });
  };

  const handleConfirmSavePayment = () => {
    if (!pendingConfirm || !currentPeriod) return;
    const res = onAddPayment({
      memberId: selectedMemberId,
      periodId: currentPeriod.id,
      amount: pendingConfirm.amount,
      paymentDate: pendingConfirm.paymentDate,
      note: pendingConfirm.note,
    });

    if (!res.ok) {
      setFormError(res.error ?? 'Gagal menyimpan pembayaran.');
      setPendingConfirm(null);
      return;
    }

    setSuccessMsg(
      `Pembayaran ${pendingConfirm.memberName} sebesar ${formatRupiah(pendingConfirm.amount)} berhasil dicatat.`
    );
    setNote('');
    setPendingConfirm(null);
  };

  const openEditModal = (pay: Payment) => {
    setEditingPayment(pay);
    setEditAmount(String(pay.amount));
    setEditDate(pay.paymentDate);
    setEditNote(pay.note);
    setEditReason('');
    setEditError('');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPayment) return;
    setEditError('');
    const res = onEditPayment(editingPayment.id, {
      amount: Number(editAmount),
      paymentDate: editDate,
      note: editNote,
      reason: editReason,
    });
    if (!res.ok) {
      setEditError(res.error ?? 'Gagal mengubah pembayaran.');
      return;
    }
    setEditingPayment(null);
  };

  const handleConfirmCancel = () => {
    if (!cancelTarget) return;
    onCancelPayment(cancelTarget.id, cancelReason);
    setCancelTarget(null);
    setCancelReason('');
  };

  const filteredPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return payments.filter((p) => {
      const matchPeriod = filterPeriodId === 'semua' || p.periodId === filterPeriodId;
      const matchQuery =
        !q ||
        p.memberName.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.periodLabel.toLowerCase().includes(q);
      return matchPeriod && matchQuery;
    });
  }, [payments, filterPeriodId, searchQuery]);

  const rekapPeriodId = filterPeriodId === 'semua' ? (periods[0]?.id ?? '') : filterPeriodId;
  const rekapSummaries = useMemo(() => {
    if (!rekapPeriodId) return [];
    const q = searchQuery.trim().toLowerCase();
    return getMemberPeriodSummaries(rekapPeriodId).filter(
      (s) => !q || s.member.fullName.toLowerCase().includes(q)
    );
  }, [rekapPeriodId, getMemberPeriodSummaries, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Payment Recording Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-lg font-bold text-slate-900">Catat Pembayaran Iuran Anggota</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Saldo kas dan status anggota hanya diperbarui setelah transaksi dikonfirmasi. Pembayaran ganda pada periode yang sudah lunas dicegah otomatis.
          </p>
        </div>

        {activeMembers.length === 0 ? (
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
            Belum ada anggota aktif. Silakan tambahkan anggota terlebih dahulu pada menu{' '}
            <strong className="text-slate-900">Data Anggota</strong>.
          </div>
        ) : (
          <form onSubmit={handlePreparePayment} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="pay-period" className="block text-sm font-medium text-slate-700">
                  Periode Iuran *
                </label>
                <select
                  id="pay-period"
                  value={selectedPeriodId}
                  onChange={(e) => setSelectedPeriodId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
                >
                  {periods.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label} — Wajib {formatRupiah(p.nominal)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="pay-member" className="block text-sm font-medium text-slate-700">
                  Nama Anggota *
                </label>
                <select
                  id="pay-member"
                  value={selectedMemberId}
                  onChange={(e) => setSelectedMemberId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
                >
                  {activeMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.memberNumber} — {m.fullName} ({m.division})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedMemberSummary && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                <div className="flex flex-wrap items-center gap-4">
                  <span>
                    Status:{' '}
                    <strong className="text-slate-900">{selectedMemberSummary.status}</strong>
                  </span>
                  <span>
                    Sudah Dibayar:{' '}
                    <strong className="font-mono-num text-[#15803D]">
                      {formatRupiah(selectedMemberSummary.paidAmount)}
                    </strong>
                  </span>
                  <span>
                    Sisa Kekurangan:{' '}
                    <strong className="font-mono-num text-rose-700">
                      {formatRupiah(selectedMemberSummary.remainingAmount)}
                    </strong>
                  </span>
                </div>
                {selectedMemberSummary.remainingAmount > 0 && (
                  <button
                    type="button"
                    onClick={() => setAmountInput(String(selectedMemberSummary.remainingAmount))}
                    className="text-xs font-semibold text-[#0F294A] hover:underline"
                  >
                    Isi Lunas ({formatRupiah(selectedMemberSummary.remainingAmount)})
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label htmlFor="pay-amount" className="block text-sm font-medium text-slate-700">
                  Nominal Pembayaran (Rp) *
                </label>
                <input
                  id="pay-amount"
                  type="number"
                  min={1}
                  required
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="Contoh: 20000"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono-num text-slate-900 focus:border-[#0F294A] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="pay-date" className="block text-sm font-medium text-slate-700">
                  Tanggal Pembayaran *
                </label>
                <input
                  id="pay-date"
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono-num text-slate-900 focus:border-[#0F294A] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="pay-note" className="block text-sm font-medium text-slate-700">
                  Keterangan Tambahan (Opsional)
                </label>
                <input
                  id="pay-note"
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: Tunai / Transfer QRIS"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
                />
              </div>
            </div>

            {formError && (
              <p className="text-sm font-medium text-rose-600" role="alert">
                {formError}
              </p>
            )}
            {successMsg && (
              <p className="inline-flex items-center gap-1.5 text-sm font-medium text-[#15803D]" role="status">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {successMsg}
              </p>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={selectedMemberSummary?.remainingAmount === 0}
                className="min-h-[42px] rounded-lg bg-[#16A34A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#15803D] disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                Lanjutkan ke Konfirmasi
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Tabs & Filters */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start">
            <button
              type="button"
              onClick={() => setActiveTab('transactions')}
              className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'transactions'
                  ? 'bg-white text-[#0F294A] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Riwayat Transaksi ({payments.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('rekap')}
              className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'rekap'
                  ? 'bg-white text-[#0F294A] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tabel Rekap Anggota
            </button>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari anggota atau ID transaksi..."
                className="min-h-[38px] w-full sm:w-60 rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-1.5 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter periode"
              value={filterPeriodId}
              onChange={(e) => setFilterPeriodId(e.target.value)}
              className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
            >
              <option value="semua">
                {activeTab === 'rekap' ? 'Periode Terbaru' : 'Semua Periode'}
              </option>
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {activeTab === 'transactions' ? (
          filteredPayments.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              Belum ada transaksi pembayaran yang tercatat.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">ID Transaksi</th>
                    <th className="py-3 px-4">Nama Anggota</th>
                    <th className="py-3 px-4">Periode</th>
                    <th className="py-3 px-4 text-right">Nominal</th>
                    <th className="py-3 px-4">Tanggal Bayar</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredPayments.map((pay) => (
                    <tr
                      key={pay.id}
                      className={`hover:bg-slate-50/80 ${
                        pay.status === 'dibatalkan' ? 'bg-slate-50/70 text-slate-400' : ''
                      }`}
                    >
                      <td className="py-3 px-4 font-mono-num text-xs text-slate-600">
                        {pay.id}
                        {pay.editHistory.length > 0 && (
                          <span className="ml-1.5 text-[11px] text-amber-700 font-medium">
                            (diedit {pay.editHistory.length}x)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900">
                        <span className={pay.status === 'dibatalkan' ? 'line-through text-slate-400' : ''}>
                          {pay.memberName}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{pay.periodLabel}</td>
                      <td className="py-3 px-4 text-right font-mono-num font-semibold">
                        <span className={pay.status === 'dibatalkan' ? 'line-through text-slate-400' : 'text-[#15803D]'}>
                          {formatRupiah(pay.amount)}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono-num text-slate-600">
                        {formatDateID(pay.paymentDate)}
                      </td>
                      <td className="py-3 px-4">
                        {pay.status === 'berhasil' ? (
                          <span className="font-semibold text-[#15803D]">Tercatat</span>
                        ) : (
                          <span className="font-semibold text-rose-600">Dibatalkan</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailPayment(pay)}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Bukti
                          </button>
                          {pay.status === 'berhasil' && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(pay)}
                                className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setCancelTarget(pay);
                                  setCancelReason('');
                                }}
                                className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                              >
                                <Ban className="h-3.5 w-3.5" />
                                Batalkan
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : rekapSummaries.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            Tidak ada data anggota aktif pada periode ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 w-14">No.</th>
                  <th className="py-3 px-4">Nama Anggota</th>
                  <th className="py-3 px-4 text-right">Nominal</th>
                  <th className="py-3 px-4">Tanggal Pembayaran</th>
                  <th className="py-3 px-4">Periode</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {rekapSummaries.map((item, idx) => (
                  <tr key={item.member.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-mono-num text-slate-500">{idx + 1}</td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {item.member.fullName}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-semibold text-slate-900">
                      {formatRupiah(item.paidAmount)}
                    </td>
                    <td className="py-3 px-4 font-mono-num text-slate-600">
                      {formatDateID(item.lastPaymentDate)}
                    </td>
                    <td className="py-3 px-4 text-slate-700">{item.period.label}</td>
                    <td className="py-3 px-4">
                      <DuesStatusText
                        status={
                          item.status === 'Pembayaran Sebagian'
                            ? 'Sebagian'
                            : item.status
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Payment Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        onClose={() => setPendingConfirm(null)}
        onConfirm={handleConfirmSavePayment}
        title="Konfirmasi Pembayaran Iuran"
        description="Periksa rincian di bawah ini sebelum menyimpan. Saldo kas dan status anggota akan diperbarui secara otomatis."
        confirmLabel="Konfirmasi & Simpan"
        variant="primary"
        details={
          pendingConfirm
            ? [
                { label: 'Nama Anggota', value: pendingConfirm.memberName },
                { label: 'Periode Iuran', value: pendingConfirm.periodLabel },
                { label: 'Nominal Diterima', value: formatRupiah(pendingConfirm.amount) },
                { label: 'Tanggal Pembayaran', value: formatDateID(pendingConfirm.paymentDate) },
                {
                  label: 'Sisa Tagihan Setelah Bayar',
                  value: formatRupiah(pendingConfirm.remainingAfter),
                },
                { label: 'Keterangan', value: pendingConfirm.note || '-' },
              ]
            : undefined
        }
      />

      {/* Receipt / Detail Modal */}
      <Modal
        open={Boolean(detailPayment)}
        onClose={() => setDetailPayment(null)}
        title="Bukti & Detail Transaksi Pembayaran"
        subtitle={detailPayment ? `ID Transaksi: ${detailPayment.id}` : undefined}
      >
        {detailPayment && (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <div className="flex items-center gap-2 font-bold text-[#0F294A]">
                  <Receipt className="h-4 w-4" />
                  <span>{organizationName}</span>
                </div>
                <span
                  className={`font-semibold ${
                    detailPayment.status === 'berhasil' ? 'text-[#15803D]' : 'text-rose-600'
                  }`}
                >
                  {detailPayment.status === 'berhasil' ? 'Sah / Tercatat' : 'Dibatalkan'}
                </span>
              </div>

              <div className="flex justify-between py-1">
                <span className="text-slate-500">Nama Anggota</span>
                <span className="font-semibold text-slate-900">{detailPayment.memberName}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Periode Iuran</span>
                <span className="font-medium text-slate-900">{detailPayment.periodLabel}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Nominal Pembayaran</span>
                <span className="font-mono-num font-bold text-[#15803D]">
                  {formatRupiah(detailPayment.amount)}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Tanggal Pembayaran</span>
                <span className="font-mono-num text-slate-900">
                  {formatDateID(detailPayment.paymentDate)}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Keterangan</span>
                <span className="text-slate-900 text-right">{detailPayment.note || '-'}</span>
              </div>
              <div className="flex justify-between py-1 border-t border-slate-200 pt-2 text-xs text-slate-500">
                <span>Dicatat oleh Bendahara ({treasurerName})</span>
                <span className="font-mono-num">{formatDateTimeID(detailPayment.createdAt)}</span>
              </div>
              {detailPayment.cancelReason && (
                <div className="rounded bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  Alasan Pembatalan: {detailPayment.cancelReason}
                </div>
              )}
            </div>

            {detailPayment.editHistory.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <History className="h-3.5 w-3.5" />
                  Riwayat Perubahan Transaksi
                </div>
                <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 text-xs">
                  {detailPayment.editHistory.map((log, i) => (
                    <div key={i} className="p-3 space-y-1">
                      <div className="flex justify-between text-slate-500">
                        <span className="font-mono-num">{formatDateTimeID(log.editedAt)}</span>
                        <span>Alasan: {log.reason}</span>
                      </div>
                      <p className="text-slate-800">
                        Nominal:{' '}
                        <span className="font-mono-num">{formatRupiah(log.previousAmount)}</span>{' '}
                        &rarr;{' '}
                        <strong className="font-mono-num">{formatRupiah(log.newAmount)}</strong> ·
                        Tanggal: {formatDateID(log.previousDate)} &rarr;{' '}
                        {formatDateID(log.newDate)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Edit Payment Modal */}
      <Modal
        open={Boolean(editingPayment)}
        onClose={() => setEditingPayment(null)}
        title="Edit Transaksi Pembayaran"
        subtitle={
          editingPayment
            ? `${editingPayment.memberName} · ${editingPayment.periodLabel}`
            : undefined
        }
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ep-amount" className="block text-sm font-medium text-slate-700">
                Nominal Baru (Rp) *
              </label>
              <input
                id="ep-amount"
                type="number"
                min={1}
                required
                value={editAmount}
                onChange={(e) => setEditAmount(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="ep-date" className="block text-sm font-medium text-slate-700">
                Tanggal Pembayaran *
              </label>
              <input
                id="ep-date"
                type="date"
                required
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ep-note" className="block text-sm font-medium text-slate-700">
              Keterangan
            </label>
            <input
              id="ep-note"
              type="text"
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="ep-reason" className="block text-sm font-medium text-slate-700">
              Alasan Perubahan (Wajib untuk Audit) *
            </label>
            <input
              id="ep-reason"
              type="text"
              required
              value={editReason}
              onChange={(e) => setEditReason(e.target.value)}
              placeholder="Contoh: Koreksi salah ketik nominal"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
            />
          </div>

          {editError && (
            <p className="text-sm font-medium text-rose-600" role="alert">
              {editError}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setEditingPayment(null)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-[#0F294A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#163A66]"
            >
              Simpan Koreksi
            </button>
          </div>
        </form>
      </Modal>

      {/* Cancel Payment Confirmation */}
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        title="Batalkan Transaksi Pembayaran"
        description="Pembatalan akan mengurangi total pemasukan kas dan memperbarui status pembayaran anggota, sementara riwayat pembatalan tetap tersimpan."
        confirmLabel="Ya, Batalkan Transaksi"
        variant="danger"
        details={
          cancelTarget
            ? [
                { label: 'ID Transaksi', value: cancelTarget.id },
                { label: 'Anggota', value: cancelTarget.memberName },
                { label: 'Periode', value: cancelTarget.periodLabel },
                { label: 'Nominal', value: formatRupiah(cancelTarget.amount) },
              ]
            : undefined
        }
      >
        <div>
          <label htmlFor="cancel-reason" className="block text-sm font-medium text-slate-700">
            Alasan Pembatalan
          </label>
          <input
            id="cancel-reason"
            type="text"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Contoh: Pencatatan ganda / batal bayar"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
          />
        </div>
      </ConfirmDialog>
    </div>
  );
};
