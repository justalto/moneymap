import {
  computeMonthlySeries,
  computeSubscriptionTotals,
} from './calculations'
import { addMonthsISO, formatMonthShort, getPresetDateRange, todayISO } from './dates'
import { addMinor, multiplyMinorRatio, subMinor, sumMinor, type CurrencyCode } from './money'
import type { SavingsGoal, Subscription, Transaction } from './types'

export type ForecastHorizon = 1 | 3 | 6 | 12

export interface ForecastAssumptions {
  incomeGrowthPercent: number      // -50 to +100
  expenseChangePercent: number     // -50 to +100
  extraMonthlyIncomeMinor: number
  extraMonthlyExpenseMinor: number
  includeSubscriptions: boolean
}

export interface ForecastMonthPoint {
  monthKey: string
  label: string
  projectedIncomeMinor: number
  projectedExpensesMinor: number
  projectedNetMinor: number
  cumulativeNetMinor: number
  estimatedBalanceMinor: number
  upcomingCommitmentsMinor: number
}

export interface ForecastResult {
  baselineMonthlyIncomeMinor: number
  baselineMonthlyExpensesMinor: number
  activeSubscriptionMonthlyMinor: number
  historicalMonthsUsed: number
  points: ForecastMonthPoint[]
  totalProjectedIncomeMinor: number
  totalProjectedExpensesMinor: number
  totalProjectedSavingsMinor: number
  disclaimer: string
}

/**
 * Generates deterministic cash-flow projections from stored historical averages,
 * active recurring subscriptions, and user-adjustable assumptions.
 * All outputs are explicitly labelled as estimates, never guaranteed balances.
 */
export function buildForecast(params: {
  transactions: readonly Transaction[]
  subscriptions: readonly Subscription[]
  savingsGoals: readonly SavingsGoal[]
  startingBalanceMinor: number
  currency: CurrencyCode
  horizon: ForecastHorizon
  assumptions: ForecastAssumptions
  referenceISO?: string
}): ForecastResult {
  const {
    transactions,
    subscriptions,
    startingBalanceMinor,
    currency,
    horizon,
    assumptions,
    referenceISO = todayISO(),
  } = params

  const histRange = getPresetDateRange('last_6_months', undefined, undefined, referenceISO)
  const histSeries = computeMonthlySeries(transactions, histRange, currency)
  const nonEmptyMonths = histSeries.filter((p) => p.incomeMinor > 0 || p.expensesMinor > 0)
  const sample = nonEmptyMonths.length > 0 ? nonEmptyMonths : histSeries

  const avgIncome =
    sample.length > 0
      ? Math.round(sumMinor(sample.map((p) => p.incomeMinor)) / sample.length)
      : 0
  const avgExpenses =
    sample.length > 0
      ? Math.round(sumMinor(sample.map((p) => p.expensesMinor)) / sample.length)
      : 0

  const subTotals = computeSubscriptionTotals(subscriptions, currency)

  const incomeScale = Math.round((1 + assumptions.incomeGrowthPercent / 100) * 1000)
  const expenseScale = Math.round((1 + assumptions.expenseChangePercent / 100) * 1000)

  const baseProjectedIncome = Math.max(
    0,
    addMinor(multiplyMinorRatio(avgIncome, incomeScale, 1000), assumptions.extraMonthlyIncomeMinor),
  )

  const baseProjectedExpenses = Math.max(
    0,
    addMinor(
      multiplyMinorRatio(avgExpenses, expenseScale, 1000),
      assumptions.extraMonthlyExpenseMinor,
    ),
  )

  const points: ForecastMonthPoint[] = []
  let cumulativeNet = 0
  let estimatedBalance = startingBalanceMinor

  for (let i = 1; i <= horizon; i += 1) {
    const nextDate = addMonthsISO(referenceISO, i)
    const mk = nextDate.slice(0, 7)
    const projectedIncome = baseProjectedIncome
    // Historical expenses already reflect paid subscriptions; add explicit subscription toggle note
    const commitments = assumptions.includeSubscriptions ? subTotals.monthlyMinor : 0
    const projectedExpenses = baseProjectedExpenses
    const net = subMinor(projectedIncome, projectedExpenses)
    cumulativeNet = addMinor(cumulativeNet, net)
    estimatedBalance = addMinor(estimatedBalance, net)

    points.push({
      monthKey: mk,
      label: formatMonthShort(mk),
      projectedIncomeMinor: projectedIncome,
      projectedExpensesMinor: projectedExpenses,
      projectedNetMinor: net,
      cumulativeNetMinor: cumulativeNet,
      estimatedBalanceMinor: estimatedBalance,
      upcomingCommitmentsMinor: commitments,
    })
  }

  return {
    baselineMonthlyIncomeMinor: avgIncome,
    baselineMonthlyExpensesMinor: avgExpenses,
    activeSubscriptionMonthlyMinor: subTotals.monthlyMinor,
    historicalMonthsUsed: sample.length,
    points,
    totalProjectedIncomeMinor: sumMinor(points.map((p) => p.projectedIncomeMinor)),
    totalProjectedExpensesMinor: sumMinor(points.map((p) => p.projectedExpensesMinor)),
    totalProjectedSavingsMinor: cumulativeNet,
    disclaimer:
      'Projections are mathematical estimates based on historical averages and your chosen assumptions. They are not financial advice or guaranteed future balances.',
  }
}
