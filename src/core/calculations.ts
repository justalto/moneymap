import {
  addDaysISO,
  daysBetweenISO,
  endOfMonthISO,
  endOfWeekISO,
  formatMonthShort,
  isDateInRange,
  listMonthKeys,
  monthKey,
  startOfMonthISO,
  startOfWeekISO,
  todayISO,
  type DateRange,
} from './dates'
import {
  addMinor,
  multiplyMinorRatio,
  safePercent,
  subMinor,
  sumMinor,
  type CurrencyCode,
} from './money'
import type {
  Account,
  BillingFrequency,
  Budget,
  Category,
  SavingsGoal,
  Subscription,
  Transaction,
} from './types'

/**
 * Computes an account's exact current balance from opening balance + all
 * transactions referencing that account (handling transfers & adjustments).
 */
export function computeAccountBalance(
  account: Account,
  transactions: readonly Transaction[],
): number {
  let balance = BigInt(account.openingBalanceMinor)

  for (const tx of transactions) {
    // Only apply entries matching the account currency (never mix currencies silently)
    if (tx.currency !== account.currency) continue
    // Expected future income does not yet exist in the account balance
    if (tx.type === 'income' && tx.status === 'expected') continue

    const amt = BigInt(tx.amountMinor)
    if (tx.accountId === account.id) {
      switch (tx.type) {
        case 'income':
        case 'refund':
          balance += amt
          break
        case 'expense':
        case 'transfer':
          balance -= amt
          break
        case 'adjustment':
          balance += amt
          break
      }
    } else if (tx.type === 'transfer' && tx.toAccountId === account.id) {
      balance += amt
    }
  }

  return Number(balance)
}

export function computeAllAccountBalances(
  accounts: readonly Account[],
  transactions: readonly Transaction[],
): Map<string, number> {
  const balances = new Map<string, number>()
  for (const acc of accounts) {
    balances.set(acc.id, computeAccountBalance(acc, transactions))
  }
  return balances
}

/**
 * Returns transactions matching a currency and date range.
 */
export function filterTransactions(
  transactions: readonly Transaction[],
  options: { range?: DateRange; currency?: CurrencyCode; includeExpected?: boolean } = {},
): Transaction[] {
  const { range, currency, includeExpected = false } = options
  return transactions.filter((tx) => {
    if (currency && tx.currency !== currency) return false
    if (range && !isDateInRange(tx.date, range)) return false
    if (!includeExpected && tx.type === 'income' && tx.status === 'expected') return false
    return true
  })
}

export interface PeriodSummary {
  totalIncomeMinor: number
  expectedIncomeMinor: number
  /** Gross expenses before subtracting refunds */
  grossExpensesMinor: number
  totalRefundsMinor: number
  /** Net expenses = max(0, grossExpenses - refunds) */
  totalExpensesMinor: number
  /** Net cash flow = totalIncome - totalExpenses (transfers strictly excluded) */
  netCashFlowMinor: number
  /** Transfers volume (informational only; excluded from income/expense) */
  totalTransfersMinor: number
  /** Savings rate = (Income - Expenses) / Income * 100; null if income is zero */
  savingsRate: number | null
  transactionCount: number
  otherCurrencyCount: number
}

export function computePeriodSummary(
  transactions: readonly Transaction[],
  range: DateRange,
  currency: CurrencyCode,
): PeriodSummary {
  let income = 0
  let expectedIncome = 0
  let grossExpenses = 0
  let refunds = 0
  let transfers = 0
  let txCount = 0
  let otherCurrencyCount = 0

  for (const tx of transactions) {
    if (!isDateInRange(tx.date, range)) continue
    if (tx.currency !== currency) {
      otherCurrencyCount += 1
      continue
    }

    if (tx.type === 'income' && tx.status === 'expected') {
      expectedIncome = addMinor(expectedIncome, tx.amountMinor)
      continue
    }

    txCount += 1
    switch (tx.type) {
      case 'income':
        income = addMinor(income, tx.amountMinor)
        break
      case 'expense':
        grossExpenses = addMinor(grossExpenses, tx.amountMinor)
        break
      case 'refund':
        refunds = addMinor(refunds, tx.amountMinor)
        break
      case 'transfer':
        transfers = addMinor(transfers, tx.amountMinor)
        break
      case 'adjustment':
        // Adjustments affect account balance reconciliation, not income/expense cash flow
        break
    }
  }

  const netExpenses = Math.max(0, subMinor(grossExpenses, refunds))
  const netCashFlow = subMinor(income, netExpenses)
  const savingsRate = income > 0 ? safePercent(netCashFlow, income, 1) : null

  return {
    totalIncomeMinor: income,
    expectedIncomeMinor: expectedIncome,
    grossExpensesMinor: grossExpenses,
    totalRefundsMinor: refunds,
    totalExpensesMinor: netExpenses,
    netCashFlowMinor: netCashFlow,
    totalTransfersMinor: transfers,
    savingsRate,
    transactionCount: txCount,
    otherCurrencyCount,
  }
}

