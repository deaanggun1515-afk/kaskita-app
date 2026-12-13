import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CalendarClock,
  CreditCard,
  FileBarChart2,
  LayoutDashboard,
  Lock,
  Menu,
  Plus,
  Settings,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { MenuPage } from '../types';

interface LayoutProps {
  activePage: MenuPage;
  onNavigate: (page: MenuPage) => void;
  organizationName: string;
  treasurerName: string;
  hasPin: boolean;
  onLockApp: () => void;
  onQuickRecordPayment: () => void;
  unpaidCount: number;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: MenuPage;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'members', label: 'Data Anggota', icon: Users },
  { id: 'dues', label: 'Iuran Rutin', icon: CalendarClock },
  { id: 'payments', label: 'Pembayaran', icon: CreditCard },
  { id: 'unpaid', label: 'Anggota Belum Membayar', icon: AlertTriangle },
  { id: 'cashflow', label: 'Pemasukan & Pengeluaran', icon: ArrowLeftRight },
  { id: 'reports', label: 'Laporan Keuangan', icon: FileBarChart2 },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
];

export const Layout: React.FC<LayoutProps> = ({
  activePage,
  onNavigate,
  organizationName,
  treasurerName,
  hasPin,
  onLockApp,
  onQuickRecordPayment,
  unpaidCount,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentNav = NAV_ITEMS.find((item) => item.id === activePage) ?? NAV_ITEMS[0];

  const handleSelect = (page: MenuPage) => {
    onNavigate(page);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-[272px] lg:flex-col lg:fixed lg:inset-y-0 bg-[#0F294A] text-white border-r border-[#0B1F3A]">
        <div className="px-6 py-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#16A34A] text-white">
              <Wallet className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="block text-lg font-bold tracking-tight text-white whitespace-nowrap">
                KasKita
              </span>
              <span className="block truncate text-xs text-slate-300">{organizationName}</span>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`flex w-full min-h-[42px] items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-left text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#16A34A] text-white shadow-sm'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'unpaid' && unpaidCount > 0 && (
                  <span
                    className={`font-mono-num text-xs font-semibold shrink-0 ${
                      isActive ? 'text-white' : 'text-amber-300'
                    }`}
                  >
                    {unpaidCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 px-5 py-4 text-xs text-slate-300 space-y-1">
          <p className="font-medium text-white truncate">Bendahara: {treasurerName}</p>
          <p className="text-slate-400">Penyimpanan lokal perangkat aktif</p>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[#0F294A] text-white shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#16A34A]">
                  <Wallet className="h-4 w-4 text-white" />
                </div>
                <span className="font-bold text-base truncate">KasKita</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`flex w-full min-h-[44px] items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-left text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[#16A34A] text-white'
                        : 'text-slate-200 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.id === 'unpaid' && unpaidCount > 0 && (
                      <span className="font-mono-num text-xs font-semibold text-amber-300">
                        {unpaidCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-white/10 px-5 py-4 text-xs text-slate-300">
              <p className="font-medium text-white truncate">{organizationName}</p>
              <p className="text-slate-400 mt-0.5 truncate">Bendahara: {treasurerName}</p>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-[272px]">
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8 h-16">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka navigasi"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base sm:text-lg font-bold text-[#0F294A]">
                {currentNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {hasPin && (
              <button
                type="button"
                onClick={onLockApp}
                title="Kunci layar keuangan"
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Lock className="h-4 w-4 text-[#0F294A]" />
                <span className="hidden sm:inline">Kunci</span>
              </button>
            )}
            <button
              type="button"
              onClick={onQuickRecordPayment}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#16A34A] px-3.5 sm:px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#15803D] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>Catat Pembayaran</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-[1280px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
