import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText, Printer } from 'lucide-react';
import {
  CashTransaction,
  DuesPeriod,
  MemberPeriodSummary,
  Payment,
} from '../types';
import { formatDateID, formatRupiah } from '../utils/format';
import {
  downloadCSV,
  downloadExcel,
  downloadPDF,
  ExportColumn,
  ExportSummaryItem,
} from '../utils/exportReports';

type ReportTab = 'saldo' | 'pemasukan' | 'pengeluaran' | 'pembayaran_iuran' | 'tunggakan';

interface ReportsPageProps {
  organizationName: string;
  treasurerName: string;
  initialBalance: number;
  cashTransactions: CashTransaction[];
  payments: Payment[];
  periods: DuesPeriod[];
  getMemberPeriodSummaries: (periodId: string) => MemberPeriodSummary[];
}

const MONTHS = [
  { val: '01', label: 'Januari' },
  { val: '02', label: 'Februari' },
  { val: '03', label: 'Maret' },
  { val: '04', label: 'April' },
  { val: '05', label: 'Mei' },
  { val: '06', label: 'Juni' },
  { val: '07', label: 'Juli' },
  { val: '08', label: 'Agustus' },
  { val: '09', label: 'September' },
  { val: '10', label: 'Oktober' },
  { val: '11', label: 'November' },
  { val: '12', label: 'Desember' },
];

