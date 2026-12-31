import { describe, expect, it } from 'vitest'
import {
  computeAccountBalance,
  computeAverageDailySpend,
  computeBudgetStatus,
  computeCategoryBreakdown,
  computeExpenseComposition,
  computeMonthlyExpenseStats,
  computeMonthlySeries,
  computePeriodSummary,
  computeSubscriptionTotals,
  subscriptionAnnualEquivalentMinor,
  subscriptionMonthlyEquivalentMinor,
} from '../core/calculations'
import { buildForecast } from '../core/forecast'
import { generateFinancialInsights } from '../core/insights'
import {
  formatMoney,
  minorToDecimalString,
  multiplyMinorRatio,
  parseMoneyToMinor,
  safePercent,
  sumMinor,
} from '../core/money'
import { createDemoSnapshot } from '../core/seed'
import type { Account, Budget, Category, Subscription, Transaction } from '../core/types'

const now = '2026-12-01T00:00:00.000Z'

const accounts: Account[] = [
  { id: 'a1', name: 'Bank', type: 'savings', currency: 'INR', openingBalanceMinor: 100000, notes: '', color: '#10b981', createdAt: now, updatedAt: now },
  { id: 'a2', name: 'Wallet', type: 'digital_wallet', currency: 'INR', openingBalanceMinor: 50000, notes: '', color: '#3b82f6', createdAt: now, updatedAt: now },
]

const categories: Category[] = [
  { id: 'c_food', name: 'Food', kind: 'expense', color: '#f97316', icon: 'Utensils', isFixed: false, createdAt: now },
  { id: 'c_sub', name: 'Groceries', kind: 'expense', color: '#22c55e', icon: 'ShoppingBasket', parentId: 'c_food', createdAt: now },
  { id: 'c_rent', name: 'Rent', kind: 'expense', color: '#8b5cf6', icon: 'Home', isFixed: true, createdAt: now },
  { id: 'c_sal', name: 'Salary', kind: 'income', color: '#10b981', icon: 'Landmark', createdAt: now },
]

describe('Exact minor-unit money arithmetic', () => {
  it('avoids floating-point drift (0.1 + 0.2 === 0.3)', () => {
    const a = parseMoneyToMinor('0.1', 'USD')!
    const b = parseMoneyToMinor('0.2', 'USD')!
    const sum = sumMinor([a, b])
    expect(sum).toBe(30)
    expect(minorToDecimalString(sum, 'USD')).toBe('0.30')
  })

  it('supports INR grouping and lakh notation parsing', () => {
    expect(parseMoneyToMinor('1,25,000.50', 'INR')).toBe(12500050)
    expect(formatMoney(12500050, 'INR')).toContain('1,25,000.50')
  })

  it('handles zero-decimal currencies like JPY', () => {
    expect(parseMoneyToMinor('1500', 'JPY')).toBe(1500)
    expect(parseMoneyToMinor('1500.5', 'JPY')).toBeNull()
    expect(minorToDecimalString(1500, 'JPY')).toBe('1500')
  })

  it('rejects zero/negative when disallowed and safely computes percentages', () => {
    expect(parseMoneyToMinor('0', 'INR')).toBeNull()
    expect(parseMoneyToMinor('-10', 'INR')).toBeNull()
    expect(parseMoneyToMinor('-10.25', 'INR', { allowNegative: true })).toBe(-1025)
    expect(parseMoneyToMinor('abc', 'INR')).toBeNull()
    expect(safePercent(50, 0)).toBeNull()
    expect(safePercent(25, 100)).toBe(25)
    expect(multiplyMinorRatio(1000, 1, 3)).toBe(333)
  })
})

