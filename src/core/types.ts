import type { CurrencyCode } from './money'

export type ThemePreference = 'dark' | 'light' | 'system'

export type NavPage =
  | 'dashboard'
  | 'transactions'
  | 'income'
  | 'expenses'
  | 'budgets'
  | 'categories'
  | 'accounts'
  | 'savings'
  | 'subscriptions'
  | 'calendar'
  | 'reports'
  | 'forecast'
  | 'import-export'
  | 'settings'

export type AccountType =
  | 'cash'
  | 'savings'
  | 'current'
  | 'credit_card'
  | 'digital_wallet'
  | 'other'

export type TransactionType =
  | 'income'
  | 'expense'
  | 'transfer'
  | 'refund'
  | 'adjustment'

export type CategoryKind = 'income' | 'expense' | 'both'

export type BudgetPeriod = 'weekly' | 'monthly' | 'annual' | 'custom'

export type BillingFrequency = 'weekly' | 'monthly' | 'quarterly' | 'annual'

export type SubscriptionStatus = 'active' | 'cancelled'

export type IncomeStatus = 'received' | 'expected'

export type ReminderType =
  | 'expected_income'
  | 'bill'
  | 'subscription'
  | 'budget_review'
  | 'savings_milestone'
  | 'custom'

export interface Account {
  id: string
  name: string
  type: AccountType
  currency: CurrencyCode
  /** Opening balance stored in integer minor units (may be negative for credit cards/overdrafts) */
  openingBalanceMinor: number
  notes: string
  color: string
  archived?: boolean
  createdAt: string
  updatedAt: string
}

export interface Category {
  id: string
  name: string
  kind: CategoryKind
  color: string
  icon: string
  parentId?: string | null
  isDefault?: boolean
  /** Optional spending classification for analytics */
  isFixed?: boolean
  /** Optional category-level monthly spending limit in minor units */
  monthlyLimitMinor?: number | null
  createdAt: string
}

export interface Transaction {
  id: string
  type: TransactionType
  /** Stored as positive integer minor units (except adjustment, which may be negative) */
  amountMinor: number
  currency: CurrencyCode
  /** Local ISO calendar date YYYY-MM-DD */
  date: string
  description: string
  categoryId: string
  accountId: string
  /** Required when type === 'transfer' */
  toAccountId?: string | null
  merchant?: string
  notes: string
  tags: string[]
  /** Distinguishes received income from expected future income */
  status?: IncomeStatus
  /** Whether this transaction represents a recurring entry */
  isRecurring?: boolean
  /** Whether this is a fixed commitment (rent, insurance, loan) */
  isFixed?: boolean
  /** Linked receipt attachment ID stored locally in IndexedDB */
  attachmentId?: string | null
  /** Optional source reference for deduplication on import */
  externalRef?: string | null
  createdAt: string
  updatedAt: string
}

export interface Budget {
  id: string
  name: string
  period: BudgetPeriod
  /** null means overall spending budget across all expense categories */
  categoryId: string | null
  limitMinor: number
  currency: CurrencyCode
  startDate?: string
  endDate?: string
  /** Configurable alert thresholds (e.g. [50, 75, 90, 100]) */
  alertThresholds: number[]
  notes: string
  createdAt: string
  updatedAt: string
}

export interface GoalContribution {
  id: string
  amountMinor: number
  date: string
  note: string
}

export interface SavingsGoal {
  id: string
  name: string
  targetMinor: number
  currentMinor: number
  targetDate: string
  currency: CurrencyCode
  description: string
  color: string
  contributions: GoalContribution[]
  createdAt: string
  updatedAt: string
}

export interface Subscription {
  id: string
  name: string
  provider: string
  costMinor: number
  frequency: BillingFrequency
  nextPaymentDate: string
  currency: CurrencyCode
  accountId: string
  categoryId: string
  status: SubscriptionStatus
  reminderEnabled: boolean
  notes: string
  history: { date: string; amountMinor: number; note: string }[]
  createdAt: string
  updatedAt: string
}

export interface Reminder {
  id: string
  title: string
  type: ReminderType
  date: string
  amountMinor?: number | null
  currency: CurrencyCode
  recurring: 'none' | 'monthly' | 'annual'
  completed: boolean
  notes: string
  createdAt: string
}

export interface Attachment {
  id: string
  name: string
  mimeType: string
  sizeBytes: number
  /** Local data URL stored in IndexedDB (never uploaded) */
  dataUrl: string
  createdAt: string
}

export interface UserSettings {
  id: 'default'
  baseCurrency: CurrencyCode
  theme: ThemePreference
  /** Opt-in flag for in-app budget threshold alerts (never fires without consent) */
  budgetAlertsEnabled: boolean
  /** Opt-in flag for subscription renewal reminders */
  subscriptionRemindersEnabled: boolean
  /** Target savings rate (%) for insights & reports */
  savingsRateTarget: number
  /** Indicates whether currently loaded data is demo sample data */
  isDemoData: boolean
  /** IDs of dismissed smart financial insights */
  dismissedInsightIds: string[]
  /** Schema migration version */
  schemaVersion: number
  updatedAt: string
}

export interface MoneyMapDatabaseSnapshot {
  version: number
  exportedAt: string
  app: 'MoneyMap'
  accounts: Account[]
  categories: Category[]
  transactions: Transaction[]
  budgets: Budget[]
  savingsGoals: SavingsGoal[]
  subscriptions: Subscription[]
  reminders: Reminder[]
  attachments: Attachment[]
  settings: UserSettings
}

export interface AppState {
  accounts: Account[]
  categories: Category[]
  transactions: Transaction[]
  budgets: Budget[]
  savingsGoals: SavingsGoal[]
  subscriptions: Subscription[]
  reminders: Reminder[]
  attachments: Attachment[]
  settings: UserSettings
  loaded: boolean
}