export const ReportsPage: React.FC<ReportsPageProps> = ({
  organizationName,
  treasurerName,
  initialBalance,
  cashTransactions,
  payments,
  periods,
  getMemberPeriodSummaries,
}) => {
  const [activeTab, setActiveTab] = useState<ReportTab>('saldo');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [monthFilter, setMonthFilter] = useState('semua');
  const [yearFilter, setYearFilter] = useState('semua');
  const [txTypeFilter, setTxTypeFilter] = useState<'semua' | 'pemasukan' | 'pengeluaran'>('semua');
  const [periodFilter, setPeriodFilter] = useState<string>(periods[0]?.id ?? '');

  const availableYears = useMemo(() => {
    const yrs = new Set<string>();
    yrs.add(String(new Date().getFullYear()));
    cashTransactions.forEach((t) => yrs.add(t.date.slice(0, 4)));
    payments.forEach((p) => yrs.add(p.paymentDate.slice(0, 4)));
    return Array.from(yrs)
      .filter((y) => /^\d{4}$/.test(y))
      .sort((a, b) => b.localeCompare(a));
  }, [cashTransactions, payments]);

  const matchesDateFilters = (isoDate: string) => {
    if (dateFrom && isoDate < dateFrom) return false;
    if (dateTo && isoDate > dateTo) return false;
    if (yearFilter !== 'semua' && !isoDate.startsWith(`${yearFilter}-`)) return false;
    if (monthFilter !== 'semua' && isoDate.slice(5, 7) !== monthFilter) return false;
    return true;
  };

  // Filtered cash transactions
  const filteredCash = useMemo(() => {
    return cashTransactions
      .filter((t) => {
        if (t.status !== 'aktif') return false;
        if (!matchesDateFilters(t.date)) return false;
        if (activeTab === 'pemasukan' && t.type !== 'pemasukan') return false;
        if (activeTab === 'pengeluaran' && t.type !== 'pengeluaran') return false;
        if (activeTab === 'saldo' && txTypeFilter !== 'semua' && t.type !== txTypeFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [cashTransactions, dateFrom, dateTo, monthFilter, yearFilter, activeTab, txTypeFilter]);

  const cashTotals = useMemo(() => {
    const income = filteredCash
      .filter((t) => t.type === 'pemasukan')
      .reduce((s, t) => s + t.amount, 0);
    const expense = filteredCash
      .filter((t) => t.type === 'pengeluaran')
      .reduce((s, t) => s + t.amount, 0);
    return {
      income,
      expense,
      netBalance: initialBalance + income - expense,
    };
  }, [filteredCash, initialBalance]);

  // Filtered dues payments
  const filteredPayments = useMemo(() => {
    return payments
      .filter((p) => {
        if (p.status !== 'berhasil') return false;
        if (!matchesDateFilters(p.paymentDate)) return false;
        if (periodFilter && periodFilter !== 'semua' && p.periodId !== periodFilter) return false;
        return true;
      })
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
  }, [payments, dateFrom, dateTo, monthFilter, yearFilter, periodFilter]);

  // Arrears report
  const targetArrearsPeriod =
    periods.find((p) => p.id === periodFilter) ?? periods[0] ?? null;

  const filteredArrears = useMemo(() => {
    if (!targetArrearsPeriod) return [];
    return getMemberPeriodSummaries(targetArrearsPeriod.id).filter(
      (s) => s.remainingAmount > 0
    );
  }, [targetArrearsPeriod, getMemberPeriodSummaries]);

  const filterDescription = useMemo(() => {
    const parts: string[] = [];
    if (dateFrom || dateTo) {
      parts.push(`Tanggal: ${dateFrom ? formatDateID(dateFrom) : 'Awal'} s/d ${dateTo ? formatDateID(dateTo) : 'Sekarang'}`);
    }
    if (monthFilter !== 'semua') {
      const mObj = MONTHS.find((m) => m.val === monthFilter);
      parts.push(`Bulan: ${mObj?.label ?? monthFilter}`);
    }
    if (yearFilter !== 'semua') {
      parts.push(`Tahun: ${yearFilter}`);
    }
    return parts.length > 0 ? parts.join(' · ') : 'Seluruh Periode Tercatat';
  }, [dateFrom, dateTo, monthFilter, yearFilter]);

  // Build standardized export dataset for activeTab
  const exportPayload = useMemo((): {
    title: string;
    fileBase: string;
    summary: ExportSummaryItem[];
    columns: ExportColumn[];
    rows: Record<string, string | number>[];
  } => {
    if (activeTab === 'pembayaran_iuran') {
      const totalPaid = filteredPayments.reduce((s, p) => s + p.amount, 0);
      return {
        title: 'Laporan Pembayaran Iuran Anggota',
        fileBase: 'laporan-pembayaran-iuran',
        summary: [
          { label: 'Jumlah Transaksi', value: String(filteredPayments.length) },
          { label: 'Total Iuran Diterima', value: formatRupiah(totalPaid) },
        ],
        columns: [
          { header: 'No.', key: 'no', align: 'center' },
          { header: 'Nama Anggota', key: 'memberName', align: 'left' },
          { header: 'Nominal', key: 'amount', align: 'right' },
          { header: 'Tanggal Pembayaran', key: 'date', align: 'left' },
          { header: 'Periode', key: 'period', align: 'left' },
          { header: 'Keterangan', key: 'note', align: 'left' },
        ],
        rows: filteredPayments.map((p, idx) => ({
          no: idx + 1,
          memberName: p.memberName,
          amount: formatRupiah(p.amount),
          date: formatDateID(p.paymentDate),
          period: p.periodLabel,
          note: p.note || '-',
        })),
      };
    }

    if (activeTab === 'tunggakan') {
      const totalArrears = filteredArrears.reduce((s, a) => s + a.remainingAmount, 0);
      return {
        title: `Laporan Tunggakan Anggota (${targetArrearsPeriod?.label ?? '-'})`,
        fileBase: 'laporan-tunggakan-anggota',
        summary: [
          { label: 'Periode Iuran', value: targetArrearsPeriod?.label ?? '-' },
          { label: 'Anggota Belum Lunas', value: String(filteredArrears.length) },
          { label: 'Total Kekurangan', value: formatRupiah(totalArrears) },
        ],
        columns: [
          { header: 'No.', key: 'no', align: 'center' },
          { header: 'Nama Anggota', key: 'memberName', align: 'left' },
          { header: 'Kelas/Bagian', key: 'division', align: 'left' },
          { header: 'Wajib Bayar', key: 'required', align: 'right' },
          { header: 'Sudah Dibayar', key: 'paid', align: 'right' },
          { header: 'Kekurangan', key: 'remaining', align: 'right' },
          { header: 'Status', key: 'status', align: 'left' },
        ],
        rows: filteredArrears.map((item, idx) => ({
          no: idx + 1,
          memberName: item.member.fullName,
          division: item.member.division,
          required: formatRupiah(item.requiredAmount),
          paid: formatRupiah(item.paidAmount),
          remaining: formatRupiah(item.remainingAmount),
          status: item.status,
        })),
      };
    }

    const titleMap: Record<'saldo' | 'pemasukan' | 'pengeluaran', string> = {
      saldo: 'Laporan Saldo & Mutasi Kas',
      pemasukan: 'Laporan Pemasukan Kas',
      pengeluaran: 'Laporan Pengeluaran Kas',
    };

    const summary: ExportSummaryItem[] =
      activeTab === 'saldo'
        ? [
            { label: 'Saldo Awal Kas', value: formatRupiah(initialBalance) },
            { label: 'Total Pemasukan', value: formatRupiah(cashTotals.income) },
            { label: 'Total Pengeluaran', value: formatRupiah(cashTotals.expense) },
            { label: 'Saldo Akhir Kas', value: formatRupiah(cashTotals.netBalance) },
          ]
        : activeTab === 'pemasukan'
          ? [
              { label: 'Jumlah Transaksi Pemasukan', value: String(filteredCash.length) },
              { label: 'Total Pemasukan', value: formatRupiah(cashTotals.income) },
            ]
          : [
              { label: 'Jumlah Transaksi Pengeluaran', value: String(filteredCash.length) },
              { label: 'Total Pengeluaran', value: formatRupiah(cashTotals.expense) },
            ];

    let runningBalance = initialBalance;
    const rows = filteredCash.map((t, idx) => {
      if (t.type === 'pemasukan') runningBalance += t.amount;
      else runningBalance -= t.amount;

      return {
        no: idx + 1,
        date: formatDateID(t.date),
        type: t.type === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran',
        category: t.category,
        description: t.description,
        amount: `${t.type === 'pemasukan' ? '+' : '-'}${formatRupiah(t.amount)}`,
        balance: formatRupiah(runningBalance),
      };
    });

    const columns: ExportColumn[] =
      activeTab === 'saldo'
        ? [
            { header: 'No.', key: 'no', align: 'center' },
            { header: 'Tanggal', key: 'date', align: 'left' },
            { header: 'Jenis', key: 'type', align: 'left' },
            { header: 'Kategori', key: 'category', align: 'left' },
            { header: 'Keterangan', key: 'description', align: 'left' },
            { header: 'Nominal', key: 'amount', align: 'right' },
            { header: 'Saldo', key: 'balance', align: 'right' },
          ]
        : [
            { header: 'No.', key: 'no', align: 'center' },
            { header: 'Tanggal', key: 'date', align: 'left' },
            { header: 'Kategori', key: 'category', align: 'left' },
            { header: 'Keterangan', key: 'description', align: 'left' },
            { header: 'Nominal', key: 'amount', align: 'right' },
          ];

    return {
      title: titleMap[activeTab],
      fileBase: `laporan-${activeTab}`,
      summary,
      columns,
      rows,
    };
  }, [
    activeTab,
    filteredCash,
    filteredPayments,
    filteredArrears,
    initialBalance,
    cashTotals,
    targetArrearsPeriod,
  ]);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = () => {
    downloadPDF(
      exportPayload.fileBase,
      organizationName,
      treasurerName,
      exportPayload.title,
      filterDescription,
      exportPayload.summary,
      exportPayload.columns,
      exportPayload.rows
    );
  };

  const handleDownloadExcel = () => {
    downloadExcel(
      exportPayload.fileBase,
      exportPayload.title,
      organizationName,
      exportPayload.title,
      filterDescription,
      exportPayload.summary,
      exportPayload.columns,
      exportPayload.rows
    );
  };

  const handleDownloadCSV = () => {
    downloadCSV(exportPayload.fileBase, exportPayload.columns, exportPayload.rows);
  };

  return (
    <div className="space-y-6">
      {/* Header & Export Actions */}
      <div className="no-print flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Laporan Keuangan</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Cetak atau unduh laporan resmi yang dapat dipertanggungjawabkan dalam format PDF, Excel, atau CSV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            Cetak
          </button>
          <button
            type="button"
            onClick={handleDownloadPDF}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163A66] whitespace-nowrap"
          >
            <FileText className="h-4 w-4" />
            Unduh PDF
          </button>
          <button
            type="button"
            onClick={handleDownloadExcel}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#16A34A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#15803D] whitespace-nowrap"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Unduh Excel
          </button>
          <button
            type="button"
            onClick={handleDownloadCSV}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Unduh CSV
          </button>
        </div>
      </div>

      {/* Report Type Tabs */}
      <div className="no-print flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-2">
        {(
          [
            { key: 'saldo', label: 'Laporan Saldo Kas' },
            { key: 'pemasukan', label: 'Laporan Pemasukan' },
            { key: 'pengeluaran', label: 'Laporan Pengeluaran' },
            { key: 'pembayaran_iuran', label: 'Pembayaran Iuran' },
            { key: 'tunggakan', label: 'Tunggakan Anggota' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`min-h-[38px] rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === tab.key
                ? 'bg-[#0F294A] text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="no-print grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <label htmlFor="rep-from" className="block text-xs font-medium text-slate-600">
            Dari Tanggal
          </label>
          <input
            id="rep-from"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono-num text-slate-900"
          />
        </div>
        <div>
          <label htmlFor="rep-to" className="block text-xs font-medium text-slate-600">
            Sampai Tanggal
          </label>
          <input
            id="rep-to"
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono-num text-slate-900"
          />
        </div>
        <div>
          <label htmlFor="rep-month" className="block text-xs font-medium text-slate-600">
            Bulan
          </label>
          <select
            id="rep-month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
          >
            <option value="semua">Semua Bulan</option>
            {MONTHS.map((m) => (
              <option key={m.val} value={m.val}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="rep-year" className="block text-xs font-medium text-slate-600">
            Tahun
          </label>
          <select
            id="rep-year"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
          >
            <option value="semua">Semua Tahun</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        {activeTab === 'pembayaran_iuran' || activeTab === 'tunggakan' ? (
          <div>
            <label htmlFor="rep-period" className="block text-xs font-medium text-slate-600">
              Periode Iuran
            </label>
            <select
              id="rep-period"
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
            >
              {activeTab === 'pembayaran_iuran' && <option value="semua">Semua Periode</option>}
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        ) : activeTab === 'saldo' ? (
          <div>
            <label htmlFor="rep-type" className="block text-xs font-medium text-slate-600">
              Jenis Transaksi
            </label>
            <select
              id="rep-type"
              value={txTypeFilter}
              onChange={(e) =>
                setTxTypeFilter(e.target.value as 'semua' | 'pemasukan' | 'pengeluaran')
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
            >
              <option value="semua">Semua Transaksi</option>
              <option value="pemasukan">Pemasukan Saja</option>
              <option value="pengeluaran">Pengeluaran Saja</option>
            </select>
          </div>
        ) : (
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => {
                setDateFrom('');
                setDateTo('');
                setMonthFilter('semua');
                setYearFilter('semua');
              }}
              className="w-full min-h-[36px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Reset Filter
            </button>
          </div>
        )}
      </div>

      {/* Printable Report Sheet */}
      <div className="print-container rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 bg-[#0F294A] px-6 py-5 text-white">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-medium text-emerald-300">KasKita · Laporan Resmi</p>
              <h3 className="text-lg font-bold">{exportPayload.title}</h3>
              <p className="text-xs text-slate-300 mt-0.5">{organizationName}</p>
            </div>
            <div className="text-xs text-slate-200 sm:text-right">
              <p>{filterDescription}</p>
              <p className="mt-0.5">Dicetak: {formatDateID(new Date().toISOString())}</p>
            </div>
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200 bg-slate-50">
          {exportPayload.summary.map((s) => (
            <div key={s.label} className="px-5 py-3.5">
              <p className="text-xs text-slate-500">{s.label}</p>
              <p className="mt-1 font-mono-num text-base font-bold text-slate-900">{s.value}</p>
            </div>
          ))}
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                {exportPayload.columns.map((col) => (
                  <th
                    key={col.key}
                    className={`py-3 px-4 ${
                      col.align === 'right'
                        ? 'text-right'
                        : col.align === 'center'
                          ? 'text-center'
                          : 'text-left'
                    }`}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {exportPayload.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={exportPayload.columns.length}
                    className="py-10 px-4 text-center text-slate-500"
                  >
                    Tidak ada data yang sesuai dengan filter laporan saat ini.
                  </td>
                </tr>
              ) : (
                exportPayload.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    {exportPayload.columns.map((col) => (
                      <td
                        key={col.key}
                        className={`py-3 px-4 ${
                          col.align === 'right'
                            ? 'text-right font-mono-num font-semibold text-slate-900'
                            : col.align === 'center'
                              ? 'text-center font-mono-num text-slate-500'
                              : 'text-slate-700'
                        }`}
                      >
                        {row[col.key]}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Treasurer Signature Footer (Visible on screen & print) */}
        <div className="border-t border-slate-200 px-6 py-6 flex justify-end bg-white">
          <div className="text-center text-sm">
            <p className="text-slate-500">Mengetahui,</p>
            <p className="font-medium text-slate-700">Bendahara {organizationName}</p>
            <div className="h-14" />
            <p className="font-bold text-slate-900 border-t border-slate-300 pt-1 px-4">
              {treasurerName}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