export interface MonthlyPoint {
  monthKey: string
  label: string
  incomeMinor: number
  expensesMinor: number
  netCashFlowMinor: number
  cumulativeSavingsMinor: number
}

export function computeMonthlySeries(
  transactions: readonly Transaction[],
  range: DateRange,
  currency: CurrencyCode,
): MonthlyPoint[] {
  const keys = listMonthKeys(range.start, range.end)
  const incomeMap = new Map<string, number>()
  const expenseMap = new Map<string, number>()
  const refundMap = new Map<string, number>()

  for (const tx of transactions) {
    if (tx.currency !== currency) continue
    if (!isDateInRange(tx.date, range)) continue
    if (tx.type === 'income' && tx.status === 'expected') continue
    const mk = monthKey(tx.date)
    if (tx.type === 'income') {
      incomeMap.set(mk, addMinor(incomeMap.get(mk) ?? 0, tx.amountMinor))
    } else if (tx.type === 'expense') {
      expenseMap.set(mk, addMinor(expenseMap.get(mk) ?? 0, tx.amountMinor))
    } else if (tx.type === 'refund') {
      refundMap.set(mk, addMinor(refundMap.get(mk) ?? 0, tx.amountMinor))
    }
  }

  let running = 0
  return keys.map((mk) => {
    const inc = incomeMap.get(mk) ?? 0
    const exp = Math.max(0, subMinor(expenseMap.get(mk) ?? 0, refundMap.get(mk) ?? 0))
    const net = subMinor(inc, exp)
    running = addMinor(running, net)
    return {
      monthKey: mk,
      label: formatMonthShort(mk),
      incomeMinor: inc,
      expensesMinor: exp,
      netCashFlowMinor: net,
      cumulativeSavingsMinor: running,
    }
  })
}

export interface CategoryBreakdownItem {
  categoryId: string
  name: string
  color: string
  amountMinor: number
  sharePercent: number
  transactionCount: number
}

export function computeCategoryBreakdown(
  transactions: readonly Transaction[],
  categories: readonly Category[],
  range: DateRange,
  currency: CurrencyCode,
  kind: 'expense' | 'income' = 'expense',
): CategoryBreakdownItem[] {
  const catMap = new Map(categories.map((c) => [c.id, c]))
  const totals = new Map<string, number>()
  const counts = new Map<string, number>()

  for (const tx of transactions) {
    if (tx.currency !== currency || !isDateInRange(tx.date, range)) continue
    if (kind === 'expense') {
      if (tx.type === 'expense') {
        totals.set(tx.categoryId, addMinor(totals.get(tx.categoryId) ?? 0, tx.amountMinor))
        counts.set(tx.categoryId, (counts.get(tx.categoryId) ?? 0) + 1)
      } else if (tx.type === 'refund') {
        totals.set(tx.categoryId, subMinor(totals.get(tx.categoryId) ?? 0, tx.amountMinor))
      }
    } else {
      if (tx.type === 'income' && tx.status !== 'expected') {
        totals.set(tx.categoryId, addMinor(totals.get(tx.categoryId) ?? 0, tx.amountMinor))
        counts.set(tx.categoryId, (counts.get(tx.categoryId) ?? 0) + 1)
      }
    }
  }

  const positiveEntries = Array.from(totals.entries())
    .map(([id, amount]) => ({ id, amount: Math.max(0, amount) }))
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount)

  const grandTotal = sumMinor(positiveEntries.map((e) => e.amount))

  return positiveEntries.map(({ id, amount }) => {
    const cat = catMap.get(id)
    return {
      categoryId: id,
      name: cat?.name ?? 'Uncategorized',
      color: cat?.color ?? '#64748b',
      amountMinor: amount,
      sharePercent: grandTotal > 0 ? Math.round((amount / grandTotal) * 1000) / 10 : 0,
      transactionCount: counts.get(id) ?? 0,
    }
  })
}

