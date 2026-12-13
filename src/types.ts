export type MenuPage =
  | 'dashboard'
  | 'members'
  | 'dues'
  | 'payments'
  | 'unpaid'
  | 'cashflow'
  | 'reports'
  | 'settings';

export type MemberStatus = 'aktif' | 'tidak_aktif';
export type BillingFrequency = 'mingguan' | 'bulanan';
export type PaymentTransactionStatus = 'berhasil' | 'dibatalkan';
export type MemberDuesStatus =
  | 'Lunas'
  | 'Pembayaran Sebagian'
  | 'Belum Membayar'
  | 'Terlambat';

export type CashTransactionType = 'pemasukan' | 'pengeluaran';
export type CashTransactionStatus = 'aktif' | 'dibatalkan';

export interface Member {
  id: string;
  memberNumber: string;
  fullName: string;
  division: string;
  phone: string;
  status: MemberStatus;
  createdAt: string;
}

export interface DuesPeriod {
  id: string;
  label: string;
  frequency: BillingFrequency;
  nominal: number;
  dueDate: string; // YYYY-MM-DD
  createdAt: string;
}

export interface DuesChangeHistory {
  id: string;
  changedAt: string;
  previousNominal: number;
  newNominal: number;
  previousFrequency: BillingFrequency;
  newFrequency: BillingFrequency;
  previousDueDay: number;
  newDueDay: number;
  note: string;
}

export interface PaymentEditLog {
  editedAt: string;
  previousAmount: number;
  newAmount: number;
  previousDate: string;
  newDate: string;
  previousNote: string;
  newNote: string;
  reason: string;
}

export interface Payment {
  id: string;
  memberId: string;
  memberName: string;
  periodId: string;
  periodLabel: string;
  amount: number;
  paymentDate: string; // YYYY-MM-DD
  note: string;
  status: PaymentTransactionStatus;
  createdAt: string;
  updatedAt: string;
  editHistory: PaymentEditLog[];
  cancelReason?: string;
}

export interface CashTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  type: CashTransactionType;
  category: string;
  description: string;
  amount: number;
  receiptNote: string;
  linkedPaymentId?: string;
  status: CashTransactionStatus;
  createdAt: string;
  cancelReason?: string;
}

export interface AppSettings {
  organizationName: string;
  treasurerName: string;
  initialBalance: number;
  duesAmount: number;
  billingFrequency: BillingFrequency;
  dueDay: number; // 1-31 for bulanan, 1-7 for mingguan
  pinHash: string | null;
  lockOnReload: boolean;
}

export interface KasKitaData {
  settings: AppSettings;
  members: Member[];
  periods: DuesPeriod[];
  duesHistory: DuesChangeHistory[];
  payments: Payment[];
  cashTransactions: CashTransaction[];
}

export interface MemberPeriodSummary {
  member: Member;
  period: DuesPeriod;
  requiredAmount: number;
  paidAmount: number;
  remainingAmount: number;
  lastPaymentDate: string | null;
  status: MemberDuesStatus;
  paymentCount: number;
}
