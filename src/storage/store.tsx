import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { createDemoSnapshot, DEFAULT_SETTINGS } from '../core/seed'
import type {
  Account,
  AppState,
  Attachment,
  Budget,
  Category,
  MoneyMapDatabaseSnapshot,
  Reminder,
  SavingsGoal,
  Subscription,
  ThemePreference,
  Transaction,
  UserSettings,
} from '../core/types'
import {
  clearAllToEmpty,
  deleteRecord,
  loadAllData,
  putManyRecords,
  putRecord,
  restoreFullSnapshot,
} from './db'

// eslint-disable-next-line react-refresh/only-export-components
export function applyThemeToDocument(theme: ThemePreference): void {
  try {
    localStorage.setItem('moneymap-theme', theme)
  } catch {
    // Ignore storage quota / privacy mode errors
  }

  const meta = document.querySelector('meta[name="color-scheme"]')
  const metaContent = theme === 'system' ? 'light dark' : theme
  if (meta) meta.setAttribute('content', metaContent)

  const resolved =
    theme === 'system'
      ? window.matchMedia('(prefers-color-scheme: light)').matches
        ? 'light'
        : 'dark'
      : theme
  document.documentElement.dataset.theme = resolved
}

export interface ToastMessage {
  id: string
  text: string
  tone: 'success' | 'info' | 'error'
}

interface MoneyMapContextValue extends AppState {
  toasts: ToastMessage[]
  notify: (text: string, tone?: ToastMessage['tone']) => void
  dismissToast: (id: string) => void

  // Accounts
  upsertAccount: (account: Account) => Promise<void>
  removeAccount: (id: string) => Promise<void>

  // Transactions
  upsertTransaction: (tx: Transaction, attachment?: Attachment | null) => Promise<void>
  importTransactions: (txs: Transaction[]) => Promise<void>
  removeTransaction: (id: string) => Promise<void>

  // Categories
  upsertCategory: (cat: Category) => Promise<void>
  removeCategory: (id: string) => Promise<void>

  // Budgets
  upsertBudget: (budget: Budget) => Promise<void>
  removeBudget: (id: string) => Promise<void>

  // Savings Goals
  upsertGoal: (goal: SavingsGoal) => Promise<void>
  removeGoal: (id: string) => Promise<void>

  // Subscriptions
  upsertSubscription: (sub: Subscription) => Promise<void>
  removeSubscription: (id: string) => Promise<void>

  // Reminders
  upsertReminder: (rem: Reminder) => Promise<void>
  removeReminder: (id: string) => Promise<void>

  // Attachments
  getAttachment: (id: string | null | undefined) => Attachment | undefined
  removeAttachment: (id: string) => Promise<void>

  // Settings & Data Management
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>
  dismissInsight: (insightId: string) => Promise<void>
  exportSnapshot: () => MoneyMapDatabaseSnapshot
  restoreSnapshot: (snapshot: MoneyMapDatabaseSnapshot) => Promise<void>
  loadDemoData: () => Promise<void>
  clearAllData: () => Promise<void>
}

const initialState: AppState = {
  accounts: [],
  categories: [],
  transactions: [],
  budgets: [],
  savingsGoals: [],
  subscriptions: [],
  reminders: [],
  attachments: [],
  settings: DEFAULT_SETTINGS,
  loaded: false,
}

const MoneyMapContext = createContext<MoneyMapContextValue | null>(null)

