import React, { useMemo, useState } from 'react';
import { Bell, Check, Copy, Search } from 'lucide-react';
import { DuesPeriod, MemberPeriodSummary } from '../types';
import { formatDateID, formatDateLongID, formatRupiah } from '../utils/format';
import { DuesStatusText } from '../components/ui/StatusText';
import { Modal } from '../components/ui/Modal';

interface UnpaidMembersPageProps {
  organizationName: string;
  treasurerName: string;
  periods: DuesPeriod[];
  getMemberPeriodSummaries: (periodId: string) => MemberPeriodSummary[];
  onQuickRecordPayment: (memberId: string, periodId: string) => void;
}

type StatusFilter =
  | 'semua_belum_lunas'
  | 'Belum Membayar'
  | 'Pembayaran Sebagian'
  | 'Terlambat'
  | 'Lunas'
  | 'semua';

export const UnpaidMembersPage: React.FC<UnpaidMembersPageProps> = ({
  organizationName,
  treasurerName,
  periods,
  getMemberPeriodSummaries,
  onQuickRecordPayment,
}) => {
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>(periods[0]?.id ?? '');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('semua_belum_lunas');
  const [searchQuery, setSearchQuery] = useState('');

  const [reminderTarget, setReminderTarget] = useState<MemberPeriodSummary | null>(null);
  const [bulkReminderOpen, setBulkReminderOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activePeriod =
    periods.find((p) => p.id === selectedPeriodId) ?? periods[0] ?? null;

  const allSummaries = useMemo(() => {
    if (!activePeriod) return [];
    return getMemberPeriodSummaries(activePeriod.id);
  }, [activePeriod, getMemberPeriodSummaries]);

  const filteredSummaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allSummaries.filter((s) => {
      const matchName =
        !q ||
        s.member.fullName.toLowerCase().includes(q) ||
        s.member.division.toLowerCase().includes(q);
      if (!matchName) return false;

      if (statusFilter === 'semua') return true;
      if (statusFilter === 'semua_belum_lunas') return s.status !== 'Lunas';
      return s.status === statusFilter;
    });
  }, [allSummaries, searchQuery, statusFilter]);

  const unpaidList = useMemo(
    () => allSummaries.filter((s) => s.remainingAmount > 0),
    [allSummaries]
  );

  const totalRemainingInPeriod = useMemo(
    () => unpaidList.reduce((acc, s) => acc + s.remainingAmount, 0),
    [unpaidList]
  );

  const buildSingleReminderMessage = (item: MemberPeriodSummary): string => {
    const statusNote =
      item.status === 'Pembayaran Sebagian'
        ? `Anda sudah membayar sebesar ${formatRupiah(item.paidAmount)}, sehingga sisa kekurangan iuran adalah *${formatRupiah(item.remainingAmount)}*.`
        : `Nominal iuran yang perlu dibayarkan adalah *${formatRupiah(item.remainingAmount)}*.`;

    return [
      `Halo ${item.member.fullName},`,
      '',
      `Semoga selalu dalam keadaan baik. Izin mengingatkan terkait pembayaran iuran kas *${organizationName}* untuk periode *${item.period.label}*.`,
      '',
      statusNote,
      `Batas waktu / jatuh tempo: ${formatDateLongID(item.period.dueDate)}.`,
      '',
      'Pembayaran dapat diserahkan langsung atau dikirimkan kepada bendahara, lalu mohon konfirmasi setelah melakukan pembayaran. Terima kasih atas perhatian dan kerja samanya.',
      '',
      `Salam,`,
      `${treasurerName} (Bendahara ${organizationName})`,
    ].join('\n');
  };

  const buildBulkReminderMessage = (): string => {
    if (!activePeriod || unpaidList.length === 0) return '';
    const lines = unpaidList.map(
      (item, idx) =>
        `${idx + 1}. ${item.member.fullName} — Kurang ${formatRupiah(item.remainingAmount)} (${item.status})`
    );
    return [
      `Assalamu'alaikum / Salam sejahtera rekan-rekan *${organizationName}*,`,
      '',
      `Berikut pengingat iuran kas periode *${activePeriod.label}* (jatuh tempo ${formatDateLongID(activePeriod.dueDate)}):`,
      '',
      ...lines,
      '',
      `Bagi anggota yang namanya tercantum di atas, mohon kesediaannya untuk melunasi iuran kas sesuai nominal kekurangan. Terima kasih banyak.`,
      '',
      `Hormat kami,`,
      `${treasurerName} (Bendahara)`,
    ].join('\n');
  };

  const handleCopyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Fallback textarea selection if clipboard permission denied
      const el = document.createElement('textarea');
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Bulk Reminder CTA */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Pelacakan Anggota Belum Membayar &amp; Pengingat
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {unpaidList.length} anggota belum lunas pada periode {activePeriod?.label ?? '-'} · Total kekurangan{' '}
            <strong className="font-mono-num text-rose-700">
              {formatRupiah(totalRemainingInPeriod)}
            </strong>
          </p>
        </div>

        <button
          type="button"
          disabled={unpaidList.length === 0}
          onClick={() => setBulkReminderOpen(true)}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#163A66] disabled:cursor-not-allowed disabled:bg-slate-300 whitespace-nowrap shrink-0"
        >
          <Bell className="h-4 w-4" />
          Buat Pengingat Massal
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama anggota atau kelas..."
            className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter periode iuran"
          value={activePeriod?.id ?? ''}
          onChange={(e) => setSelectedPeriodId(e.target.value)}
          className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
        >
          {periods.map((p) => (
            <option key={p.id} value={p.id}>
              Periode: {p.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter status pembayaran"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
          className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
        >
          <option value="semua_belum_lunas">Belum Lunas (Semua Tunggakan)</option>
          <option value="Belum Membayar">Belum Membayar</option>
          <option value="Pembayaran Sebagian">Pembayaran Sebagian</option>
          <option value="Terlambat">Terlambat</option>
          <option value="Lunas">Lunas</option>
          <option value="semua">Tampilkan Semua Status</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {allSummaries.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            Belum ada anggota aktif yang terdaftar.
          </div>
        ) : filteredSummaries.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            Tidak ada anggota pada kategori filter yang dipilih.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nama Anggota</th>
                  <th className="py-3 px-4">Periode</th>
                  <th className="py-3 px-4 text-right">Iuran Wajib</th>
                  <th className="py-3 px-4 text-right">Sudah Dibayar</th>
                  <th className="py-3 px-4 text-right">Kekurangan</th>
                  <th className="py-3 px-4">Jatuh Tempo</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredSummaries.map((item) => (
                  <tr key={item.member.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{item.member.fullName}</p>
                      <p className="text-xs text-slate-500">{item.member.division}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{item.period.label}</td>
                    <td className="py-3 px-4 text-right font-mono-num text-slate-700">
                      {formatRupiah(item.requiredAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num text-[#15803D]">
                      {formatRupiah(item.paidAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-bold text-rose-700">
                      {formatRupiah(item.remainingAmount)}
                    </td>
                    <td className="py-3 px-4 font-mono-num text-slate-600">
                      {formatDateID(item.period.dueDate)}
                    </td>
                    <td className="py-3 px-4">
                      <DuesStatusText status={item.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      {item.remainingAmount > 0 ? (
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setReminderTarget(item)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                          >
                            <Bell className="h-3.5 w-3.5 text-amber-600" />
                            Pengingat
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuickRecordPayment(item.member.id, item.period.id)}
                            className="inline-flex min-h-[34px] items-center rounded-md bg-[#16A34A] px-3 py-1 text-xs font-semibold text-white hover:bg-[#15803D] whitespace-nowrap"
                          >
                            Catat Bayar
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Tidak ada tunggakan</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Individual Reminder Modal */}
      <Modal
        open={Boolean(reminderTarget)}
        onClose={() => setReminderTarget(null)}
        title="Pesan Pengingat Pembayaran"
        subtitle={
          reminderTarget
            ? `Untuk ${reminderTarget.member.fullName} · Kekurangan ${formatRupiah(reminderTarget.remainingAmount)}`
            : undefined
        }
      >
        {reminderTarget && (
          <div className="space-y-4">
            <textarea
              readOnly
              rows={11}
              value={buildSingleReminderMessage(reminderTarget)}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-800 focus:outline-none"
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                Salin pesan di atas lalu kirimkan melalui WhatsApp atau grup kelas.
              </span>
              <button
                type="button"
                onClick={() =>
                  handleCopyText(buildSingleReminderMessage(reminderTarget), 'single')
                }
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#16A34A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#15803D] whitespace-nowrap shrink-0"
              >
                {copiedId === 'single' ? (
                  <>
                    <Check className="h-4 w-4" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Salin Pesan
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Bulk Reminder Modal */}
      <Modal
        open={bulkReminderOpen}
        onClose={() => setBulkReminderOpen(false)}
        title="Pengingat Pembayaran Massal"
        subtitle={`Daftar ${unpaidList.length} anggota yang belum lunas pada periode ${activePeriod?.label ?? ''}`}
      >
        <div className="space-y-4">
          <textarea
            readOnly
            rows={12}
            value={buildBulkReminderMessage()}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-800 focus:outline-none"
          />
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setBulkReminderOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={() => handleCopyText(buildBulkReminderMessage(), 'bulk')}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#16A34A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#15803D]"
            >
              {copiedId === 'bulk' ? (
                <>
                  <Check className="h-4 w-4" />
                  Tersalin
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Salin Pengingat Massal
                </>
              )}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
