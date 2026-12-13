import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AppSettings,
  BillingFrequency,
  CashTransaction,
  CashTransactionType,
  DuesChangeHistory,
  DuesPeriod,
  KasKitaData,
  Member,
  MemberDuesStatus,
  MemberPeriodSummary,
  MemberStatus,
  Payment,
} from '../types';
import {
  clampDueDayToMonth,
  formatRupiah,
  generateId,
  getMonthLabel,
  getTodayISO,
} from '../utils/format';

const STORAGE_KEY = 'kaskita_app_data_v1';

function createInitialCurrentPeriod(duesAmount: number, dueDay: number, frequency: BillingFrequency): DuesPeriod {
  const now = new Date();
  const year = now.getFullYear();
  const monthIdx = now.getMonth();
  const mStr = String(monthIdx + 1).padStart(2, '0');
  if (frequency === 'bulanan') {
    return {
      id: `${year}-${mStr}`,
      label: getMonthLabel(year, monthIdx),
      frequency: 'bulanan',
      nominal: duesAmount,
      dueDate: clampDueDayToMonth(year, monthIdx, dueDay),
      createdAt: new Date().toISOString(),
    };
  }
  const today = getTodayISO();
  return {
    id: `${year}-${mStr}-W1`,
    label: `Minggu 1 · ${getMonthLabel(year, monthIdx)}`,
    frequency: 'mingguan',
    nominal: duesAmount,
    dueDate: today,
    createdAt: new Date().toISOString(),
  };
}

function getEmptyData(): KasKitaData {
  const defaultSettings: AppSettings = {
    organizationName: 'Kas Kelas / Organisasi',
    treasurerName: 'Bendahara',
    initialBalance: 0,
    duesAmount: 20000,
    billingFrequency: 'bulanan',
    dueDay: 10,
    pinHash: null,
    lockOnReload: false,
  };

  return {
    settings: defaultSettings,
    members: [],
    periods: [
      createInitialCurrentPeriod(
        defaultSettings.duesAmount,
        defaultSettings.dueDay,
        defaultSettings.billingFrequency
      ),
    ],
    duesHistory: [],
    payments: [],
    cashTransactions: [],
  };
}

function makeMonthPeriod(offsetMonths: number, nominal: number, dueDay: number): DuesPeriod {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1);
  const y = d.getFullYear();
  const mIdx = d.getMonth();
  const mStr = String(mIdx + 1).padStart(2, '0');
  return {
    id: `${y}-${mStr}`,
    label: getMonthLabel(y, mIdx),
    frequency: 'bulanan',
    nominal,
    dueDate: clampDueDayToMonth(y, mIdx, dueDay),
    createdAt: d.toISOString(),
  };
}

function makeDateInOffsetMonth(offsetMonths: number, day: number): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1);
  return clampDueDayToMonth(d.getFullYear(), d.getMonth(), day);
}