describe('Account balances, transfers, refunds & cash flow', () => {
  const txs: Transaction[] = [
    { id: 't1', type: 'income', amountMinor: 500000, currency: 'INR', date: '2026-12-01', description: 'Salary', categoryId: 'c_sal', accountId: 'a1', notes: '', tags: [], status: 'received', createdAt: now, updatedAt: now },
    { id: 't2', type: 'income', amountMinor: 200000, currency: 'INR', date: '2026-12-20', description: 'Expected Bonus', categoryId: 'c_sal', accountId: 'a1', notes: '', tags: [], status: 'expected', createdAt: now, updatedAt: now },
    { id: 't3', type: 'transfer', amountMinor: 150000, currency: 'INR', date: '2026-12-02', description: 'Top up wallet', categoryId: 'cat_transfer', accountId: 'a1', toAccountId: 'a2', notes: '', tags: [], createdAt: now, updatedAt: now },
    { id: 't4', type: 'expense', amountMinor: 80000, currency: 'INR', date: '2026-12-03', description: 'Dinner', categoryId: 'c_food', accountId: 'a2', notes: '', tags: [], createdAt: now, updatedAt: now },
    { id: 't5', type: 'refund', amountMinor: 20000, currency: 'INR', date: '2026-12-04', description: 'Partial refund', categoryId: 'c_food', accountId: 'a2', notes: '', tags: [], createdAt: now, updatedAt: now },
    { id: 't6', type: 'adjustment', amountMinor: -5000, currency: 'INR', date: '2026-12-05', description: 'Fee reconciliation', categoryId: 'c_food', accountId: 'a1', notes: '', tags: [], createdAt: now, updatedAt: now },
    { id: 't7', type: 'expense', amountMinor: 10000, currency: 'USD', date: '2026-12-05', description: 'USD software', categoryId: 'c_food', accountId: 'a1', notes: '', tags: [], createdAt: now, updatedAt: now },
  ]

  it('calculates account balances accurately and isolates currencies & expected income', () => {
    // a1: 100000 + 500000 (salary) - 150000 (transfer out) - 5000 (adjustment) = 445000
    expect(computeAccountBalance(accounts[0], txs)).toBe(445000)
    // a2: 50000 + 150000 (transfer in) - 80000 (expense) + 20000 (refund) = 140000
    expect(computeAccountBalance(accounts[1], txs)).toBe(140000)
  })

  it('excludes internal transfers and expected income from net cash flow and savings rate', () => {
    const summary = computePeriodSummary(txs, { start: '2026-12-01', end: '2026-12-31', label: 'Dec' }, 'INR')
    expect(summary.totalIncomeMinor).toBe(500000)
    expect(summary.expectedIncomeMinor).toBe(200000)
    expect(summary.grossExpensesMinor).toBe(80000)
    expect(summary.totalRefundsMinor).toBe(20000)
    expect(summary.totalExpensesMinor).toBe(60000) // net of refund
    expect(summary.netCashFlowMinor).toBe(440000)
    expect(summary.totalTransfersMinor).toBe(150000)
    expect(summary.savingsRate).toBe(88)
    expect(summary.otherCurrencyCount).toBe(1)
  })

  it('handles zero-income periods safely without NaN or Infinity', () => {
    const summary = computePeriodSummary(
      [txs[3]],
      { start: '2026-12-01', end: '2026-12-31', label: 'Dec' },
      'INR',
    )
    expect(summary.totalIncomeMinor).toBe(0)
    expect(summary.savingsRate).toBeNull()
  })

  it('computes category breakdown net of refunds', () => {
    const breakdown = computeCategoryBreakdown(txs, categories, { start: '2026-12-01', end: '2026-12-31', label: 'Dec' }, 'INR', 'expense')
    expect(breakdown).toHaveLength(1)
    expect(breakdown[0].amountMinor).toBe(60000)
    expect(breakdown[0].sharePercent).toBe(100)
  })
})

