import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { createDemoSnapshot, createEmptySnapshot, DEFAULT_SETTINGS } from '../core/seed'
import type {
  Account,
  Attachment,
  Budget,
  Category,
  MoneyMapDatabaseSnapshot,
  Reminder,
  SavingsGoal,
  Subscription,
  Transaction,
  UserSettings,
} from '../core/types'

const DB_NAME = 'moneymap-local-db'
const DB_VERSION = 1

interface MoneyMapDB extends DBSchema {
  accounts: { key: string; value: Account }
  categories: { key: string; value: Category }
  transactions: { key: string; value: Transaction; indexes: { 'by-date': string; 'by-account': string } }
  budgets: { key: string; value: Budget }
  savingsGoals: { key: string; value: SavingsGoal }
  subscriptions: { key: string; value: Subscription }
  reminders: { key: string; value: Reminder }
  attachments: { key: string; value: Attachment }
  settings: { key: string; value: UserSettings }
}

let dbPromise: Promise<IDBPDatabase<MoneyMapDB>> | null = null

export function getMoneyMapDB(): Promise<IDBPDatabase<MoneyMapDB>> {
  if (!dbPromise) {
    dbPromise = openDB<MoneyMapDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('accounts')) {
          db.createObjectStore('accounts', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('categories')) {
          db.createObjectStore('categories', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('transactions')) {
          const txStore = db.createObjectStore('transactions', { keyPath: 'id' })
          txStore.createIndex('by-date', 'date')
          txStore.createIndex('by-account', 'accountId')
        }
        if (!db.objectStoreNames.contains('budgets')) {
          db.createObjectStore('budgets', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('savingsGoals')) {
          db.createObjectStore('savingsGoals', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('subscriptions')) {
          db.createObjectStore('subscriptions', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('reminders')) {
          db.createObjectStore('reminders', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('attachments')) {
          db.createObjectStore('attachments', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' })
        }
      },
    })
  }
  return dbPromise
}

export async function loadAllData(): Promise<MoneyMapDatabaseSnapshot> {
  const db = await getMoneyMapDB()
  const existingSettings = await db.get('settings', 'default')

  // On very first visit, seed clearly labelled demo data so onboarding is immediate and rich
  if (!existingSettings) {
    const demo = createDemoSnapshot()
    await restoreFullSnapshot(demo)
    return demo
  }

  const [
    accounts,
    categories,
    transactions,
    budgets,
    savingsGoals,
    subscriptions,
    reminders,
    attachments,
  ] = await Promise.all([
    db.getAll('accounts'),
    db.getAll('categories'),
    db.getAll('transactions'),
    db.getAll('budgets'),
    db.getAll('savingsGoals'),
    db.getAll('subscriptions'),
    db.getAll('reminders'),
    db.getAll('attachments'),
  ])

  return {
    version: existingSettings.schemaVersion || 1,
    exportedAt: new Date().toISOString(),
    app: 'MoneyMap',
    accounts,
    categories,
    transactions,
    budgets,
    savingsGoals,
    subscriptions,
    reminders,
    attachments,
    settings: { ...DEFAULT_SETTINGS, ...existingSettings },
  }
}

export async function putRecord<K extends keyof MoneyMapDB & string>(
  storeName: K,
  record: MoneyMapDB[K]['value'],
): Promise<void> {
  const db = await getMoneyMapDB()
  await db.put(storeName as never, record as never)
}

export async function putManyRecords<K extends keyof MoneyMapDB & string>(
  storeName: K,
  records: MoneyMapDB[K]['value'][],
): Promise<void> {
  const db = await getMoneyMapDB()
  const tx = db.transaction(storeName as never, 'readwrite')
  const store = tx.store as unknown as { put: (value: unknown) => Promise<unknown> }
  await Promise.all(records.map((r) => store.put(r)))
  await tx.done
}

export async function deleteRecord<K extends keyof MoneyMapDB & string>(
  storeName: K,
  key: string,
): Promise<void> {
  const db = await getMoneyMapDB()
  await db.delete(storeName as never, key as never)
}

export async function restoreFullSnapshot(snapshot: MoneyMapDatabaseSnapshot): Promise<void> {
  const db = await getMoneyMapDB()
  const storeNames = [
    'accounts',
    'categories',
    'transactions',
    'budgets',
    'savingsGoals',
    'subscriptions',
    'reminders',
    'attachments',
    'settings',
  ] as const

  const tx = db.transaction(storeNames, 'readwrite')
  for (const name of storeNames) {
    await tx.objectStore(name).clear()
  }

  await Promise.all([
    ...snapshot.accounts.map((r) => tx.objectStore('accounts').put(r)),
    ...snapshot.categories.map((r) => tx.objectStore('categories').put(r)),
    ...snapshot.transactions.map((r) => tx.objectStore('transactions').put(r)),
    ...snapshot.budgets.map((r) => tx.objectStore('budgets').put(r)),
    ...snapshot.savingsGoals.map((r) => tx.objectStore('savingsGoals').put(r)),
    ...snapshot.subscriptions.map((r) => tx.objectStore('subscriptions').put(r)),
    ...snapshot.reminders.map((r) => tx.objectStore('reminders').put(r)),
    ...(snapshot.attachments ?? []).map((r) => tx.objectStore('attachments').put(r)),
    tx.objectStore('settings').put({ ...DEFAULT_SETTINGS, ...snapshot.settings, id: 'default' }),
  ])

  await tx.done
}

export async function clearAllToEmpty(
  baseCurrency: UserSettings['baseCurrency'] = 'INR',
): Promise<MoneyMapDatabaseSnapshot> {
  const empty = createEmptySnapshot(baseCurrency)
  await restoreFullSnapshot(empty)
  return empty
}