function getSampleData(): KasKitaData {
  const settings: AppSettings = {
    organizationName: 'Kelas XII IPA 1',
    treasurerName: 'Dea Anggun',
    initialBalance: 150000,
    duesAmount: 20000,
    billingFrequency: 'bulanan',
    dueDay: 10,
    pinHash: null,
    lockOnReload: false,
  };

  const nowIso = new Date().toISOString();
  const members: Member[] = [
    { id: 'MBR-001', memberNumber: '001', fullName: 'Andi Pratama', division: 'XII IPA 1', phone: '081234560001', status: 'aktif', createdAt: nowIso },
    { id: 'MBR-002', memberNumber: '002', fullName: 'Siti Rahmawati', division: 'XII IPA 1', phone: '081234560002', status: 'aktif', createdAt: nowIso },
    { id: 'MBR-003', memberNumber: '003', fullName: 'Budi Santoso', division: 'XII IPA 1', phone: '081234560003', status: 'aktif', createdAt: nowIso },
    { id: 'MBR-004', memberNumber: '004', fullName: 'Rina Kusuma', division: 'XII IPA 1', phone: '081234560004', status: 'aktif', createdAt: nowIso },
    { id: 'MBR-005', memberNumber: '005', fullName: 'Dimas Saputra', division: 'XII IPA 1', phone: '081234560005', status: 'aktif', createdAt: nowIso },
    { id: 'MBR-006', memberNumber: '006', fullName: 'Putri Wulandari', division: 'XII IPA 1', phone: '081234560006', status: 'aktif', createdAt: nowIso },
    { id: 'MBR-007', memberNumber: '007', fullName: 'Fajar Nugroho', division: 'XII IPA 1', phone: '081234560007', status: 'aktif', createdAt: nowIso },
    { id: 'MBR-008', memberNumber: '008', fullName: 'Nadia Permata', division: 'XII IPA 1', phone: '081234560008', status: 'tidak_aktif', createdAt: nowIso },
  ];

  const pCurr = makeMonthPeriod(0, 20000, 10);
  const pPrev1 = makeMonthPeriod(-1, 20000, 10);
  const pPrev2 = makeMonthPeriod(-2, 15000, 10);
  const periods: DuesPeriod[] = [pCurr, pPrev1, pPrev2];

  const duesHistory: DuesChangeHistory[] = [
    {
      id: 'HIS-SAMPLE1',
      changedAt: `${makeDateInOffsetMonth(-1, 1)}T09:00:00.000Z`,
      previousNominal: 15000,
      newNominal: 20000,
      previousFrequency: 'bulanan',
      newFrequency: 'bulanan',
      previousDueDay: 10,
      newDueDay: 10,
      note: 'Kesepakatan rapat kelas untuk kas kegiatan akhir semester',
    },
  ];

  const payments: Payment[] = [];
  const cashTransactions: CashTransaction[] = [];

  const pushPayment = (
    id: string,
    member: Member,
    period: DuesPeriod,
    amount: number,
    day: number,
    offset: number,
    note: string
  ) => {
    const payDate = makeDateInOffsetMonth(offset, day);
    payments.push({
      id,
      memberId: member.id,
      memberName: member.fullName,
      periodId: period.id,
      periodLabel: period.label,
      amount,
      paymentDate: payDate,
      note,
      status: 'berhasil',
      createdAt: `${payDate}T10:00:00.000Z`,
      updatedAt: `${payDate}T10:00:00.000Z`,
      editHistory: [],
    });
    cashTransactions.push({
      id: `KAS-${id}`,
      date: payDate,
      type: 'pemasukan',
      category: 'Iuran Rutin',
      description: `Iuran ${period.label} - ${member.fullName}${note ? ` (${note})` : ''}`,
      amount,
      receiptNote: `Bukti Otomatis #${id}`,
      linkedPaymentId: id,
      status: 'aktif',
      createdAt: `${payDate}T10:00:00.000Z`,
    });
  };

  // Current month: Andi (Lunas), Siti (Sebagian), Rina (Lunas), Putri (Lunas); Budi/Dimas/Fajar unpaid
  pushPayment('PAY-DEC01', members[0], pCurr, 20000, 1, 0, 'Tunai');
  pushPayment('PAY-DEC02', members[1], pCurr, 10000, 2, 0, 'Cicilan pertama');
  pushPayment('PAY-DEC03', members[3], pCurr, 20000, 4, 0, 'Transfer QRIS');
  pushPayment('PAY-DEC04', members[5], pCurr, 20000, 6, 0, 'Tunai');

  // Previous month (-1): 6 Lunas, Fajar Sebagian
  pushPayment('PAY-NOV01', members[0], pPrev1, 20000, 3, -1, 'Tunai');
  pushPayment('PAY-NOV02', members[1], pPrev1, 20000, 5, -1, 'Tunai');
  pushPayment('PAY-NOV03', members[2], pPrev1, 20000, 6, -1, 'Transfer');
  pushPayment('PAY-NOV04', members[3], pPrev1, 20000, 7, -1, 'QRIS');
  pushPayment('PAY-NOV05', members[4], pPrev1, 20000, 8, -1, 'Tunai');
  pushPayment('PAY-NOV06', members[5], pPrev1, 20000, 9, -1, 'Tunai');
  pushPayment('PAY-NOV07', members[6], pPrev1, 10000, 12, -1, 'Baru bayar separuh');

  // 2 months ago (-2): All 7 active members Lunas (Rp15.000)
  members.slice(0, 7).forEach((m, idx) => {
    pushPayment(`PAY-OCT0${idx + 1}`, m, pPrev2, 15000, 4 + idx, -2, 'Tunai');
  });

  // Non-dues cash transactions
  cashTransactions.push(
    {
      id: 'OUT-OCT01',
      date: makeDateInOffsetMonth(-2, 18),
      type: 'pengeluaran',
      category: 'Pembelian Perlengkapan',
      description: 'Spidol papan tulis, penghapus, dan map bendahara',
      amount: 35000,
      receiptNote: 'Nota Toko ATK Sinar #112',
      status: 'aktif',
      createdAt: `${makeDateInOffsetMonth(-2, 18)}T14:00:00.000Z`,
    },
    {
      id: 'IN-NOV01',
      date: makeDateInOffsetMonth(-1, 15),
      type: 'pemasukan',
      category: 'Dana Kegiatan',
      description: 'Sisa dana lomba kebersihan kelas',
      amount: 75000,
      receiptNote: 'Berita Acara Panitia #04',
      status: 'aktif',
      createdAt: `${makeDateInOffsetMonth(-1, 15)}T13:00:00.000Z`,
    },
    {
      id: 'OUT-NOV01',
      date: makeDateInOffsetMonth(-1, 20),
      type: 'pengeluaran',
      category: 'Konsumsi',
      description: 'Konsumsi rapat koordinasi persiapan semester',
      amount: 60000,
      receiptNote: 'Nota Warung Bu Sari #019',
      status: 'aktif',
      createdAt: `${makeDateInOffsetMonth(-1, 20)}T16:00:00.000Z`,
    },
    {
      id: 'IN-DEC01',
      date: makeDateInOffsetMonth(0, 5),
      type: 'pemasukan',
      category: 'Sumbangan',
      description: 'Donasi wali kelas untuk kas perlengkapan',
      amount: 100000,
      receiptNote: 'Transfer Mandiri',
      status: 'aktif',
      createdAt: `${makeDateInOffsetMonth(0, 5)}T11:00:00.000Z`,
    },
    {
      id: 'OUT-DEC01',
      date: makeDateInOffsetMonth(0, 8),
      type: 'pengeluaran',
      category: 'Biaya Kegiatan',
      description: 'Dekorasi mading dan alat kebersihan kelas',
      amount: 85000,
      receiptNote: 'Struk Belanja #882',
      status: 'aktif',
      createdAt: `${makeDateInOffsetMonth(0, 8)}T15:00:00.000Z`,
    }
  );

  // Sort newest first for display
  payments.sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
  cashTransactions.sort((a, b) => b.date.localeCompare(a.date));

  return {
    settings,
    members,
    periods,
    duesHistory,
    payments,
    cashTransactions,
  };
}

