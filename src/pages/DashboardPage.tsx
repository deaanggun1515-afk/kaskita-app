import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Users,
  Wallet,
} from 'lucide-react';
import {
  CashTransaction,
  DuesPeriod,
  Member,
  MemberPeriodSummary,
  MenuPage,
} from '../types';
import { formatDateID, formatRupiah, getMonthShortLabel } from '../utils/format';
import { DuesStatusText } from '../components/ui/StatusText';

interface DashboardPageProps {
  organizationName: string;
  treasurerName: string;
  financialSummary: {
    initialBalance: number;
    totalIncome: number;
    totalExpense: number;
    currentBalance: number;
  };
  members: Member[];
  periods: DuesPeriod[];
  cashTransactions: CashTransaction[];
  totalArrearsAllPeriods: number;
  getMemberPeriodSummaries: (periodId: string) => MemberPeriodSummary[];
  onNavigate: (page: MenuPage) => void;
  onQuickRecordPayment: (memberId?: string, periodId?: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  organizationName,
  treasurerName,
  financialSummary,
  members,
  periods,
  cashTransactions,
  totalArrearsAllPeriods,
  getMemberPeriodSummaries,
  onNavigate,
  onQuickRecordPayment,
}) => {
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>(periods[0]?.id ?? '');
  const activePeriod =
    periods.find((p) => p.id === selectedPeriodId) ?? periods[0] ?? null;

  const periodSummaries = useMemo(() => {
    if (!activePeriod) return [];
    return getMemberPeriodSummaries(activePeriod.id);
  }, [activePeriod, getMemberPeriodSummaries]);

  const activeMembersCount = useMemo(
    () => members.filter((m) => m.status === 'aktif').length,
    [members]
  );

  const paidMembersCount = useMemo(
    () => periodSummaries.filter((s) => s.status === 'Lunas').length,
    [periodSummaries]
  );

  const unpaidMembersCount = useMemo(
    () => periodSummaries.filter((s) => s.status !== 'Lunas').length,
    [periodSummaries]
  );

  // Monthly chart data (grouped by YYYY-MM from active cash transactions)
  const availableYears = useMemo(() => {
    const years = new Set<string>();
    const currentYear = String(new Date().getFullYear());
    years.add(currentYear);
    cashTransactions
      .filter((t) => t.status === 'aktif')
      .forEach((t) => {
        const y = t.date.slice(0, 4);
        if (/^\d{4}$/.test(y)) years.add(y);
      });
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [cashTransactions]);

  const [chartYear, setChartYear] = useState<string>(availableYears[0] ?? String(new Date().getFullYear()));
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  const monthlyChartData = useMemo(() => {
    const months = Array.from({ length: 12 }, (_, idx) => {
      const m = String(idx + 1).padStart(2, '0');
      const ym = `${chartYear}-${m}`;
      return {
        ym,
        label: getMonthShortLabel(ym).split(' ')[0],
        fullLabel: getMonthShortLabel(ym),
        income: 0,
        expense: 0,
      };
    });

    cashTransactions
      .filter((t) => t.status === 'aktif' && t.date.startsWith(`${chartYear}-`))
      .forEach((t) => {
        const monthIdx = parseInt(t.date.slice(5, 7), 10) - 1;
        if (monthIdx >= 0 && monthIdx < 12) {
          if (t.type === 'pemasukan') {
            months[monthIdx].income += t.amount;
          } else {
            months[monthIdx].expense += t.amount;
          }
        }
      });

    return months;
  }, [cashTransactions, chartYear]);

  const maxChartValue = useMemo(() => {
    const maxVal = Math.max(
      ...monthlyChartData.map((d) => Math.max(d.income, d.expense)),
      0
    );
    return maxVal > 0 ? maxVal : 100000;
  }, [monthlyChartData]);

  const hasAnyChartData = useMemo(
    () => monthlyChartData.some((d) => d.income > 0 || d.expense > 0),
    [monthlyChartData]
  );

  const hoveredMonthData = monthlyChartData.find((d) => d.ym === hoveredMonth) ?? null;

  return (
    <div className="space-y-6">
      {/* Context Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            {organizationName}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Bendahara: {treasurerName} · Saldo awal kas {formatRupiah(financialSummary.initialBalance)}
          </p>
        </div>
        {periods.length > 0 && (
          <div className="flex items-center gap-2.5">
            <label htmlFor="dashboard-period" className="text-sm font-medium text-slate-600 whitespace-nowrap">
              Periode Pantau:
            </label>
            <select
              id="dashboard-period"
              value={activePeriod?.id ?? ''}
              onChange={(e) => setSelectedPeriodId(e.target.value)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-[#0F294A] focus:outline-none"
            >
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Primary Financial KPI Row */}
      <section aria-label="Ringkasan keuangan" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Dominant Focal Card: Saldo Kas */}
        <div className="rounded-xl bg-[#0F294A] p-5 text-white">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-200">Total Saldo Kas Saat Ini</span>
            <Wallet className="h-5 w-5 text-emerald-400 shrink-0" />
          </div>
          <p className="mt-3 font-mono-num text-2xl sm:text-3xl font-bold tracking-tight">
            {formatRupiah(financialSummary.currentBalance)}
          </p>
          <p className="mt-2 text-xs text-slate-300">
            Saldo awal + pemasukan − pengeluaran
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">Total Pemasukan</span>
            <ArrowDownLeft className="h-5 w-5 text-[#16A34A] shrink-0" />
          </div>
          <p className="mt-3 font-mono-num text-2xl font-bold text-[#15803D]">
            {formatRupiah(financialSummary.totalIncome)}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Iuran rutin &amp; pemasukan kas lainnya
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">Total Pengeluaran</span>
            <ArrowUpRight className="h-5 w-5 text-rose-600 shrink-0" />
          </div>
          <p className="mt-3 font-mono-num text-2xl font-bold text-rose-700">
            {formatRupiah(financialSummary.totalExpense)}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Seluruh pengeluaran kas tercatat
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">Jumlah Tunggakan Iuran</span>
            <Bell className="h-5 w-5 text-amber-600 shrink-0" />
          </div>
          <p className="mt-3 font-mono-num text-2xl font-bold text-amber-700">
            {formatRupiah(totalArrearsAllPeriods)}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Kekurangan iuran anggota aktif
          </p>
        </div>
      </section>

      {/* Membership & Payment Status Strip */}
      <section aria-label="Ringkasan anggota" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-4">
          <div>
            <p className="text-sm font-medium text-slate-600">Jumlah Seluruh Anggota</p>
            <p className="mt-1 font-mono-num text-2xl font-bold text-slate-900">
              {members.length}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">{activeMembersCount} anggota aktif</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('members')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#0F294A] hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Users className="h-4 w-4" />
            Kelola
          </button>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-4">
          <div>
            <p className="text-sm font-medium text-slate-600">Sudah Membayar (Lunas)</p>
            <p className="mt-1 font-mono-num text-2xl font-bold text-[#15803D]">
              {paidMembersCount}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Periode {activePeriod?.label ?? '-'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('payments')}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#0F294A] hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Riwayat
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-4">
          <div>
            <p className="text-sm font-medium text-slate-600">Belum Lunas / Belum Bayar</p>
            <p className="mt-1 font-mono-num text-2xl font-bold text-rose-700">
              {unpaidMembersCount}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Periode {activePeriod?.label ?? '-'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('unpaid')}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#0F294A] hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Pantau
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* Monthly Income vs Expense Chart */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Grafik Pemasukan dan Pengeluaran Bulanan
            </h3>
            <p className="text-sm text-slate-500">
              Perbandingan arus kas masuk dan keluar sepanjang tahun {chartYear}
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#16A34A]" />
                Pemasukan
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="h-2.5 w-2.5 rounded-sm bg-rose-600" />
                Pengeluaran
              </span>
            </div>

            <select
              aria-label="Pilih tahun grafik"
              value={chartYear}
              onChange={(e) => setChartYear(e.target.value)}
              className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-[#0F294A] focus:outline-none"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        {hoveredMonthData ? (
          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-600 bg-slate-50 rounded-lg px-3.5 py-2 border border-slate-200">
            <span className="font-semibold text-slate-900">{hoveredMonthData.fullLabel}:</span>
            <span>
              Pemasukan:{' '}
              <strong className="font-mono-num text-[#15803D]">
                {formatRupiah(hoveredMonthData.income)}
              </strong>
            </span>
            <span>
              Pengeluaran:{' '}
              <strong className="font-mono-num text-rose-700">
                {formatRupiah(hoveredMonthData.expense)}
              </strong>
            </span>
            <span>
              Selisih:{' '}
              <strong className="font-mono-num text-[#0F294A]">
                {formatRupiah(hoveredMonthData.income - hoveredMonthData.expense)}
              </strong>
            </span>
          </div>
        ) : (
          <div className="mt-3 text-xs text-slate-500">
            Arahkan kursor atau ketuk batang bulan untuk melihat rincian nominal.
          </div>
        )}

        {!hasAnyChartData ? (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              Belum ada transaksi pemasukan atau pengeluaran pada tahun {chartYear}.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Grafik akan terisi otomatis saat Anda mencatat pembayaran iuran atau transaksi kas.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('cashflow')}
                className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Catat Pemasukan / Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => onQuickRecordPayment()}
                className="min-h-[40px] rounded-lg bg-[#16A34A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#15803D]"
              >
                Catat Pembayaran Iuran
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <div className="min-w-[640px]">
              <div className="grid grid-cols-12 gap-2 items-end h-56 pt-4 pb-2 border-b border-slate-200">
                {monthlyChartData.map((m) => {
                  const incHeight = Math.round((m.income / maxChartValue) * 100);
                  const expHeight = Math.round((m.expense / maxChartValue) * 100);
                  const isHovered = hoveredMonth === m.ym;

                  return (
                    <div
                      key={m.ym}
                      onMouseEnter={() => setHoveredMonth(m.ym)}
                      onMouseLeave={() => setHoveredMonth(null)}
                      onClick={() => setHoveredMonth(isHovered ? null : m.ym)}
                      className={`flex flex-col items-center justify-end h-full rounded-md px-1 transition-colors cursor-pointer ${
                        isHovered ? 'bg-slate-100' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-end justify-center gap-1 w-full h-44">
                        <div
                          className="w-3 sm:w-3.5 rounded-t bg-[#16A34A] transition-all"
                          style={{
                            height: m.income > 0 ? `${Math.max(4, incHeight)}%` : '2px',
                            opacity: m.income > 0 ? 1 : 0.15,
                          }}
                          title={`${m.fullLabel} Pemasukan: ${formatRupiah(m.income)}`}
                        />
                        <div
                          className="w-3 sm:w-3.5 rounded-t bg-rose-600 transition-all"
                          style={{
                            height: m.expense > 0 ? `${Math.max(4, expHeight)}%` : '2px',
                            opacity: m.expense > 0 ? 1 : 0.15,
                          }}
                          title={`${m.fullLabel} Pengeluaran: ${formatRupiah(m.expense)}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="grid grid-cols-12 gap-2 pt-2 text-center text-xs font-medium text-slate-600">
                {monthlyChartData.map((m) => (
                  <span key={m.ym}>{m.label}</span>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Member Payment Status Table (Exact Format from Prompt Section 5) */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Status Pembayaran Anggota ({activePeriod?.label ?? 'Belum ada periode'})
            </h3>
            <p className="text-xs text-slate-500">
              Jatuh tempo {formatDateID(activePeriod?.dueDate)} · Nominal wajib{' '}
              <span className="font-mono-num font-semibold text-slate-700">
                {formatRupiah(activePeriod?.nominal ?? 0)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('unpaid')}
            className="text-sm font-semibold text-[#0F294A] hover:underline whitespace-nowrap self-start sm:self-auto"
          >
            Lihat Rincian Tunggakan &amp; Pengingat
          </button>
        </div>

        {members.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              Belum ada data anggota yang terdaftar.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Tambahkan anggota kelas atau organisasi terlebih dahulu untuk mulai mencatat iuran.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('members')}
              className="mt-4 min-h-[40px] rounded-lg bg-[#0F294A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#163A66]"
            >
              Tambah Anggota Pertama
            </button>
          </div>
        ) : periodSummaries.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-slate-500">
            Semua anggota saat ini berstatus Tidak Aktif.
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
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {periodSummaries.slice(0, 10).map((item, idx) => (
                  <tr key={item.member.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono-num text-slate-500">{idx + 1}</td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {item.member.fullName}
                      <span className="ml-2 text-xs font-normal text-slate-500">
                        {item.member.division}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-semibold text-slate-900">
                      {formatRupiah(item.paidAmount)}
                    </td>
                    <td className="py-3 px-4 font-mono-num text-slate-600">
                      {formatDateID(item.lastPaymentDate)}
                    </td>
                    <td className="py-3 px-4 text-slate-700">{item.period.label}</td>
                    <td className="py-3 px-4">
                      <DuesStatusText status={item.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      {item.status !== 'Lunas' ? (
                        <button
                          type="button"
                          onClick={() => onQuickRecordPayment(item.member.id, item.period.id)}
                          className="text-xs font-semibold text-[#16A34A] hover:text-[#15803D] hover:underline whitespace-nowrap"
                        >
                          Bayar
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Selesai</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {periodSummaries.length > 10 && (
              <div className="border-t border-slate-100 bg-slate-50 px-5 py-3 text-right">
                <button
                  type="button"
                  onClick={() => onNavigate('unpaid')}
                  className="text-xs font-semibold text-[#0F294A] hover:underline"
                >
                  Lihat seluruh {periodSummaries.length} anggota
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