export interface BudgetStatus {
  budget: Budget
  range: DateRange
  spentMinor: number
  remainingMinor: number
  utilizationPercent: number
  isOverBudget: boolean
  triggeredThresholds: number[]
  highestThresholdReached: number | null
}

export function getBudgetActiveRange(budget: Budget, refISO: string = todayISO()): DateRange {
  switch (budget.period) {
    case 'weekly':
      return {
        start: startOfWeekISO(refISO),
        end: endOfWeekISO(refISO),
        label: 'Current week',
      }
    case 'monthly':
      return {
        start: startOfMonthISO(refISO),
        end: endOfMonthISO(refISO),
        label: 'Current month',
      }
    case 'annual':
      return {
        start: `${refISO.slice(0, 4)}-01-01`,
        end: `${refISO.slice(0, 4)}-12-31`,
        label: `Year ${refISO.slice(0, 4)}`,
      }
    case 'custom': {
      const start = budget.startDate ?? startOfMonthISO(refISO)
      const end = budget.endDate ?? endOfMonthISO(refISO)
      return { start, end, label: `${start} – ${end}` }
    }
  }
}

export function computeBudgetStatus(
  budget: Budget,
  transactions: readonly Transaction[],
  categories: readonly Category[],
  refISO: string = todayISO(),
): BudgetStatus {
  const range = getBudgetActiveRange(budget, refISO)
  // Include subcategories when a parent category budget is selected
  const matchingCategoryIds = new Set<string>()
  if (budget.categoryId) {
    matchingCategoryIds.add(budget.categoryId)
    for (const c of categories) {
      if (c.parentId === budget.categoryId) {
        matchingCategoryIds.add(c.id)
      }
    }
  }

  let spent = 0
  let refunded = 0
  for (const tx of transactions) {
    if (tx.currency !== budget.currency) continue
    if (!isDateInRange(tx.date, range)) continue
    if (budget.categoryId && !matchingCategoryIds.has(tx.categoryId)) continue
    if (tx.type === 'expense') {
      spent = addMinor(spent, tx.amountMinor)
    } else if (tx.type === 'refund') {
      refunded = addMinor(refunded, tx.amountMinor)
    }
  }

  const netSpent = Math.max(0, subMinor(spent, refunded))
  const remaining = subMinor(budget.limitMinor, netSpent)
  const utilization =
    budget.limitMinor > 0 ? Math.round((netSpent / budget.limitMinor) * 1000) / 10 : 0
  const sortedThresholds = [...budget.alertThresholds].sort((a, b) => a - b)
  const triggered = sortedThresholds.filter((t) => utilization >= t)

  return {
    budget,
    range,
    spentMinor: netSpent,
    remainingMinor: remaining,
    utilizationPercent: utilization,
    isOverBudget: netSpent > budget.limitMinor,
    triggeredThresholds: triggered,
    highestThresholdReached: triggered.length > 0 ? triggered[triggered.length - 1] : null,
  }
}

/**
 * Converts a subscription cost to its exact monthly equivalent in integer minor units.
 */
export function subscriptionMonthlyEquivalentMinor(
  costMinor: number,
  frequency: BillingFrequency,
): number {
  switch (frequency) {
    case 'weekly':
      // 52 weeks / 12 months
      return multiplyMinorRatio(costMinor, 52, 12)
    case 'monthly':
      return costMinor
    case 'quarterly':
      return multiplyMinorRatio(costMinor, 1, 3)
    case 'annual':
      return multiplyMinorRatio(costMinor, 1, 12)
  }
}

export function subscriptionAnnualEquivalentMinor(
  costMinor: number,
  frequency: BillingFrequency,
): number {
  switch (frequency) {
    case 'weekly':
      return multiplyMinorRatio(costMinor, 52, 1)
    case 'monthly':
      return multiplyMinorRatio(costMinor, 12, 1)
    case 'quarterly':
      return multiplyMinorRatio(costMinor, 4, 1)
    case 'annual':
      return costMinor
  }
}

