import { addDaysISO, addMonthsISO, pad2, todayISO } from './dates'
import type {
  Account,
  Budget,
  Category,
  MoneyMapDatabaseSnapshot,
  Reminder,
  SavingsGoal,
  Subscription,
  Transaction,
  UserSettings,
} from './types'

export const DEFAULT_SETTINGS: UserSettings = {
  id: 'default',
  baseCurrency: 'INR',
  theme: 'dark',
  budgetAlertsEnabled: true,
  subscriptionRemindersEnabled: true,
  savingsRateTarget: 25,
  isDemoData: true,
  dismissedInsightIds: [],
  schemaVersion: 1,
  updatedAt: new Date().toISOString(),
}

export function createDefaultCategories(): Category[] {
  const now = new Date().toISOString()
  return [
    // Expense categories
    { id: 'cat_food', name: 'Food', kind: 'expense', color: '#f97316', icon: 'Utensils', isDefault: true, isFixed: false, createdAt: now },
    { id: 'cat_groceries', name: 'Groceries', kind: 'expense', color: '#22c55e', icon: 'ShoppingBasket', isDefault: true, isFixed: false, createdAt: now },
    { id: 'cat_transport', name: 'Transport', kind: 'expense', color: '#0ea5e9', icon: 'Car', isDefault: true, isFixed: false, createdAt: now },
    { id: 'cat_rent', name: 'Rent', kind: 'expense', color: '#8b5cf6', icon: 'Home', isDefault: true, isFixed: true, createdAt: now },
    { id: 'cat_utilities', name: 'Utilities', kind: 'expense', color: '#eab308', icon: 'Zap', isDefault: true, isFixed: true, createdAt: now },
    { id: 'cat_shopping', name: 'Shopping', kind: 'expense', color: '#ec4899', icon: 'ShoppingBag', isDefault: true, isFixed: false, createdAt: now },
    { id: 'cat_entertainment', name: 'Entertainment', kind: 'expense', color: '#a855f7', icon: 'Film', isDefault: true, isFixed: false, createdAt: now },
    { id: 'cat_healthcare', name: 'Healthcare', kind: 'expense', color: '#ef4444', icon: 'HeartPulse', isDefault: true, isFixed: false, createdAt: now },
    { id: 'cat_education', name: 'Education', kind: 'expense', color: '#3b82f6', icon: 'GraduationCap', isDefault: true, isFixed: true, createdAt: now },
    { id: 'cat_travel', name: 'Travel', kind: 'expense', color: '#14b8a6', icon: 'Plane', isDefault: true, isFixed: false, createdAt: now },
    { id: 'cat_insurance', name: 'Insurance', kind: 'expense', color: '#6366f1', icon: 'ShieldCheck', isDefault: true, isFixed: true, createdAt: now },
    { id: 'cat_subscriptions', name: 'Subscriptions', kind: 'expense', color: '#f43f5e', icon: 'Repeat', isDefault: true, isFixed: true, createdAt: now },
    { id: 'cat_business', name: 'Business Expenses', kind: 'expense', color: '#64748b', icon: 'Briefcase', isDefault: true, isFixed: false, createdAt: now },
    { id: 'cat_other', name: 'Other', kind: 'both', color: '#94a3b8', icon: 'MoreHorizontal', isDefault: true, isFixed: false, createdAt: now },
    // Income categories
    { id: 'cat_salary', name: 'Salary', kind: 'income', color: '#10b981', icon: 'Landmark', isDefault: true, createdAt: now },
    { id: 'cat_freelance', name: 'Freelance Income', kind: 'income', color: '#06b6d4', icon: 'Laptop', isDefault: true, createdAt: now },
    { id: 'cat_business_inc', name: 'Business Income', kind: 'income', color: '#3b82f6', icon: 'Building2', isDefault: true, createdAt: now },
    { id: 'cat_rental', name: 'Rental Income', kind: 'income', color: '#8b5cf6', icon: 'KeyRound', isDefault: true, createdAt: now },
    { id: 'cat_interest', name: 'Interest', kind: 'income', color: '#14b8a6', icon: 'Percent', isDefault: true, createdAt: now },
    { id: 'cat_gifts', name: 'Gifts', kind: 'income', color: '#ec4899', icon: 'Gift', isDefault: true, createdAt: now },
    { id: 'cat_transfer', name: 'Internal Transfer', kind: 'both', color: '#64748b', icon: 'ArrowLeftRight', isDefault: true, createdAt: now },
  ]
}