function loadFromStorage(): KasKitaData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getSampleData();
    const parsed = JSON.parse(raw) as Partial<KasKitaData>;
    const empty = getEmptyData();

    const members = Array.isArray(parsed.members) ? parsed.members : [];
    const payments = Array.isArray(parsed.payments) ? parsed.payments : [];
    const cashTransactions = Array.isArray(parsed.cashTransactions)
      ? parsed.cashTransactions
      : [];

    // If previously opened with untouched empty defaults, populate sample data automatically
    const isUntouchedEmpty =
      members.length === 0 &&
      payments.length === 0 &&
      cashTransactions.length === 0 &&
      (parsed.settings?.initialBalance ?? 0) === 0 &&
      (!parsed.settings?.organizationName ||
        parsed.settings.organizationName === 'Kas Kelas / Organisasi');

    if (isUntouchedEmpty && !localStorage.getItem('kaskita_explicit_reset')) {
      return getSampleData();
    }

    return {
      settings: { ...empty.settings, ...(parsed.settings ?? {}) },
      members,
      periods:
        Array.isArray(parsed.periods) && parsed.periods.length > 0
          ? parsed.periods
          : empty.periods,
      duesHistory: Array.isArray(parsed.duesHistory) ? parsed.duesHistory : [],
      payments,
      cashTransactions,
    };
  } catch {
    return getSampleData();
  }
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export function useKasKitaStore() {
  const [data, setData] = useState<KasKitaData>(() => loadFromStorage());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      console.error('Gagal menyimpan data ke penyimpanan lokal:', err);
    }
  }, [data]);

  // Derived Financial Summary
  const financialSummary = useMemo(() => {
    const activeCash = data.cashTransactions.filter((t) => t.status === 'aktif');
    const totalIncome = activeCash
      .filter((t) => t.type === 'pemasukan')
      .reduce((sum, t) => sum + t.amount, 0);
    const totalExpense = activeCash
      .filter((t) => t.type === 'pengeluaran')
      .reduce((sum, t) => sum + t.amount, 0);
    const currentBalance = data.settings.initialBalance + totalIncome - totalExpense;

    return {
      initialBalance: data.settings.initialBalance,
      totalIncome,
      totalExpense,
      currentBalance,
    };
  }, [data.cashTransactions, data.settings.initialBalance]);

  // Helper: compute summary for all active members on a given period
  const getMemberPeriodSummaries = useCallback(
    (periodId: string): MemberPeriodSummary[] => {
      const period = data.periods.find((p) => p.id === periodId);
      if (!period) return [];
      const today = getTodayISO();
      const activeMembers = data.members.filter((m) => m.status === 'aktif');

      return activeMembers.map((member) => {
        const memberPayments = data.payments.filter(
          (p) =>
            p.memberId === member.id &&
            p.periodId === period.id &&
            p.status === 'berhasil'
        );
        const paidAmount = memberPayments.reduce((s, p) => s + p.amount, 0);
        const requiredAmount = period.nominal;
        const remainingAmount = Math.max(0, requiredAmount - paidAmount);

        const sortedDates = memberPayments
          .map((p) => p.paymentDate)
          .sort((a, b) => b.localeCompare(a));
        const lastPaymentDate = sortedDates[0] ?? null;

        let status: MemberDuesStatus = 'Belum Membayar';
        if (paidAmount >= requiredAmount) {
          status = 'Lunas';
        } else if (paidAmount > 0) {
          status = 'Pembayaran Sebagian';
        } else if (today > period.dueDate) {
          status = 'Terlambat';
        }

        return {
          member,
          period,
          requiredAmount,
          paidAmount,
          remainingAmount,
          lastPaymentDate,
          status,
          paymentCount: memberPayments.length,
        };
      });
    },
    [data.members, data.payments, data.periods]
  );

  // Total arrears across all periods for active members
  const totalArrearsAllPeriods = useMemo(() => {
    const today = getTodayISO();
    const activeMembers = data.members.filter((m) => m.status === 'aktif');
    let total = 0;

    data.periods.forEach((period) => {
      // Only count periods whose dueDate <= today or that already exist as active period
      const isCurrentOrPast = period.dueDate <= today || data.periods[0]?.id === period.id;
      if (!isCurrentOrPast) return;
      activeMembers.forEach((member) => {
        const paid = data.payments
          .filter(
            (p) =>
              p.memberId === member.id &&
              p.periodId === period.id &&
              p.status === 'berhasil'
          )
          .reduce((s, p) => s + p.amount, 0);
        if (paid < period.nominal) {
          total += period.nominal - paid;
        }
      });
    });

    return total;
  }, [data.members, data.payments, data.periods]);

  // --- MEMBER ACTIONS ---
  const addMember = useCallback(
    (input: {
      memberNumber: string;
      fullName: string;
      division: string;
      phone: string;
      status: MemberStatus;
    }): ActionResult => {
      const cleanName = input.fullName.trim();
      const cleanNumber = input.memberNumber.trim();
      if (!cleanName) return { ok: false, error: 'Nama lengkap anggota wajib diisi.' };
      if (!cleanNumber) return { ok: false, error: 'Nomor anggota wajib diisi.' };

      const duplicateNum = data.members.some(
        (m) => m.memberNumber.toLowerCase() === cleanNumber.toLowerCase()
      );
      if (duplicateNum) {
        return { ok: false, error: `Nomor anggota "${cleanNumber}" sudah digunakan.` };
      }

      const newMember: Member = {
        id: generateId('MBR'),
        memberNumber: cleanNumber,
        fullName: cleanName,
        division: input.division.trim() || '-',
        phone: input.phone.trim(),
        status: input.status,
        createdAt: new Date().toISOString(),
      };

      setData((prev) => ({
        ...prev,
        members: [...prev.members, newMember],
      }));
      return { ok: true };
    },
    [data.members]
  );

  const updateMember = useCallback(
    (
      memberId: string,
      input: {
        memberNumber: string;
        fullName: string;
        division: string;
        phone: string;
        status: MemberStatus;
      }
    ): ActionResult => {
      const cleanName = input.fullName.trim();
      const cleanNumber = input.memberNumber.trim();
      if (!cleanName) return { ok: false, error: 'Nama lengkap anggota wajib diisi.' };
      if (!cleanNumber) return { ok: false, error: 'Nomor anggota wajib diisi.' };

      const duplicateNum = data.members.some(
        (m) => m.id !== memberId && m.memberNumber.toLowerCase() === cleanNumber.toLowerCase()
      );
      if (duplicateNum) {
        return { ok: false, error: `Nomor anggota "${cleanNumber}" sudah digunakan.` };
      }

      setData((prev) => ({
        ...prev,
        members: prev.members.map((m) =>
          m.id === memberId
            ? {
                ...m,
                memberNumber: cleanNumber,
                fullName: cleanName,
                division: input.division.trim() || '-',
                phone: input.phone.trim(),
                status: input.status,
              }
            : m
        ),
        payments: prev.payments.map((p) =>
          p.memberId === memberId ? { ...p, memberName: cleanName } : p
        ),
      }));
      return { ok: true };
    },
    [data.members]
  );

  const deleteMember = useCallback((memberId: string): ActionResult => {
    setData((prev) => ({
      ...prev,
      members: prev.members.filter((m) => m.id !== memberId),
    }));
    return { ok: true };
  }, []);

  // --- DUES & PERIOD ACTIONS ---
  const addPeriod = useCallback(
    (input: {
      id?: string;
      label: string;
      frequency: BillingFrequency;
      nominal: number;
      dueDate: string;
    }): ActionResult => {
      const cleanLabel = input.label.trim();
      if (!cleanLabel) return { ok: false, error: 'Nama periode wajib diisi.' };
      if (!Number.isFinite(input.nominal) || input.nominal <= 0) {
        return { ok: false, error: 'Nominal iuran harus lebih dari Rp0.' };
      }
      if (!input.dueDate) return { ok: false, error: 'Tanggal jatuh tempo wajib diisi.' };

      const periodId = input.id?.trim() || generateId('PRD');
      if (data.periods.some((p) => p.id === periodId)) {
        return { ok: false, error: 'Periode dengan kode tersebut sudah ada.' };
      }
      if (data.periods.some((p) => p.label.toLowerCase() === cleanLabel.toLowerCase())) {
        return { ok: false, error: `Periode "${cleanLabel}" sudah terdaftar.` };
      }

      const newPeriod: DuesPeriod = {
        id: periodId,
        label: cleanLabel,
        frequency: input.frequency,
        nominal: Math.round(input.nominal),
        dueDate: input.dueDate,
        createdAt: new Date().toISOString(),
      };

      setData((prev) => ({
        ...prev,
        periods: [newPeriod, ...prev.periods].sort((a, b) => b.dueDate.localeCompare(a.dueDate)),
      }));
      return { ok: true };
    },
    [data.periods]
  );

  const updatePeriod = useCallback(
    (
      periodId: string,
      input: { label: string; nominal: number; dueDate: string }
    ): ActionResult => {
      const cleanLabel = input.label.trim();
      if (!cleanLabel) return { ok: false, error: 'Nama periode wajib diisi.' };
      if (!Number.isFinite(input.nominal) || input.nominal <= 0) {
        return { ok: false, error: 'Nominal iuran harus lebih dari Rp0.' };
      }
      if (!input.dueDate) return { ok: false, error: 'Tanggal jatuh tempo wajib diisi.' };

      setData((prev) => ({
        ...prev,
        periods: prev.periods.map((p) =>
          p.id === periodId
            ? {
                ...p,
                label: cleanLabel,
                nominal: Math.round(input.nominal),
                dueDate: input.dueDate,
              }
            : p
        ),
        payments: prev.payments.map((pay) =>
          pay.periodId === periodId ? { ...pay, periodLabel: cleanLabel } : pay
        ),
      }));
      return { ok: true };
    },
    []
  );

  const updateDuesConfig = useCallback(
    (input: {
      duesAmount: number;
      billingFrequency: BillingFrequency;
      dueDay: number;
      note: string;
      applyToPeriodId?: string;
    }): ActionResult => {
      if (!Number.isFinite(input.duesAmount) || input.duesAmount <= 0) {
        return { ok: false, error: 'Nominal iuran rutin harus lebih dari Rp0.' };
      }
      const roundedAmount = Math.round(input.duesAmount);
      const validDueDay = Math.min(Math.max(1, Math.round(input.dueDay)), 31);

      setData((prev) => {
        const hasChange =
          prev.settings.duesAmount !== roundedAmount ||
          prev.settings.billingFrequency !== input.billingFrequency ||
          prev.settings.dueDay !== validDueDay;

        const historyEntry: DuesChangeHistory | null = hasChange
          ? {
              id: generateId('HIS'),
              changedAt: new Date().toISOString(),
              previousNominal: prev.settings.duesAmount,
              newNominal: roundedAmount,
              previousFrequency: prev.settings.billingFrequency,
              newFrequency: input.billingFrequency,
              previousDueDay: prev.settings.dueDay,
              newDueDay: validDueDay,
              note: input.note.trim() || 'Perubahan kesepakatan iuran rutin',
            }
          : null;

        const updatedPeriods = input.applyToPeriodId
          ? prev.periods.map((p) =>
              p.id === input.applyToPeriodId ? { ...p, nominal: roundedAmount } : p
            )
          : prev.periods;

        return {
          ...prev,
          settings: {
            ...prev.settings,
            duesAmount: roundedAmount,
            billingFrequency: input.billingFrequency,
            dueDay: validDueDay,
          },
          periods: updatedPeriods,
          duesHistory: historyEntry ? [historyEntry, ...prev.duesHistory] : prev.duesHistory,
        };
      });

      return { ok: true };
    },
    []
  );

  // --- PAYMENT ACTIONS ---
  const addPayment = useCallback(
    (input: {
      memberId: string;
      periodId: string;
      amount: number;
      paymentDate: string;
      note: string;
    }): ActionResult => {
      const member = data.members.find((m) => m.id === input.memberId);
      if (!member) return { ok: false, error: 'Anggota tidak ditemukan.' };
      const period = data.periods.find((p) => p.id === input.periodId);
      if (!period) return { ok: false, error: 'Periode iuran tidak ditemukan.' };
      if (!input.paymentDate) return { ok: false, error: 'Tanggal pembayaran wajib diisi.' };

      const amount = Math.round(input.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return { ok: false, error: 'Nominal pembayaran harus lebih dari Rp0.' };
      }

      const alreadyPaid = data.payments
        .filter(
          (p) =>
            p.memberId === member.id &&
            p.periodId === period.id &&
            p.status === 'berhasil'
        )
        .reduce((s, p) => s + p.amount, 0);

      if (alreadyPaid >= period.nominal) {
        return {
          ok: false,
          error: `${member.fullName} sudah melunasi iuran periode ${period.label}. Pembayaran ganda tidak diizinkan.`,
        };
      }

      const remaining = period.nominal - alreadyPaid;
      if (amount > remaining) {
        return {
          ok: false,
          error: `Nominal melebihi sisa tagihan (${formatRupiah(remaining)}).`,
        };
      }

      const now = new Date().toISOString();
      const paymentId = generateId('PAY');
      const newPayment: Payment = {
        id: paymentId,
        memberId: member.id,
        memberName: member.fullName,
        periodId: period.id,
        periodLabel: period.label,
        amount,
        paymentDate: input.paymentDate,
        note: input.note.trim(),
        status: 'berhasil',
        createdAt: now,
        updatedAt: now,
        editHistory: [],
      };

      const linkedCash: CashTransaction = {
        id: generateId('KAS'),
        date: input.paymentDate,
        type: 'pemasukan',
        category: 'Iuran Rutin',
        description: `Iuran ${period.label} - ${member.fullName}${input.note.trim() ? ` (${input.note.trim()})` : ''}`,
        amount,
        receiptNote: `Bukti Otomatis #${paymentId}`,
        linkedPaymentId: paymentId,
        status: 'aktif',
        createdAt: now,
      };

      setData((prev) => ({
        ...prev,
        payments: [newPayment, ...prev.payments],
        cashTransactions: [linkedCash, ...prev.cashTransactions],
      }));

      return { ok: true };
    },
    [data.members, data.payments, data.periods]
  );

  const editPayment = useCallback(
    (
      paymentId: string,
      input: {
        amount: number;
        paymentDate: string;
        note: string;
        reason: string;
      }
    ): ActionResult => {
      const target = data.payments.find((p) => p.id === paymentId);
      if (!target) return { ok: false, error: 'Transaksi pembayaran tidak ditemukan.' };
      if (target.status === 'dibatalkan') {
        return { ok: false, error: 'Transaksi yang sudah dibatalkan tidak dapat diubah.' };
      }

      const period = data.periods.find((p) => p.id === target.periodId);
      if (!period) return { ok: false, error: 'Periode iuran tidak ditemukan.' };

      const newAmount = Math.round(input.amount);
      if (!Number.isFinite(newAmount) || newAmount <= 0) {
        return { ok: false, error: 'Nominal pembayaran harus lebih dari Rp0.' };
      }
      if (!input.paymentDate) return { ok: false, error: 'Tanggal pembayaran wajib diisi.' };
      if (!input.reason.trim()) return { ok: false, error: 'Alasan perubahan wajib diisi untuk audit.' };

      const otherPaid = data.payments
        .filter(
          (p) =>
            p.id !== paymentId &&
            p.memberId === target.memberId &&
            p.periodId === target.periodId &&
            p.status === 'berhasil'
        )
        .reduce((s, p) => s + p.amount, 0);

      const maxAllowed = period.nominal - otherPaid;
      if (newAmount > maxAllowed) {
        return {
          ok: false,
          error: `Total pembayaran akan melebihi nominal iuran periode (${formatRupiah(maxAllowed)} maksimal).`,
        };
      }

      const now = new Date().toISOString();
      const logEntry = {
        editedAt: now,
        previousAmount: target.amount,
        newAmount,
        previousDate: target.paymentDate,
        newDate: input.paymentDate,
        previousNote: target.note,
        newNote: input.note.trim(),
        reason: input.reason.trim(),
      };

      setData((prev) => ({
        ...prev,
        payments: prev.payments.map((p) =>
          p.id === paymentId
            ? {
                ...p,
                amount: newAmount,
                paymentDate: input.paymentDate,
                note: input.note.trim(),
                updatedAt: now,
                editHistory: [logEntry, ...p.editHistory],
              }
            : p
        ),
        cashTransactions: prev.cashTransactions.map((c) =>
          c.linkedPaymentId === paymentId
            ? {
                ...c,
                amount: newAmount,
                date: input.paymentDate,
                description: `Iuran ${target.periodLabel} - ${target.memberName}${input.note.trim() ? ` (${input.note.trim()})` : ''}`,
              }
            : c
        ),
      }));

      return { ok: true };
    },
    [data.payments, data.periods]
  );

  const cancelPayment = useCallback((paymentId: string, reason: string): ActionResult => {
    const cleanReason = reason.trim() || 'Dibatalkan oleh bendahara';
    setData((prev) => ({
      ...prev,
      payments: prev.payments.map((p) =>
        p.id === paymentId
          ? {
              ...p,
              status: 'dibatalkan',
              cancelReason: cleanReason,
              updatedAt: new Date().toISOString(),
            }
          : p
      ),
      cashTransactions: prev.cashTransactions.map((c) =>
        c.linkedPaymentId === paymentId
          ? {
              ...c,
              status: 'dibatalkan',
              cancelReason: cleanReason,
            }
          : c
      ),
    }));
    return { ok: true };
  }, []);

  // --- CASHFLOW (PEMASUKAN & PENGELUARAN) ACTIONS ---
  const addCashTransaction = useCallback(
    (input: {
      date: string;
      type: CashTransactionType;
      category: string;
      description: string;
      amount: number;
      receiptNote: string;
    }): ActionResult => {
      if (!input.date) return { ok: false, error: 'Tanggal transaksi wajib diisi.' };
      if (!input.category.trim()) return { ok: false, error: 'Kategori wajib dipilih.' };
      if (!input.description.trim()) return { ok: false, error: 'Keterangan transaksi wajib diisi.' };

      const amount = Math.round(input.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return { ok: false, error: 'Nominal transaksi harus lebih dari Rp0.' };
      }

      const newTx: CashTransaction = {
        id: generateId(input.type === 'pemasukan' ? 'IN' : 'OUT'),
        date: input.date,
        type: input.type,
        category: input.category.trim(),
        description: input.description.trim(),
        amount,
        receiptNote: input.receiptNote.trim(),
        status: 'aktif',
        createdAt: new Date().toISOString(),
      };

      setData((prev) => ({
        ...prev,
        cashTransactions: [newTx, ...prev.cashTransactions],
      }));
      return { ok: true };
    },
    []
  );

  const cancelCashTransaction = useCallback((txId: string, reason: string): ActionResult => {
    const tx = data.cashTransactions.find((c) => c.id === txId);
    if (!tx) return { ok: false, error: 'Transaksi tidak ditemukan.' };
    if (tx.linkedPaymentId) {
      return {
        ok: false,
        error: 'Transaksi iuran rutin harus dibatalkan dari menu Pembayaran agar status anggota tetap sinkron.',
      };
    }

    const cleanReason = reason.trim() || 'Dibatalkan oleh bendahara';
    setData((prev) => ({
      ...prev,
      cashTransactions: prev.cashTransactions.map((c) =>
        c.id === txId ? { ...c, status: 'dibatalkan', cancelReason: cleanReason } : c
      ),
    }));
    return { ok: true };
  }, [data.cashTransactions]);

  // --- SETTINGS ACTIONS ---
  const updateGeneralSettings = useCallback(
    (partial: Partial<AppSettings>): ActionResult => {
      setData((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          ...partial,
          initialBalance:
            partial.initialBalance !== undefined
              ? Math.max(0, Math.round(partial.initialBalance))
              : prev.settings.initialBalance,
        },
      }));
      return { ok: true };
    },
    []
  );

  const importBackupData = useCallback((rawJson: string): ActionResult => {
    try {
      const parsed = JSON.parse(rawJson) as Partial<KasKitaData>;
      if (!parsed || !parsed.settings || !Array.isArray(parsed.members)) {
        return { ok: false, error: 'Format file cadangan JSON tidak valid.' };
      }
      const defaults = getEmptyData();
      localStorage.removeItem('kaskita_explicit_reset');
      setData({
        settings: { ...defaults.settings, ...parsed.settings },
        members: parsed.members,
        periods:
          Array.isArray(parsed.periods) && parsed.periods.length > 0
            ? parsed.periods
            : defaults.periods,
        duesHistory: Array.isArray(parsed.duesHistory) ? parsed.duesHistory : [],
        payments: Array.isArray(parsed.payments) ? parsed.payments : [],
        cashTransactions: Array.isArray(parsed.cashTransactions) ? parsed.cashTransactions : [],
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Gagal membaca file JSON.' };
    }
  }, []);

  const resetAllData = useCallback(() => {
    localStorage.setItem('kaskita_explicit_reset', '1');
    setData(getEmptyData());
  }, []);

  const loadSampleData = useCallback(() => {
    localStorage.removeItem('kaskita_explicit_reset');
    setData(getSampleData());
  }, []);

  return {
    data,
    financialSummary,
    totalArrearsAllPeriods,
    getMemberPeriodSummaries,
    addMember,
    updateMember,
    deleteMember,
    addPeriod,
    updatePeriod,
    updateDuesConfig,
    addPayment,
    editPayment,
    cancelPayment,
    addCashTransaction,
    cancelCashTransaction,
    updateGeneralSettings,
    importBackupData,
    resetAllData,
    loadSampleData,
  };
}
