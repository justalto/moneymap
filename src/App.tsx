import { useState } from 'react'
import { CommandSearch } from './components/CommandSearch'
import { Layout } from './components/Layout'
import { TransactionModal } from './components/TransactionModal'
import type { NavPage, Transaction, TransactionType } from './core/types'
import { AccountsPage } from './pages/AccountsPage'
import { BudgetsPage } from './pages/BudgetsPage'
import { CalendarPage } from './pages/CalendarPage'
import { CategoriesPage } from './pages/CategoriesPage'
import { DashboardPage } from './pages/DashboardPage'
import { ExpensesPage } from './pages/ExpensesPage'
import { ForecastPage } from './pages/ForecastPage'
import { ImportExportPage } from './pages/ImportExportPage'
import { IncomePage } from './pages/IncomePage'
import { ReportsPage } from './pages/ReportsPage'
import { SavingsGoalsPage } from './pages/SavingsGoalsPage'
import { SettingsPage } from './pages/SettingsPage'
import { SubscriptionsPage } from './pages/SubscriptionsPage'
import { TransactionsPage } from './pages/TransactionsPage'
import { MoneyMapProvider, useMoneyMap } from './storage/store'

function MoneyMapShell() {
  const { loaded } = useMoneyMap()
  const [activePage, setActivePage] = useState<NavPage>('dashboard')
  const [searchOpen, setSearchOpen] = useState(false)

  const [txModalOpen, setTxModalOpen] = useState(false)
  const [txModalMode, setTxModalMode] = useState<'create' | 'edit' | 'duplicate'>('create')
  const [txModalDefaultType, setTxModalDefaultType] = useState<TransactionType>('expense')
  const [editingTx, setEditingTx] = useState<Transaction | null>(null)

  const openAddTx = (type: TransactionType = 'expense') => {
    setEditingTx(null)
    setTxModalMode('create')
    setTxModalDefaultType(type)
    setTxModalOpen(true)
  }

  const openEditTx = (tx: Transaction) => {
    setEditingTx(tx)
    setTxModalMode('edit')
    setTxModalDefaultType(tx.type)
    setTxModalOpen(true)
  }

  const openDuplicateTx = (tx: Transaction) => {
    setEditingTx(tx)
    setTxModalMode('duplicate')
    setTxModalDefaultType(tx.type)
    setTxModalOpen(true)
  }

  if (!loaded) {
    return (
      <div
        className="min-h-dvh flex flex-col items-center justify-center gap-3"
        style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-secondary)' }}
      >
        <div
          className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin"
          style={{ borderColor: 'var(--accent-emerald)', borderTopColor: 'transparent' }}
        />
        <span className="text-sm font-medium">Opening your local MoneyMap vault…</span>
      </div>
    )
  }

  return (
    <Layout
      activePage={activePage}
      onNavigate={setActivePage}
      onOpenSearch={() => setSearchOpen(true)}
      onOpenAddTransaction={() => openAddTx('expense')}
    >
      {activePage === 'dashboard' && (
        <DashboardPage onNavigate={setActivePage} onOpenAddTransaction={() => openAddTx('expense')} />
      )}
      {activePage === 'transactions' && (
        <TransactionsPage
          onAdd={() => openAddTx('expense')}
          onEdit={openEditTx}
          onDuplicate={openDuplicateTx}
        />
      )}
      {activePage === 'income' && (
        <IncomePage onAddIncome={() => openAddTx('income')} onEdit={openEditTx} />
      )}
      {activePage === 'expenses' && (
        <ExpensesPage onAddExpense={() => openAddTx('expense')} onEdit={openEditTx} />
      )}
      {activePage === 'budgets' && <BudgetsPage />}
      {activePage === 'categories' && <CategoriesPage />}
      {activePage === 'accounts' && <AccountsPage onAddTransfer={() => openAddTx('transfer')} />}
      {activePage === 'savings' && <SavingsGoalsPage />}
      {activePage === 'subscriptions' && <SubscriptionsPage />}
      {activePage === 'calendar' && <CalendarPage />}
      {activePage === 'reports' && <ReportsPage />}
      {activePage === 'forecast' && <ForecastPage />}
      {activePage === 'import-export' && <ImportExportPage />}
      {activePage === 'settings' && <SettingsPage />}

      <CommandSearch
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={setActivePage}
      />

      <TransactionModal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        initialTransaction={editingTx}
        mode={txModalMode}
        defaultType={txModalDefaultType}
      />
    </Layout>
  )
}

export default function App() {
  return (
    <MoneyMapProvider>
      <MoneyMapShell />
    </MoneyMapProvider>
  )
}