function ymDate(baseISO: string, monthsOffset: number, day: number): string {
  const shifted = addMonthsISO(baseISO.slice(0, 7) + '-01', monthsOffset)
  const [y, m] = shifted.split('-').map(Number)
  const maxD = new Date(y, m, 0).getDate()
  return `${y}-${pad2(m)}-${pad2(Math.min(day, maxD))}`
}

/**
 * Generates a realistic, clearly-labelled demo dataset spanning the last 6 months
 * so new users can explore real calculated charts, budgets, forecasts, and insights.
 * Every monetary figure is stored in exact integer minor units (paise for INR, cents for USD).
 */
export function createDemoSnapshot(): MoneyMapDatabaseSnapshot {
  const now = new Date().toISOString()
  const ref = todayISO()
  const categories = createDefaultCategories()

  const accounts: Account[] = [
    {
      id: 'acc_hdfc',
      name: 'Primary Savings Account',
      type: 'savings',
      currency: 'INR',
      openingBalanceMinor: 18500000, // ₹1,85,000.00
      notes: 'Demo salary & everyday savings account (not connected to any bank).',
      color: '#10b981',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'acc_current',
      name: 'Checking / Bills Account',
      type: 'current',
      currency: 'INR',
      openingBalanceMinor: 4200000, // ₹42,000.00
      notes: 'Demo account used for rent, utilities, and recurring bills.',
      color: '#3b82f6',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'acc_cc',
      name: 'Rewards Credit Card',
      type: 'credit_card',
      currency: 'INR',
      openingBalanceMinor: -1150000, // -₹11,500.00
      notes: 'Demo credit card liability balance.',
      color: '#f06565',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'acc_wallet',
      name: 'UPI Digital Wallet',
      type: 'digital_wallet',
      currency: 'INR',
      openingBalanceMinor: 650000, // ₹6,500.00
      notes: 'Demo wallet for daily food, coffee, and metro rides.',
      color: '#8b5cf6',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'acc_cash',
      name: 'Cash in Hand',
      type: 'cash',
      currency: 'INR',
      openingBalanceMinor: 480000, // ₹4,800.00
      notes: 'Demo physical cash balance.',
      color: '#f59e0b',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'acc_usd',
      name: 'Global Freelance Wallet (USD)',
      type: 'digital_wallet',
      currency: 'USD',
      openingBalanceMinor: 145000, // $1,450.00
      notes: 'Demo multi-currency account demonstrating isolated currency accounting.',
      color: '#06b6d4',
      createdAt: now,
      updatedAt: now,
    },
  ]

  const transactions: Transaction[] = []
  let txCounter = 1
  const pushTx = (tx: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>) => {
    transactions.push({
      ...tx,
      id: `demo_tx_${txCounter++}`,
      createdAt: now,
      updatedAt: now,
    })
  }

  // Generate 6 months of realistic income & expense history (-5 through 0)
  for (let offset = -5; offset <= 0; offset += 1) {
    const isCurrent = offset === 0
    const salaryMinor = offset >= -2 ? 9800000 : 9400000 // ₹98,000 / ₹94,000

    pushTx({
      type: 'income',
      amountMinor: salaryMinor,
      currency: 'INR',
      date: ymDate(ref, offset, 1),
      description: 'Monthly Salary',
      categoryId: 'cat_salary',
      accountId: 'acc_hdfc',
      merchant: 'Acme Tech Pvt Ltd',
      notes: 'Demo salary credit',
      tags: ['salary', 'demo'],
      status: 'received',
      isRecurring: true,
    })

    if (offset === -4 || offset === -2 || offset === -1 || isCurrent) {
      pushTx({
        type: 'income',
        amountMinor: offset === -1 ? 2600000 : offset === -4 ? 1800000 : 2200000,
        currency: 'INR',
        date: ymDate(ref, offset, 12),
        description: 'UI Design Consulting',
        categoryId: 'cat_freelance',
        accountId: 'acc_hdfc',
        merchant: 'Freelance Client',
        notes: 'Demo project invoice',
        tags: ['freelance', 'demo'],
        status: 'received',
      })
    }

    // Internal transfer (excluded from income/expense)
    pushTx({
      type: 'transfer',
      amountMinor: 3200000,
      currency: 'INR',
      date: ymDate(ref, offset, 2),
      description: 'Transfer for monthly bills',
      categoryId: 'cat_transfer',
      accountId: 'acc_hdfc',
      toAccountId: 'acc_current',
      notes: 'Internal account transfer',
      tags: ['transfer'],
    })

    // Fixed expenses
    pushTx({
      type: 'expense',
      amountMinor: 2400000,
      currency: 'INR',
      date: ymDate(ref, offset, 3),
      description: 'Apartment Rent',
      categoryId: 'cat_rent',
      accountId: 'acc_current',
      merchant: 'Skyline Residency',
      notes: 'Monthly lease payment',
      tags: ['housing', 'fixed'],
      isRecurring: true,
      isFixed: true,
    })

    pushTx({
      type: 'expense',
      amountMinor: 345000 + Math.abs(offset) * 18000,
      currency: 'INR',
      date: ymDate(ref, offset, 6),
      description: 'Electricity & Fiber Internet',
      categoryId: 'cat_utilities',
      accountId: 'acc_current',
      merchant: 'City Power & Fiber',
      notes: 'Monthly utilities bundle',
      tags: ['utilities'],
      isRecurring: true,
      isFixed: true,
    })

    pushTx({
      type: 'expense',
      amountMinor: 420000,
      currency: 'INR',
      date: ymDate(ref, offset, 8),
      description: 'Health & Term Insurance',
      categoryId: 'cat_insurance',
      accountId: 'acc_current',
      merchant: 'Shield Assurance',
      notes: 'Monthly premium',
      tags: ['insurance'],
      isRecurring: true,
      isFixed: true,
    })

    // Variable expenses
    pushTx({
      type: 'expense',
      amountMinor: isCurrent ? 740000 : 580000 + (Math.abs(offset) % 3) * 75000,
      currency: 'INR',
      date: ymDate(ref, offset, 7),
      description: 'Monthly Groceries',
      categoryId: 'cat_groceries',
      accountId: 'acc_hdfc',
      merchant: 'FreshMart Supermarket',
      notes: 'Staples, vegetables, and dairy',
      tags: ['groceries', 'home'],
    })

    pushTx({
      type: 'expense',
      amountMinor: isCurrent ? 685000 : 490000 + (Math.abs(offset) % 2) * 60000,
      currency: 'INR',
      date: ymDate(ref, offset, 11),
      description: 'Dining Out & Cafés',
      categoryId: 'cat_food',
      accountId: 'acc_wallet',
      merchant: 'Bistro & Roasters',
      notes: 'Team lunches and weekend coffee',
      tags: ['food'],
    })

    pushTx({
      type: 'expense',
      amountMinor: 310000 + (Math.abs(offset) % 3) * 45000,
      currency: 'INR',
      date: ymDate(ref, offset, 14),
      description: 'Metro & Ride-hailing',
      categoryId: 'cat_transport',
      accountId: 'acc_wallet',
      merchant: 'City Metro',
      notes: 'Daily commute',
      tags: ['commute'],
    })

    pushTx({
      type: 'expense',
      amountMinor: 259900,
      currency: 'INR',
      date: ymDate(ref, offset, 15),
      description: 'Cloud & Streaming Bundle',
      categoryId: 'cat_subscriptions',
      accountId: 'acc_cc',
      merchant: 'Digital Services',
      notes: 'Recurring subscriptions charge',
      tags: ['subscriptions'],
      isRecurring: true,
      isFixed: true,
    })

    pushTx({
      type: 'expense',
      amountMinor: offset === -2 ? 1240000 : 460000 + (Math.abs(offset) % 3) * 90000,
      currency: 'INR',
      date: ymDate(ref, offset, 18),
      description: offset === -2 ? 'Running Shoes & Apparel' : 'Household Shopping',
      categoryId: 'cat_shopping',
      accountId: 'acc_cc',
      merchant: 'Metro Retail',
      notes: 'Demo retail spend',
      tags: ['shopping'],
    })

    if (offset % 2 === 0) {
      pushTx({
        type: 'expense',
        amountMinor: 215000,
        currency: 'INR',
        date: ymDate(ref, offset, 20),
        description: 'Cinema & Concert Tickets',
        categoryId: 'cat_entertainment',
        accountId: 'acc_cc',
        merchant: 'City Cinemas',
        notes: 'Weekend outing',
        tags: ['entertainment'],
      })
    }

    if (offset === -1 || offset === -3) {
      pushTx({
        type: 'expense',
        amountMinor: 195000,
        currency: 'INR',
        date: ymDate(ref, offset, 22),
        description: 'Pharmacy & Check-up',
        categoryId: 'cat_healthcare',
        accountId: 'acc_cash',
        merchant: 'Care Pharmacy',
        notes: 'Routine health check',
        tags: ['health'],
      })
    }

    if (offset === -2) {
      pushTx({
        type: 'refund',
        amountMinor: 185000,
        currency: 'INR',
        date: ymDate(ref, offset, 25),
        description: 'Apparel Size Exchange Refund',
        categoryId: 'cat_shopping',
        accountId: 'acc_cc',
        merchant: 'Metro Retail',
        notes: 'Partial refund credited back to card',
        tags: ['refund'],
      })
    }

    pushTx({
      type: 'income',
      amountMinor: 78500,
      currency: 'INR',
      date: ymDate(ref, offset, 26),
      description: 'Savings Account Interest',
      categoryId: 'cat_interest',
      accountId: 'acc_hdfc',
      merchant: 'Quarterly Interest',
      notes: 'Demo interest entry',
      tags: ['interest'],
      status: 'received',
    })
  }

  // Add one expected future income item
  pushTx({
    type: 'income',
    amountMinor: 1500000,
    currency: 'INR',
    date: addDaysISO(ref, 12),
    description: 'Upcoming Design Workshop Fee',
    categoryId: 'cat_freelance',
    accountId: 'acc_hdfc',
    merchant: 'Workshop Organizer',
    notes: 'Expected income — not counted in current balance until received',
    tags: ['expected'],
    status: 'expected',
  })

  // Add a USD multi-currency example
  pushTx({
    type: 'income',
    amountMinor: 65000, // $650.00
    currency: 'USD',
    date: ymDate(ref, 0, 5),
    description: 'International Template License',
    categoryId: 'cat_freelance',
    accountId: 'acc_usd',
    merchant: 'Global Client',
    notes: 'Kept isolated in USD so INR totals stay mathematically accurate',
    tags: ['usd', 'freelance'],
    status: 'received',
  })

  const budgets: Budget[] = [
    {
      id: 'bgt_food',
      name: 'Food & Dining Budget',
      period: 'monthly',
      categoryId: 'cat_food',
      limitMinor: 800000, // ₹8,000
      currency: 'INR',
      alertThresholds: [50, 75, 90, 100],
      notes: 'Dining out, cafés, and snacks.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'bgt_groceries',
      name: 'Monthly Groceries',
      period: 'monthly',
      categoryId: 'cat_groceries',
      limitMinor: 900000, // ₹9,000
      currency: 'INR',
      alertThresholds: [50, 75, 90, 100],
      notes: 'Home kitchen essentials.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'bgt_transport',
      name: 'Transport Budget',
      period: 'monthly',
      categoryId: 'cat_transport',
      limitMinor: 450000, // ₹4,500
      currency: 'INR',
      alertThresholds: [75, 90, 100],
      notes: 'Metro, fuel, and cabs.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'bgt_shopping',
      name: 'Shopping Limit',
      period: 'monthly',
      categoryId: 'cat_shopping',
      limitMinor: 600000, // ₹6,000
      currency: 'INR',
      alertThresholds: [50, 75, 90, 100],
      notes: 'Discretionary retail purchases.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'bgt_overall',
      name: 'Overall Monthly Spending',
      period: 'monthly',
      categoryId: null,
      limitMinor: 7000000, // ₹70,000
      currency: 'INR',
      alertThresholds: [50, 75, 90, 100],
      notes: 'Combined cap across all expense categories.',
      createdAt: now,
      updatedAt: now,
    },
  ]

  const savingsGoals: SavingsGoal[] = [
    {
      id: 'goal_emergency',
      name: 'Emergency Fund',
      targetMinor: 30000000, // ₹3,00,000
      currentMinor: 16500000, // ₹1,65,000
      targetDate: addMonthsISO(ref, 10),
      currency: 'INR',
      description: 'Six months of essential living expenses held safely in liquid savings.',
      color: '#10b981',
      contributions: [
        { id: 'gc_1', amountMinor: 5000000, date: ymDate(ref, -4, 5), note: 'Initial deposit' },
        { id: 'gc_2', amountMinor: 6500000, date: ymDate(ref, -2, 5), note: 'Bonus allocation' },
        { id: 'gc_3', amountMinor: 5000000, date: ymDate(ref, 0, 3), note: 'Monthly transfer' },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'goal_laptop',
      name: 'New Laptop',
      targetMinor: 12000000, // ₹1,20,000
      currentMinor: 7800000, // ₹78,000
      targetDate: addMonthsISO(ref, 4),
      currency: 'INR',
      description: 'Upgrade workstation for coding and design work.',
      color: '#3b82f6',
      contributions: [
        { id: 'gc_4', amountMinor: 4000000, date: ymDate(ref, -3, 14), note: 'Freelance payout' },
        { id: 'gc_5', amountMinor: 3800000, date: ymDate(ref, -1, 14), note: 'Savings deposit' },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'goal_holiday',
      name: 'Annual Holiday Trip',
      targetMinor: 7500000, // ₹75,000
      currentMinor: 2400000, // ₹24,000
      targetDate: addMonthsISO(ref, 8),
      currency: 'INR',
      description: 'Flights, stays, and local travel reserve.',
      color: '#8b5cf6',
      contributions: [
        { id: 'gc_6', amountMinor: 2400000, date: ymDate(ref, -1, 20), note: 'First contribution' },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ]

  const subscriptions: Subscription[] = [
    {
      id: 'sub_netflix',
      name: 'Netflix',
      provider: 'Netflix Inc.',
      costMinor: 64900,
      frequency: 'monthly',
      nextPaymentDate: addDaysISO(ref, 5),
      currency: 'INR',
      accountId: 'acc_cc',
      categoryId: 'cat_subscriptions',
      status: 'active',
      reminderEnabled: true,
      notes: 'Standard HD streaming plan',
      history: [{ date: ymDate(ref, -1, 15), amountMinor: 64900, note: 'Paid' }],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'sub_spotify',
      name: 'Spotify Premium',
      provider: 'Spotify',
      costMinor: 11900,
      frequency: 'monthly',
      nextPaymentDate: addDaysISO(ref, 9),
      currency: 'INR',
      accountId: 'acc_wallet',
      categoryId: 'cat_subscriptions',
      status: 'active',
      reminderEnabled: true,
      notes: 'Individual plan',
      history: [{ date: ymDate(ref, -1, 19), amountMinor: 11900, note: 'Paid' }],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'sub_youtube',
      name: 'YouTube Premium',
      provider: 'Google',
      costMinor: 14900,
      frequency: 'monthly',
      nextPaymentDate: addDaysISO(ref, 14),
      currency: 'INR',
      accountId: 'acc_cc',
      categoryId: 'cat_subscriptions',
      status: 'active',
      reminderEnabled: false,
      notes: 'Ad-free video and music',
      history: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'sub_cloud',
      name: 'Cloud Hosting & Domain',
      provider: 'Cloud Provider',
      costMinor: 79900,
      frequency: 'monthly',
      nextPaymentDate: addDaysISO(ref, 19),
      currency: 'INR',
      accountId: 'acc_cc',
      categoryId: 'cat_business',
      status: 'active',
      reminderEnabled: true,
      notes: 'Personal portfolio & side projects',
      history: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'sub_gym',
      name: 'Fitness Studio Membership',
      provider: 'Pulse Gym',
      costMinor: 1200000, // ₹12,000/yr
      frequency: 'annual',
      nextPaymentDate: addMonthsISO(ref, 3),
      currency: 'INR',
      accountId: 'acc_hdfc',
      categoryId: 'cat_healthcare',
      status: 'active',
      reminderEnabled: true,
      notes: 'Annual membership (₹1,000/mo equivalent)',
      history: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'sub_old_tool',
      name: 'Legacy Design Suite',
      provider: 'Old Vendor',
      costMinor: 149900,
      frequency: 'monthly',
      nextPaymentDate: addDaysISO(ref, -20),
      currency: 'INR',
      accountId: 'acc_cc',
      categoryId: 'cat_subscriptions',
      status: 'cancelled',
      reminderEnabled: false,
      notes: 'Marked cancelled manually after migrating to open-source tools.',
      history: [],
      createdAt: now,
      updatedAt: now,
    },
  ]

  const reminders: Reminder[] = [
    {
      id: 'rem_salary',
      title: 'Expected Monthly Salary',
      type: 'expected_income',
      date: ymDate(ref, 1, 1),
      amountMinor: 9800000,
      currency: 'INR',
      recurring: 'monthly',
      completed: false,
      notes: 'Verify salary credit and transfer bills allocation.',
      createdAt: now,
    },
    {
      id: 'rem_rent',
      title: 'Apartment Rent Due',
      type: 'bill',
      date: addDaysISO(ref, 3),
      amountMinor: 2400000,
      currency: 'INR',
      recurring: 'monthly',
      completed: false,
      notes: 'Pay from Checking / Bills account.',
      createdAt: now,
    },
    {
      id: 'rem_review',
      title: 'Monthly Budget Review',
      type: 'budget_review',
      date: ymDate(ref, 0, 28),
      amountMinor: null,
      currency: 'INR',
      recurring: 'monthly',
      completed: false,
      notes: 'Compare actual category spending against monthly limits.',
      createdAt: now,
    },
    {
      id: 'rem_goal',
      title: 'Emergency Fund Checkpoint',
      type: 'savings_milestone',
      date: addDaysISO(ref, 16),
      amountMinor: 1000000,
      currency: 'INR',
      recurring: 'none',
      completed: false,
      notes: 'Optional ₹10,000 top-up toward Emergency Fund goal.',
      createdAt: now,
    },
  ]

  return {
    version: 1,
    exportedAt: now,
    app: 'MoneyMap',
    accounts,
    categories,
    transactions,
    budgets,
    savingsGoals,
    subscriptions,
    reminders,
    attachments: [],
    settings: { ...DEFAULT_SETTINGS, isDemoData: true, updatedAt: now },
  }
}

export function createEmptySnapshot(baseCurrency: UserSettings['baseCurrency'] = 'INR'): MoneyMapDatabaseSnapshot {
  const now = new Date().toISOString()
  return {
    version: 1,
    exportedAt: now,
    app: 'MoneyMap',
    accounts: [],
    categories: createDefaultCategories(),
    transactions: [],
    budgets: [],
    savingsGoals: [],
    subscriptions: [],
    reminders: [],
    attachments: [],
    settings: {
      ...DEFAULT_SETTINGS,
      baseCurrency,
      isDemoData: false,
      dismissedInsightIds: [],
      updatedAt: now,
    },
  }
}
