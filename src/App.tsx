/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useMemo, useState } from 'react';
import { MenuPage } from './types';
import { useKasKitaStore } from './store/useKasKitaStore';
import { Layout } from './components/Layout';
import { LockScreen } from './components/LockScreen';
import { DashboardPage } from './pages/DashboardPage';
import { MembersPage } from './pages/MembersPage';
import { DuesPage } from './pages/DuesPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { UnpaidMembersPage } from './pages/UnpaidMembersPage';
import { CashflowPage } from './pages/CashflowPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

export default function App() {
  const {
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
  } = useKasKitaStore();

  const [activePage, setActivePage] = useState<MenuPage>('dashboard');
  const [isLocked, setIsLocked] = useState<boolean>(
    () => Boolean(data.settings.pinHash && data.settings.lockOnReload)
  );
  const [paymentPrefill, setPaymentPrefill] = useState<{
    memberId?: string;
    periodId?: string;
  } | null>(null);

  const handleQuickRecordPayment = useCallback(
    (memberId?: string, periodId?: string) => {
      if (memberId || periodId) {
        setPaymentPrefill({ memberId, periodId });
      }
      setActivePage('payments');
    },
    []
  );

  const clearPrefill = useCallback(() => {
    setPaymentPrefill(null);
  }, []);

  const currentPeriodUnpaidCount = useMemo(() => {
    const latestPeriod = data.periods[0];
    if (!latestPeriod) return 0;
    return getMemberPeriodSummaries(latestPeriod.id).filter(
      (s) => s.remainingAmount > 0
    ).length;
  }, [data.periods, getMemberPeriodSummaries]);

  if (isLocked && data.settings.pinHash) {
    return (
      <LockScreen
        organizationName={data.settings.organizationName}
        treasurerName={data.settings.treasurerName}
        expectedPinHash={data.settings.pinHash}
        onUnlock={() => setIsLocked(false)}
      />
    );
  }

  return (
    <Layout
      activePage={activePage}
      onNavigate={setActivePage}
      organizationName={data.settings.organizationName}
      treasurerName={data.settings.treasurerName}
      hasPin={Boolean(data.settings.pinHash)}
      onLockApp={() => setIsLocked(true)}
      onQuickRecordPayment={() => handleQuickRecordPayment()}
      unpaidCount={currentPeriodUnpaidCount}
    >
      {activePage === 'dashboard' && (
        <DashboardPage
          organizationName={data.settings.organizationName}
          treasurerName={data.settings.treasurerName}
          financialSummary={financialSummary}
          members={data.members}
          periods={data.periods}
          cashTransactions={data.cashTransactions}
          totalArrearsAllPeriods={totalArrearsAllPeriods}
          getMemberPeriodSummaries={getMemberPeriodSummaries}
          onNavigate={setActivePage}
          onQuickRecordPayment={handleQuickRecordPayment}
        />
      )}

      {activePage === 'members' && (
        <MembersPage
          members={data.members}
          onAddMember={addMember}
          onUpdateMember={updateMember}
          onDeleteMember={deleteMember}
        />
      )}

      {activePage === 'dues' && (
        <DuesPage
          settings={data.settings}
          periods={data.periods}
          duesHistory={data.duesHistory}
          onUpdateDuesConfig={updateDuesConfig}
          onAddPeriod={addPeriod}
          onUpdatePeriod={updatePeriod}
        />
      )}

      {activePage === 'payments' && (
        <PaymentsPage
          organizationName={data.settings.organizationName}
          treasurerName={data.settings.treasurerName}
          members={data.members}
          periods={data.periods}
          payments={data.payments}
          getMemberPeriodSummaries={getMemberPeriodSummaries}
          prefillSelection={paymentPrefill}
          onClearPrefill={clearPrefill}
          onAddPayment={addPayment}
          onEditPayment={editPayment}
          onCancelPayment={cancelPayment}
        />
      )}

      {activePage === 'unpaid' && (
        <UnpaidMembersPage
          organizationName={data.settings.organizationName}
          treasurerName={data.settings.treasurerName}
          periods={data.periods}
          getMemberPeriodSummaries={getMemberPeriodSummaries}
          onQuickRecordPayment={(memberId, periodId) =>
            handleQuickRecordPayment(memberId, periodId)
          }
        />
      )}

      {activePage === 'cashflow' && (
        <CashflowPage
          financialSummary={financialSummary}
          cashTransactions={data.cashTransactions}
          onAddCashTransaction={addCashTransaction}
          onCancelCashTransaction={cancelCashTransaction}
        />
      )}

      {activePage === 'reports' && (
        <ReportsPage
          organizationName={data.settings.organizationName}
          treasurerName={data.settings.treasurerName}
          initialBalance={data.settings.initialBalance}
          cashTransactions={data.cashTransactions}
          payments={data.payments}
          periods={data.periods}
          getMemberPeriodSummaries={getMemberPeriodSummaries}
        />
      )}

      {activePage === 'settings' && (
        <SettingsPage
          data={data}
          onUpdateGeneralSettings={updateGeneralSettings}
          onUpdateDuesConfig={updateDuesConfig}
          onImportBackup={importBackupData}
          onResetAllData={resetAllData}
          onLoadSampleData={loadSampleData}
        />
      )}
    </Layout>
  );
}