export function computeSubscriptionTotals(
  subscriptions: readonly Subscription[],
  currency: CurrencyCode,
): { monthlyMinor: number; annualMinor: number; activeCount: number; upcoming30Days: Subscription[] } {
  const today = todayISO()
  const horizon = addDaysISO(today, 30)
  let monthly = 0
  let annual = 0
  let activeCount = 0
  const upcoming30Days: Subscription[] = []

  for (const sub of subscriptions) {
    if (sub.status !== 'active' || sub.currency !== currency) continue
    activeCount += 1
    monthly = addMinor(monthly, subscriptionMonthlyEquivalentMinor(sub.costMinor, sub.frequency))
    annual = addMinor(annual, subscriptionAnnualEquivalentMinor(sub.costMinor, sub.frequency))
    if (sub.nextPaymentDate >= today && sub.nextPaymentDate <= horizon) {
      upcoming30Days.push(sub)
    }
  }

  upcoming30Days.sort((a, b) => a.nextPaymentDate.localeCompare(b.nextPaymentDate))
  return { monthlyMinor: monthly, annualMinor: annual, activeCount, upcoming30Days }
}

export function computeTotalSavingsGoals(
  goals: readonly SavingsGoal[],
  currency: CurrencyCode,
): { savedMinor: number; targetMinor: number; percentComplete: number } {
  const matching = goals.filter((g) => g.currency === currency)
  const saved = sumMinor(matching.map((g) => g.currentMinor))
  const target = sumMinor(matching.map((g) => g.targetMinor))
  const pct = target > 0 ? Math.min(100, Math.round((saved / target) * 1000) / 10) : 0
  return { savedMinor: saved, targetMinor: target, percentComplete: pct }
}

export interface ExpenseComposition {
  fixedMinor: number
  variableMinor: number
  recurringMinor: number
  oneTimeMinor: number
}

export function computeExpenseComposition(
  transactions: readonly Transaction[],
  categories: readonly Category[],
  range: DateRange,
  currency: CurrencyCode,
): ExpenseComposition {
  const catMap = new Map(categories.map((c) => [c.id, c]))
  let fixed = 0
  let variable = 0
  let recurring = 0
  let oneTime = 0

  for (const tx of transactions) {
    if (tx.currency !== currency || !isDateInRange(tx.date, range) || tx.type !== 'expense') {
      continue
    }
    const isFixed = tx.isFixed ?? catMap.get(tx.categoryId)?.isFixed ?? false
    if (isFixed) fixed = addMinor(fixed, tx.amountMinor)
    else variable = addMinor(variable, tx.amountMinor)

    if (tx.isRecurring) recurring = addMinor(recurring, tx.amountMinor)
    else oneTime = addMinor(oneTime, tx.amountMinor)
  }

  return { fixedMinor: fixed, variableMinor: variable, recurringMinor: recurring, oneTimeMinor: oneTime }
}

/**
 * Computes population standard deviation of monthly net expenses (volatility).
 * Explicitly includes zero-spend months within the selected range.
 */
export function computeMonthlyExpenseStats(
  series: readonly MonthlyPoint[],
): { averageMinor: number; volatilityMinor: number; minMinor: number; maxMinor: number; monthCount: number } {
  if (series.length === 0) {
    return { averageMinor: 0, volatilityMinor: 0, minMinor: 0, maxMinor: 0, monthCount: 0 }
  }
  const values = series.map((p) => p.expensesMinor)
  const total = sumMinor(values)
  const avg = Math.round(total / values.length)
  const variance = values.reduce((acc, v) => acc + (v - avg) ** 2, 0) / values.length
  const volatility = Math.round(Math.sqrt(variance))
  return {
    averageMinor: avg,
    volatilityMinor: volatility,
    minMinor: Math.min(...values),
    maxMinor: Math.max(...values),
    monthCount: values.length,
  }
}

