import { useMemo, useState } from 'react'
import { AlertCircle } from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { computeAllAccountBalances } from '../core/calculations'
import { buildForecast, type ForecastHorizon } from '../core/forecast'
import {
  formatMoney,
  formatMoneyAxis,
  minorToDisplayNumber,
  parseMoneyToMinor,
  sumMinor,
} from '../core/money'
import { useMoneyMap } from '../storage/store'
import { Badge, PageHeader } from '../components/ui/Primitives'

export function ForecastPage() {
  const { accounts, transactions, subscriptions, savingsGoals, settings } = useMoneyMap()
  const currency = settings.baseCurrency

  const [horizon, setHorizon] = useState<ForecastHorizon>(6)
  const [incomeGrowthPct, setIncomeGrowthPct] = useState(0)
  const [expenseChangePct, setExpenseChangePct] = useState(0)
  const [extraIncomeStr, setExtraIncomeStr] = useState('0')
  const [extraExpenseStr, setExtraExpenseStr] = useState('0')
  const [includeSubscriptions, setIncludeSubscriptions] = useState(true)

  const startingBalanceMinor = useMemo(() => {
    const balances = computeAllAccountBalances(accounts, transactions)
    return sumMinor(
      accounts.filter((a) => a.currency === currency && !a.archived).map((a) => balances.get(a.id) ?? 0),
    )
  }, [accounts, transactions, currency])

  const forecast = useMemo(() => {
    const extraInc = parseMoneyToMinor(extraIncomeStr, currency, { allowZero: true }) ?? 0
    const extraExp = parseMoneyToMinor(extraExpenseStr, currency, { allowZero: true }) ?? 0
    return buildForecast({
      transactions,
      subscriptions,
      savingsGoals,
      startingBalanceMinor,
      currency,
      horizon,
      assumptions: {
        incomeGrowthPercent: incomeGrowthPct,
        expenseChangePercent: expenseChangePct,
        extraMonthlyIncomeMinor: extraInc,
        extraMonthlyExpenseMinor: extraExp,
        includeSubscriptions,
      },
    })
  }, [
    transactions,
    subscriptions,
    savingsGoals,
    startingBalanceMinor,
    currency,
    horizon,
    incomeGrowthPct,
    expenseChangePct,
    extraIncomeStr,
    extraExpenseStr,
    includeSubscriptions,
  ])

  const chartData = forecast.points.map((p) => ({
    label: p.label,
    'Est. Balance': minorToDisplayNumber(p.estimatedBalanceMinor, currency),
    'Projected Income': minorToDisplayNumber(p.projectedIncomeMinor, currency),
    'Projected Expenses': minorToDisplayNumber(p.projectedExpensesMinor, currency),
  }))

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Forecast"
        subtitle="Explore scenario-based cash-flow projections using historical averages and custom assumptions."
        actions={<Badge tone="amber">Estimates only — not guarantees</Badge>}
      />

      <div
        className="px-4 py-3 rounded-xl border text-xs flex items-start gap-2.5"
        style={{ backgroundColor: 'var(--accent-amber-soft)', borderColor: 'var(--accent-amber)', color: 'var(--accent-amber-text)' }}
      >
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
        <span>{forecast.disclaimer}</span>
      </div>

      {/* Controls */}
      <div className="mm-card p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>Scenario Assumptions</h2>
          <div className="flex gap-1.5">
            {([1, 3, 6, 12] as ForecastHorizon[]).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHorizon(h)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer"
                style={
                  horizon === h
                    ? { backgroundColor: 'var(--accent-emerald)', color: '#04120c', borderColor: 'var(--accent-emerald)', fontWeight: 600 }
                    : { backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--text-secondary)', borderColor: 'var(--border-subtle)' }
                }
              >
                {h} mo
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="fc-inc-slider" className="flex justify-between text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              <span>Income adjustment</span>
              <span className="font-mono" style={{ color: 'var(--accent-emerald-text)' }}>{incomeGrowthPct > 0 ? '+' : ''}{incomeGrowthPct}%</span>
            </label>
            <input id="fc-inc-slider" type="range" min={-50} max={100} value={incomeGrowthPct} onChange={(e) => setIncomeGrowthPct(Number(e.target.value))} className="w-full accent-emerald-500" />
          </div>
          <div>
            <label htmlFor="fc-exp-slider" className="flex justify-between text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              <span>Expense adjustment</span>
              <span className="font-mono" style={{ color: 'var(--accent-coral-text)' }}>{expenseChangePct > 0 ? '+' : ''}{expenseChangePct}%</span>
            </label>
            <input id="fc-exp-slider" type="range" min={-50} max={100} value={expenseChangePct} onChange={(e) => setExpenseChangePct(Number(e.target.value))} className="w-full accent-rose-500" />
          </div>
          <div>
            <label htmlFor="fc-extra-inc" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Extra monthly income ({currency})
            </label>
            <input id="fc-extra-inc" inputMode="decimal" value={extraIncomeStr} onChange={(e) => setExtraIncomeStr(e.target.value)} className="mm-input font-mono py-1.5 text-xs" />
          </div>
          <div>
            <label htmlFor="fc-extra-exp" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Extra monthly expense ({currency})
            </label>
            <input id="fc-extra-exp" inputMode="decimal" value={extraExpenseStr} onChange={(e) => setExtraExpenseStr(e.target.value)} className="mm-input font-mono py-1.5 text-xs" />
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
          <input type="checkbox" checked={includeSubscriptions} onChange={(e) => setIncludeSubscriptions(e.target.checked)} className="accent-emerald-500 w-4 h-4" />
          Highlight upcoming recurring subscription commitments ({formatMoney(forecast.activeSubscriptionMonthlyMinor, currency)}/mo)
        </label>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="mm-card p-5">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Projected Income ({horizon} mo)</div>
          <div className="text-xl font-bold font-mono tabular-nums mt-1.5" style={{ color: 'var(--accent-emerald-text)' }}>
            {formatMoney(forecast.totalProjectedIncomeMinor, currency, { hideDecimalsIfWhole: true })}
          </div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>Base avg: {formatMoney(forecast.baselineMonthlyIncomeMinor, currency, { compact: true })}/mo</div>
        </div>
        <div className="mm-card p-5">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Projected Expenses ({horizon} mo)</div>
          <div className="text-xl font-bold font-mono tabular-nums mt-1.5" style={{ color: 'var(--accent-coral-text)' }}>
            {formatMoney(forecast.totalProjectedExpensesMinor, currency, { hideDecimalsIfWhole: true })}
          </div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>Base avg: {formatMoney(forecast.baselineMonthlyExpensesMinor, currency, { compact: true })}/mo</div>
        </div>
        <div className="mm-card p-5">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Estimated Potential Savings</div>
          <div className="text-xl font-bold font-mono tabular-nums mt-1.5" style={{ color: forecast.totalProjectedSavingsMinor >= 0 ? 'var(--accent-emerald-text)' : 'var(--accent-coral-text)' }}>
            {formatMoney(forecast.totalProjectedSavingsMinor, currency, { showSign: true, hideDecimalsIfWhole: true })}
          </div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>Derived from {forecast.historicalMonthsUsed} historical month(s)</div>
        </div>
        <div className="mm-card p-5">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Estimated Ending Balance</div>
          <div className="text-xl font-bold font-mono tabular-nums mt-1.5" style={{ color: 'var(--accent-blue-text)' }}>
            {formatMoney(forecast.points[forecast.points.length - 1]?.estimatedBalanceMinor ?? startingBalanceMinor, currency, { hideDecimalsIfWhole: true })}
          </div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>Starting: {formatMoney(startingBalanceMinor, currency, { compact: true })}</div>
        </div>
      </div>

      {/* Forecast chart */}
      <div className="mm-card p-5">
        <h2 className="text-base font-bold mb-4" style={{ color: 'var(--text-primary)' }}>
          Projected Balance Trajectory (Estimate)
        </h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="fcBalGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis
                stroke="var(--text-muted)"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => formatMoneyAxis(Math.round(v * (currency === 'JPY' ? 1 : 100)), currency)}
              />
              <Tooltip
                contentStyle={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)', borderRadius: '0.75rem', fontSize: 12 }}
                formatter={(value) => formatMoney(Math.round(Number(value) * (currency === 'JPY' ? 1 : 100)), currency)}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Area type="monotone" dataKey="Est. Balance" stroke="#3b82f6" strokeWidth={2.5} fill="url(#fcBalGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}
