import {
  computeBudgetStatus,
  computeCategoryBreakdown,
  computePeriodSummary,
  computeSubscriptionTotals,
  growthPercent,
} from './calculations'
import { getPresetDateRange, todayISO } from './dates'
import { formatMoney, type CurrencyCode } from './money'
import type { Budget, Category, SavingsGoal, Subscription, Transaction } from './types'

export type InsightTone = 'positive' | 'warning' | 'info' | 'alert'

export interface FinancialInsight {
  id: string
  tone: InsightTone
  title: string
  summary: string
  detail: string
  comparisonPeriod: string
  actionPage: 'expenses' | 'budgets' | 'subscriptions' | 'savings' | 'reports' | 'transactions'
}

/**
 * Generates deterministic, explainable financial insights strictly from
 * local stored records. Zero external AI calls, zero judgmental language.
 */
export function generateFinancialInsights(params: {
  transactions: readonly Transaction[]
  categories: readonly Category[]
  budgets: readonly Budget[]
  subscriptions: readonly Subscription[]
  savingsGoals: readonly SavingsGoal[]
  currency: CurrencyCode
  savingsRateTarget: number
  dismissedIds: readonly string[]
  referenceISO?: string
}): FinancialInsight[] {
  const {
    transactions,
    categories,
    budgets,
    subscriptions,
    currency,
    savingsRateTarget,
    dismissedIds,
    referenceISO = todayISO(),
  } = params

  const dismissed = new Set(dismissedIds)
  const insights: FinancialInsight[] = []

  const thisMonth = getPresetDateRange('this_month', undefined, undefined, referenceISO)
  const lastMonth = getPresetDateRange('last_month', undefined, undefined, referenceISO)

  const currentSummary = computePeriodSummary(transactions, thisMonth, currency)
  const prevSummary = computePeriodSummary(transactions, lastMonth, currency)

  // 1. Category spending shift vs last month
  const currCats = computeCategoryBreakdown(transactions, categories, thisMonth, currency, 'expense')
  const prevCats = computeCategoryBreakdown(transactions, categories, lastMonth, currency, 'expense')
  const prevCatMap = new Map(prevCats.map((c) => [c.categoryId, c]))

  for (const curr of currCats.slice(0, 6)) {
    const prev = prevCatMap.get(curr.categoryId)
    if (!prev || prev.amountMinor === 0) continue
    const deltaPct = growthPercent(curr.amountMinor, prev.amountMinor)
    if (deltaPct !== null && deltaPct >= 20 && curr.amountMinor - prev.amountMinor >= 50000) {
      insights.push({
        id: `cat-up-${curr.categoryId}-${thisMonth.start.slice(0, 7)}`,
        tone: 'info',
        title: `${curr.name} spending is up ${deltaPct}%`,
        summary: `You spent ${formatMoney(curr.amountMinor, currency)} on ${curr.name.toLowerCase()} this month versus ${formatMoney(prev.amountMinor, currency)} last month.`,
        detail: `Difference: +${formatMoney(curr.amountMinor - prev.amountMinor, currency)} across ${curr.transactionCount} transaction(s).`,
        comparisonPeriod: `${thisMonth.label} vs ${lastMonth.label}`,
        actionPage: 'expenses',
      })
      break
    }
  }

  // 2. Budget threshold alerts
  for (const b of budgets) {
    if (b.currency !== currency) continue
    const status = computeBudgetStatus(b, transactions, categories, referenceISO)
    if (status.isOverBudget) {
      insights.push({
        id: `budget-over-${b.id}-${status.range.start}`,
        tone: 'alert',
        title: `${b.name} is over budget (${status.utilizationPercent}%)`,
        summary: `Spent ${formatMoney(status.spentMinor, currency)} against a ${formatMoney(b.limitMinor, currency)} limit.`,
        detail: `Exceeded by ${formatMoney(Math.abs(status.remainingMinor), currency)}.`,
        comparisonPeriod: status.range.label,
        actionPage: 'budgets',
      })
    } else if (status.utilizationPercent >= 75) {
      insights.push({
        id: `budget-near-${b.id}-${status.range.start}`,
        tone: 'warning',
        title: `Approaching ${b.name} limit (${status.utilizationPercent}%)`,
        summary: `${formatMoney(status.remainingMinor, currency)} remains out of ${formatMoney(b.limitMinor, currency)}.`,
        detail: `Current spend: ${formatMoney(status.spentMinor, currency)}.`,
        comparisonPeriod: status.range.label,
        actionPage: 'budgets',
      })
    }
  }

  // 3. Subscriptions share of monthly spending
  const subTotals = computeSubscriptionTotals(subscriptions, currency)
  if (subTotals.activeCount > 0 && currentSummary.totalExpensesMinor > 0) {
    const share = Math.round((subTotals.monthlyMinor / currentSummary.totalExpensesMinor) * 1000) / 10
    insights.push({
      id: `subs-share-${thisMonth.start.slice(0, 7)}`,
      tone: share > 20 ? 'warning' : 'info',
      title: `Subscriptions equal ${share}% of this month's spending`,
      summary: `${subTotals.activeCount} active subscription(s) carry a monthly equivalent cost of ${formatMoney(subTotals.monthlyMinor, currency)}.`,
      detail: `Annual equivalent commitment: ${formatMoney(subTotals.annualMinor, currency)}.`,
      comparisonPeriod: thisMonth.label,
      actionPage: 'subscriptions',
    })
  }

  // 4. Upcoming recurring payments in next 30 days
  if (subTotals.upcoming30Days.length >= 2) {
    const totalUpcoming = subTotals.upcoming30Days.reduce((acc, s) => acc + s.costMinor, 0)
    insights.push({
      id: `upcoming-subs-${referenceISO.slice(0, 7)}`,
      tone: 'info',
      title: `${subTotals.upcoming30Days.length} recurring payments due within 30 days`,
      summary: `Total scheduled amount: ${formatMoney(totalUpcoming, currency)}.`,
      detail: `Next due: ${subTotals.upcoming30Days.slice(0, 3).map((s) => s.name).join(', ')}.`,
      comparisonPeriod: 'Next 30 days',
      actionPage: 'subscriptions',
    })
  }

  // 5. Savings rate vs user-selected target
  if (currentSummary.totalIncomeMinor > 0 && currentSummary.savingsRate !== null) {
    if (currentSummary.savingsRate < savingsRateTarget) {
      insights.push({
        id: `savings-below-${thisMonth.start.slice(0, 7)}`,
        tone: 'warning',
        title: `Savings rate (${currentSummary.savingsRate}%) is below your ${savingsRateTarget}% target`,
        summary: `Net cash flow is ${formatMoney(currentSummary.netCashFlowMinor, currency)} on ${formatMoney(currentSummary.totalIncomeMinor, currency)} received income.`,
        detail: 'Formula: (Income − Expenses) ÷ Income × 100. Internal transfers are excluded.',
        comparisonPeriod: thisMonth.label,
        actionPage: 'reports',
      })
    } else {
      insights.push({
        id: `savings-above-${thisMonth.start.slice(0, 7)}`,
        tone: 'positive',
        title: `Savings rate (${currentSummary.savingsRate}%) meets your ${savingsRateTarget}% target`,
        summary: `You retained ${formatMoney(currentSummary.netCashFlowMinor, currency)} this month before goal allocations.`,
        detail: `Income: ${formatMoney(currentSummary.totalIncomeMinor, currency)} · Expenses: ${formatMoney(currentSummary.totalExpensesMinor, currency)}.`,
        comparisonPeriod: thisMonth.label,
        actionPage: 'reports',
      })
    }
  }

  // 6. Month-over-month expense change (if both periods have data)
  if (prevSummary.totalExpensesMinor > 0 && currentSummary.totalExpensesMinor > 0) {
    const expDelta = growthPercent(currentSummary.totalExpensesMinor, prevSummary.totalExpensesMinor)
    if (expDelta !== null && expDelta <= -10) {
      insights.push({
        id: `exp-down-${thisMonth.start.slice(0, 7)}`,
        tone: 'positive',
        title: `Total expenses are ${Math.abs(expDelta)}% lower than last month`,
        summary: `${formatMoney(currentSummary.totalExpensesMinor, currency)} so far vs ${formatMoney(prevSummary.totalExpensesMinor, currency)} last month.`,
        detail: 'Note: if the current month is still in progress, final monthly totals may rise.',
        comparisonPeriod: `${thisMonth.label} vs ${lastMonth.label}`,
        actionPage: 'reports',
      })
    }
  }

  return insights.filter((i) => !dismissed.has(i.id))
}