describe('Budgets, subscriptions, composition & analytics', () => {
  it('calculates dynamic budget remaining, subcategory rollup, and triggered thresholds', () => {
    const budget: Budget = {
      id: 'b1',
      name: 'Food Budget',
      period: 'monthly',
      categoryId: 'c_food',
      limitMinor: 800000, // ₹8,000
      currency: 'INR',
      alertThresholds: [50, 75, 90, 100],
      notes: '',
      createdAt: now,
      updatedAt: now,
    }
    const txs: Transaction[] = [
      { id: 'x1', type: 'expense', amountMinor: 350000, currency: 'INR', date: '2026-12-02', description: 'Cafe', categoryId: 'c_food', accountId: 'a1', notes: '', tags: [], createdAt: now, updatedAt: now },
      { id: 'x2', type: 'expense', amountMinor: 150000, currency: 'INR', date: '2026-12-03', description: 'Veggies', categoryId: 'c_sub', accountId: 'a1', notes: '', tags: [], createdAt: now, updatedAt: now },
    ]
    const status = computeBudgetStatus(budget, txs, categories, '2026-12-10')
    expect(status.spentMinor).toBe(500000) // ₹5,000
    expect(status.remainingMinor).toBe(300000) // ₹3,000
    expect(status.utilizationPercent).toBe(62.5)
    expect(status.isOverBudget).toBe(false)
    expect(status.triggeredThresholds).toEqual([50])
  })

  it('converts subscriptions to exact monthly and annual equivalents', () => {
    expect(subscriptionMonthlyEquivalentMinor(1200000, 'annual')).toBe(100000)
    expect(subscriptionAnnualEquivalentMinor(64900, 'monthly')).toBe(778800)
    expect(subscriptionMonthlyEquivalentMinor(30000, 'quarterly')).toBe(10000)

    const subs: Subscription[] = [
      { id: 's1', name: 'Active', provider: 'P', costMinor: 1200000, frequency: 'annual', nextPaymentDate: '2026-12-31', currency: 'INR', accountId: 'a1', categoryId: 'c_food', status: 'active', reminderEnabled: true, notes: '', history: [], createdAt: now, updatedAt: now },
      { id: 's2', name: 'Cancelled', provider: 'P', costMinor: 50000, frequency: 'monthly', nextPaymentDate: '2026-12-31', currency: 'INR', accountId: 'a1', categoryId: 'c_food', status: 'cancelled', reminderEnabled: false, notes: '', history: [], createdAt: now, updatedAt: now },
    ]
    const totals = computeSubscriptionTotals(subs, 'INR')
    expect(totals.activeCount).toBe(1)
    expect(totals.monthlyMinor).toBe(100000)
    expect(totals.annualMinor).toBe(1200000)
  })

  it('separates fixed vs variable expenses and includes zero-spend months in volatility stats', () => {
    const txs: Transaction[] = [
      { id: 'f1', type: 'expense', amountMinor: 200000, currency: 'INR', date: '2026-10-05', description: 'Rent', categoryId: 'c_rent', accountId: 'a1', isRecurring: true, notes: '', tags: [], createdAt: now, updatedAt: now },
      { id: 'f2', type: 'expense', amountMinor: 100000, currency: 'INR', date: '2026-12-05', description: 'Lunch', categoryId: 'c_food', accountId: 'a1', isRecurring: false, notes: '', tags: [], createdAt: now, updatedAt: now },
    ]
    const range = { start: '2026-10-01', end: '2026-12-31', label: 'Q4' }
    const comp = computeExpenseComposition(txs, categories, range, 'INR')
    expect(comp.fixedMinor).toBe(200000)
    expect(comp.variableMinor).toBe(100000)
    expect(comp.recurringMinor).toBe(200000)
    expect(comp.oneTimeMinor).toBe(100000)

    const series = computeMonthlySeries(txs, range, 'INR')
    expect(series).toHaveLength(3)
    const stats = computeMonthlyExpenseStats(series)
    expect(stats.monthCount).toBe(3)
    expect(stats.averageMinor).toBe(100000) // (200k + 0 + 100k) / 3
    expect(stats.minMinor).toBe(0)

    const daily = computeAverageDailySpend(300000, { start: '2026-12-01', end: '2026-12-30', label: '30d' })
    expect(daily.dayCount).toBe(30)
    expect(daily.averageDailyMinor).toBe(10000)
  })
})

describe('Forecasting & Insights with demo snapshot', () => {
  it('generates scenario projections with estimate disclaimers', () => {
    const demo = createDemoSnapshot()
    const fc = buildForecast({
      transactions: demo.transactions,
      subscriptions: demo.subscriptions,
      savingsGoals: demo.savingsGoals,
      startingBalanceMinor: 25000000,
      currency: 'INR',
      horizon: 6,
      assumptions: {
        incomeGrowthPercent: 10,
        expenseChangePercent: -5,
        extraMonthlyIncomeMinor: 0,
        extraMonthlyExpenseMinor: 0,
        includeSubscriptions: true,
      },
    })
    expect(fc.points).toHaveLength(6)
    expect(fc.disclaimer.toLowerCase()).toContain('estimate')
    expect(fc.totalProjectedIncomeMinor).toBeGreaterThan(0)
  })

  it('produces explainable insights and respects dismissed IDs', () => {
    const demo = createDemoSnapshot()
    const first = generateFinancialInsights({
      transactions: demo.transactions,
      categories: demo.categories,
      budgets: demo.budgets,
      subscriptions: demo.subscriptions,
      savingsGoals: demo.savingsGoals,
      currency: 'INR',
      savingsRateTarget: 95,
      dismissedIds: [],
    })
    expect(first.length).toBeGreaterThan(0)

    const filtered = generateFinancialInsights({
      transactions: demo.transactions,
      categories: demo.categories,
      budgets: demo.budgets,
      subscriptions: demo.subscriptions,
      savingsGoals: demo.savingsGoals,
      currency: 'INR',
      savingsRateTarget: 95,
      dismissedIds: [first[0].id],
    })
    expect(filtered.find((i) => i.id === first[0].id)).toBeUndefined()
  })
})