export function MoneyMapProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(initialState)
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3600)
  }, [])

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  // Initial load from IndexedDB
  useEffect(() => {
    let active = true
    loadAllData()
      .then((snap) => {
        if (!active) return
        setState({
          accounts: snap.accounts,
          categories: snap.categories,
          transactions: snap.transactions,
          budgets: snap.budgets,
          savingsGoals: snap.savingsGoals,
          subscriptions: snap.subscriptions,
          reminders: snap.reminders,
          attachments: snap.attachments ?? [],
          settings: snap.settings,
          loaded: true,
        })
        applyThemeToDocument(snap.settings.theme)
      })
      .catch((err) => {
        console.error('Failed to load MoneyMap IndexedDB:', err)
        if (!active) return
        setState((prev) => ({ ...prev, loaded: true }))
        notify('Could not open local browser storage. Changes may not persist.', 'error')
      })
    return () => {
      active = false
    }
  }, [notify])

  // Sync theme changes across tabs & system preference changes
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'moneymap-theme' && (e.newValue === 'dark' || e.newValue === 'light' || e.newValue === 'system')) {
        applyThemeToDocument(e.newValue)
      }
    }
    const mq = window.matchMedia('(prefers-color-scheme: light)')
    const onMedia = () => {
      if (state.settings.theme === 'system') applyThemeToDocument('system')
    }
    window.addEventListener('storage', onStorage)
    mq.addEventListener('change', onMedia)
    return () => {
      window.removeEventListener('storage', onStorage)
      mq.removeEventListener('change', onMedia)
    }
  }, [state.settings.theme])

  const upsertById = <T extends { id: string }>(list: T[], item: T): T[] => {
    const idx = list.findIndex((x) => x.id === item.id)
    if (idx === -1) return [...list, item]
    const copy = [...list]
    copy[idx] = item
    return copy
  }

  const upsertAccount = useCallback(async (account: Account) => {
    await putRecord('accounts', account)
    setState((prev) => ({ ...prev, accounts: upsertById(prev.accounts, account) }))
  }, [])

  const removeAccount = useCallback(async (id: string) => {
    await deleteRecord('accounts', id)
    setState((prev) => ({ ...prev, accounts: prev.accounts.filter((a) => a.id !== id) }))
  }, [])

  const upsertTransaction = useCallback(
    async (tx: Transaction, attachment?: Attachment | null) => {
      if (attachment) {
        await putRecord('attachments', attachment)
      }
      await putRecord('transactions', tx)
      setState((prev) => ({
        ...prev,
        transactions: upsertById(prev.transactions, tx),
        attachments: attachment ? upsertById(prev.attachments, attachment) : prev.attachments,
      }))
    },
    [],
  )

  const importTransactions = useCallback(async (txs: Transaction[]) => {
    if (txs.length === 0) return
    await putManyRecords('transactions', txs)
    setState((prev) => ({
      ...prev,
      transactions: [...prev.transactions, ...txs],
    }))
  }, [])

  const removeTransaction = useCallback(async (id: string) => {
    await deleteRecord('transactions', id)
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }))
  }, [])

  const upsertCategory = useCallback(async (cat: Category) => {
    await putRecord('categories', cat)
    setState((prev) => ({ ...prev, categories: upsertById(prev.categories, cat) }))
  }, [])

  const removeCategory = useCallback(async (id: string) => {
    await deleteRecord('categories', id)
    setState((prev) => ({ ...prev, categories: prev.categories.filter((c) => c.id !== id) }))
  }, [])

  const upsertBudget = useCallback(async (budget: Budget) => {
    await putRecord('budgets', budget)
    setState((prev) => ({ ...prev, budgets: upsertById(prev.budgets, budget) }))
  }, [])

  const removeBudget = useCallback(async (id: string) => {
    await deleteRecord('budgets', id)
    setState((prev) => ({ ...prev, budgets: prev.budgets.filter((b) => b.id !== id) }))
  }, [])

  const upsertGoal = useCallback(async (goal: SavingsGoal) => {
    await putRecord('savingsGoals', goal)
    setState((prev) => ({ ...prev, savingsGoals: upsertById(prev.savingsGoals, goal) }))
  }, [])

  const removeGoal = useCallback(async (id: string) => {
    await deleteRecord('savingsGoals', id)
    setState((prev) => ({ ...prev, savingsGoals: prev.savingsGoals.filter((g) => g.id !== id) }))
  }, [])

  const upsertSubscription = useCallback(async (sub: Subscription) => {
    await putRecord('subscriptions', sub)
    setState((prev) => ({ ...prev, subscriptions: upsertById(prev.subscriptions, sub) }))
  }, [])

  const removeSubscription = useCallback(async (id: string) => {
    await deleteRecord('subscriptions', id)
    setState((prev) => ({
      ...prev,
      subscriptions: prev.subscriptions.filter((s) => s.id !== id),
    }))
  }, [])

  const upsertReminder = useCallback(async (rem: Reminder) => {
    await putRecord('reminders', rem)
    setState((prev) => ({ ...prev, reminders: upsertById(prev.reminders, rem) }))
  }, [])

  const removeReminder = useCallback(async (id: string) => {
    await deleteRecord('reminders', id)
    setState((prev) => ({ ...prev, reminders: prev.reminders.filter((r) => r.id !== id) }))
  }, [])

  const getAttachment = useCallback(
    (id: string | null | undefined) => {
      if (!id) return undefined
      return state.attachments.find((a) => a.id === id)
    },
    [state.attachments],
  )

  const removeAttachment = useCallback(async (id: string) => {
    await deleteRecord('attachments', id)
    setState((prev) => ({ ...prev, attachments: prev.attachments.filter((a) => a.id !== id) }))
  }, [])

  const updateSettings = useCallback(async (patch: Partial<UserSettings>) => {
    let nextSettings: UserSettings | null = null
    setState((prev) => {
      nextSettings = { ...prev.settings, ...patch, id: 'default', updatedAt: new Date().toISOString() }
      return { ...prev, settings: nextSettings }
    })
    if (patch.theme) applyThemeToDocument(patch.theme)
    if (nextSettings) {
      await putRecord('settings', nextSettings)
    }
  }, [])

  const dismissInsight = useCallback(async (insightId: string) => {
    let updated: UserSettings | null = null
    setState((prev) => {
      if (prev.settings.dismissedInsightIds.includes(insightId)) return prev
      updated = {
        ...prev.settings,
        dismissedInsightIds: [...prev.settings.dismissedInsightIds, insightId],
        updatedAt: new Date().toISOString(),
      }
      return { ...prev, settings: updated }
    })
    if (updated) await putRecord('settings', updated)
  }, [])

  const exportSnapshot = useCallback((): MoneyMapDatabaseSnapshot => {
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      app: 'MoneyMap',
      accounts: state.accounts,
      categories: state.categories,
      transactions: state.transactions,
      budgets: state.budgets,
      savingsGoals: state.savingsGoals,
      subscriptions: state.subscriptions,
      reminders: state.reminders,
      attachments: state.attachments,
      settings: state.settings,
    }
  }, [state])

  const restoreSnapshot = useCallback(async (snapshot: MoneyMapDatabaseSnapshot) => {
    await restoreFullSnapshot(snapshot)
    applyThemeToDocument(snapshot.settings.theme)
    setState({
      accounts: snapshot.accounts,
      categories: snapshot.categories,
      transactions: snapshot.transactions,
      budgets: snapshot.budgets,
      savingsGoals: snapshot.savingsGoals,
      subscriptions: snapshot.subscriptions,
      reminders: snapshot.reminders,
      attachments: snapshot.attachments ?? [],
      settings: snapshot.settings,
      loaded: true,
    })
  }, [])

  const loadDemoData = useCallback(async () => {
    const demo = createDemoSnapshot()
    await restoreSnapshot(demo)
    notify('Demo sample data loaded locally.')
  }, [notify, restoreSnapshot])

  const clearAllData = useCallback(async () => {
    const empty = await clearAllToEmpty(state.settings.baseCurrency)
    setState({
      accounts: empty.accounts,
      categories: empty.categories,
      transactions: empty.transactions,
      budgets: empty.budgets,
      savingsGoals: empty.savingsGoals,
      subscriptions: empty.subscriptions,
      reminders: empty.reminders,
      attachments: empty.attachments,
      settings: empty.settings,
      loaded: true,
    })
    notify('All local data cleared. Fresh workspace ready.')
  }, [notify, state.settings.baseCurrency])

  const value = useMemo<MoneyMapContextValue>(
    () => ({
      ...state,
      toasts,
      notify,
      dismissToast,
      upsertAccount,
      removeAccount,
      upsertTransaction,
      importTransactions,
      removeTransaction,
      upsertCategory,
      removeCategory,
      upsertBudget,
      removeBudget,
      upsertGoal,
      removeGoal,
      upsertSubscription,
      removeSubscription,
      upsertReminder,
      removeReminder,
      getAttachment,
      removeAttachment,
      updateSettings,
      dismissInsight,
      exportSnapshot,
      restoreSnapshot,
      loadDemoData,
      clearAllData,
    }),
    [
      state,
      toasts,
      notify,
      dismissToast,
      upsertAccount,
      removeAccount,
      upsertTransaction,
      importTransactions,
      removeTransaction,
      upsertCategory,
      removeCategory,
      upsertBudget,
      removeBudget,
      upsertGoal,
      removeGoal,
      upsertSubscription,
      removeSubscription,
      upsertReminder,
      removeReminder,
      getAttachment,
      removeAttachment,
      updateSettings,
      dismissInsight,
      exportSnapshot,
      restoreSnapshot,
      loadDemoData,
      clearAllData,
    ],
  )

  return <MoneyMapContext.Provider value={value}>{children}</MoneyMapContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useMoneyMap(): MoneyMapContextValue {
  const ctx = useContext(MoneyMapContext)
  if (!ctx) throw new Error('useMoneyMap must be used inside MoneyMapProvider')
  return ctx
}