export function computeDailyCashFlow(
  transactions: readonly Transaction[],
  range: DateRange,
  currency: CurrencyCode,
): { date: string; label: string; incomeMinor: number; expensesMinor: number; netMinor: number }[] {
  const days = Math.max(0, daysBetweenISO(range.start, range.end))
  const incomeMap = new Map<string, number>()
  const expenseMap = new Map<string, number>()

  for (const tx of transactions) {
    if (tx.currency !== currency || !isDateInRange(tx.date, range)) continue
    if (tx.type === 'income' && tx.status !== 'expected') {
      incomeMap.set(tx.date, addMinor(incomeMap.get(tx.date) ?? 0, tx.amountMinor))
    } else if (tx.type === 'expense') {
      expenseMap.set(tx.date, addMinor(expenseMap.get(tx.date) ?? 0, tx.amountMinor))
    }
  }

  // If range is <= 45 days emit every calendar day (zero-spend days included)
  if (days <= 45) {
    const out = []
    for (let i = 0; i <= days; i += 1) {
      const date = addDaysISO(range.start, i)
      const inc = incomeMap.get(date) ?? 0
      const exp = expenseMap.get(date) ?? 0
      out.push({
        date,
        label: date.slice(5), // MM-DD
        incomeMinor: inc,
        expensesMinor: exp,
        netMinor: subMinor(inc, exp),
      })
    }
    return out
  }

  // Longer ranges fall back to monthly aggregation for readability
  return computeMonthlySeries(transactions, range, currency).map((m) => ({
    date: m.monthKey,
    label: m.label,
    incomeMinor: m.incomeMinor,
    expensesMinor: m.expensesMinor,
    netMinor: m.netCashFlowMinor,
  }))
}

export function computeAverageDailySpend(
  totalExpensesMinor: number,
  range: DateRange,
): { averageDailyMinor: number; dayCount: number } {
  const dayCount = Math.max(1, daysBetweenISO(range.start, range.end) + 1)
  return {
    averageDailyMinor: Math.round(totalExpensesMinor / dayCount),
    dayCount,
  }
}

export function computeMerchantTotals(
  transactions: readonly Transaction[],
  range: DateRange,
  currency: CurrencyCode,
): { merchant: string; totalMinor: number; count: number }[] {
  const map = new Map<string, { total: number; count: number }>()
  for (const tx of transactions) {
    if (tx.currency !== currency || !isDateInRange(tx.date, range) || tx.type !== 'expense') {
      continue
    }
    const name = (tx.merchant || tx.description).trim()
    const current = map.get(name) ?? { total: 0, count: 0 }
    current.total = addMinor(current.total, tx.amountMinor)
    current.count += 1
    map.set(name, current)
  }
  return Array.from(map.entries())
    .map(([merchant, data]) => ({ merchant, totalMinor: data.total, count: data.count }))
    .sort((a, b) => b.totalMinor - a.totalMinor)
}

export function growthPercent(current: number, previous: number): number | null {
  if (previous === 0) return null
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10
}

export function formatBudgetPercent(value: number): string {
  return `${Math.round(value * 10) / 10}%`
}

/**
 * Generates future occurrences for recurring subscriptions inside a given range.
 */
export function getSubscriptionOccurrencesInRange(
  sub: Subscription,
  range: DateRange,
): string[] {
  if (sub.status !== 'active') return []
  const dates: string[] = []
  let cursor = sub.nextPaymentDate
  let safety = 0

  while (cursor <= range.end && safety < 60) {
    if (cursor >= range.start) dates.push(cursor)
    if (sub.frequency === 'weekly') cursor = addDaysISO(cursor, 7)
    else if (sub.frequency === 'monthly') {
      const [y, m, d] = cursor.split('-').map(Number)
      const next = new Date(y, m, 1)
      const maxD = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()
      cursor = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(Math.min(d, maxD)).padStart(2, '0')}`
    } else if (sub.frequency === 'quarterly') {
      const [y, m, d] = cursor.split('-').map(Number)
      const next = new Date(y, m - 1 + 3, 1)
      const maxD = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()
      cursor = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(Math.min(d, maxD)).padStart(2, '0')}`
    } else {
      const [y, m, d] = cursor.split('-').map(Number)
      const maxD = new Date(y + 1, m, 0).getDate()
      cursor = `${y + 1}-${String(m).padStart(2, '0')}-${String(Math.min(d, maxD)).padStart(2, '0')}`
    }
    safety += 1
  }
  return dates
}
