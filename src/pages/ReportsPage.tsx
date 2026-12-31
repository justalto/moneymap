import { useMemo, useState } from 'react'
import { Download, HelpCircle } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  computeAverageDailySpend,
  computeExpenseComposition,
  computeMonthlyExpenseStats,
  computeMonthlySeries,
  computePeriodSummary,
  growthPercent,
} from '../core/calculations'
import {
  getPresetDateRange,
  getPreviousPeriodRange,
  type DateRangePreset,
} from '../core/dates'
import { exportFinancialReportPdf } from '../core/importExport'
import { formatMoney, formatMoneyAxis, minorToDisplayNumber } from '../core/money'
import { useMoneyMap } from '../storage/store'
import { Button } from '../components/ui/Button'
import { Badge, PageHeader } from '../components/ui/Primitives'

export function ReportsPage() {
  const { transactions, categories, accounts, budgets, savingsGoals, settings, notify } = useMoneyMap()
  const currency = settings.baseCurrency
  const [preset, setPreset] = useState<DateRangePreset>('last_6_months')

  const range = useMemo(() => getPresetDateRange(preset), [preset])
  const prevRange = useMemo(() => getPreviousPeriodRange(range), [range])

  const curr = useMemo(() => computePeriodSummary(transactions, range, currency), [transactions, range, currency])
  const prev = useMemo(() => computePeriodSummary(transactions, prevRange, currency), [transactions, prevRange, currency])
  const series = useMemo(() => computeMonthlySeries(transactions, range, currency), [transactions, range, currency])
  const comp = useMemo(() => computeExpenseComposition(transactions, categories, range, currency), [transactions, categories, range, currency])
  const monthlyStats = useMemo(() => computeMonthlyExpenseStats(series), [series])
  const dailyAvg = useMemo(() => computeAverageDailySpend(curr.totalExpensesMinor, range), [curr.totalExpensesMinor, range])

  const incGrowth = growthPercent(curr.totalIncomeMinor, prev.totalIncomeMinor)
  const expGrowth = growthPercent(curr.totalExpensesMinor, prev.totalExpensesMinor)

  const handleExportPdf = () => {
    exportFinancialReportPdf({
      title: 'Financial Analytics Report',
      periodLabel: range.label,
      currency,
      incomeMinor: curr.totalIncomeMinor,
      expensesMinor: curr.totalExpensesMinor,
      netCashFlowMinor: curr.netCashFlowMinor,
      savingsRate: curr.savingsRate,
      transactions: transactions.filter((t) => t.date >= range.start && t.date <= range.end),
      categories,
      accounts,
      budgets,
      savingsGoals,
    })
    notify('PDF report generated locally.')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Transparent financial metrics with full calculation disclosures and period comparisons."
        actions={
          <Button variant="primary" onClick={handleExportPdf}>
            <Download className="w-4 h-4" />
            Export PDF report
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2">
        {([
          ['this_month', 'This month'],
          ['last_month', 'Last month'],
          ['last_3_months', 'Last 3 months'],
          ['last_6_months', 'Last 6 months'],
          ['this_year', 'This year'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setPreset(id)}
            className="px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer"
            style={
              preset === id
                ? { backgroundColor: 'var(--accent-emerald)', color: '#04120c', borderColor: 'var(--accent-emerald)', fontWeight: 600 }
                : { backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)', borderColor: 'var(--border-subtle)' }
            }
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="mm-card p-5">
          <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>Income growth vs prior period</div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2" style={{ color: incGrowth !== null && incGrowth >= 0 ? 'var(--accent-emerald-text)' : 'var(--text-primary)' }}>
            {incGrowth !== null ? `${incGrowth > 0 ? '+' : ''}${incGrowth}%` : 'N/A'}
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            Prior: {formatMoney(prev.totalIncomeMinor, currency, { hideDecimalsIfWhole: true })}
          </div>
        </div>

        <div className="mm-card p-5">
          <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>Expense growth vs prior period</div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2" style={{ color: expGrowth !== null && expGrowth > 0 ? 'var(--accent-coral-text)' : 'var(--accent-emerald-text)' }}>
            {expGrowth !== null ? `${expGrowth > 0 ? '+' : ''}${expGrowth}%` : 'N/A'}
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            Prior: {formatMoney(prev.totalExpensesMinor, currency, { hideDecimalsIfWhole: true })}
          </div>
        </div>

        <div className="mm-card p-5">
          <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>Avg monthly spending</div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2" style={{ color: 'var(--text-primary)' }}>
            {formatMoney(monthlyStats.averageMinor, currency, { hideDecimalsIfWhole: true })}
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            Includes zero-spend months ({monthlyStats.monthCount} mo)
          </div>
        </div>

        <div className="mm-card p-5">
          <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>Monthly spending volatility (σ)</div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2" style={{ color: 'var(--accent-violet-text)' }}>
            {formatMoney(monthlyStats.volatilityMinor, currency, { hideDecimalsIfWhole: true })}
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            Daily avg: {formatMoney(dailyAvg.averageDailyMinor, currency, { hideDecimalsIfWhole: true })} ({dailyAvg.dayCount} days)
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="mm-card p-5 lg:col-span-2">
          <h2 className="text-base font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Cash-Flow Trends ({range.label})</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series.map((m) => ({
                label: m.label,
                Income: minorToDisplayNumber(m.incomeMinor, currency),
                Expenses: minorToDisplayNumber(m.expensesMinor, currency),
                Net: minorToDisplayNumber(m.netCashFlowMinor, currency),
              }))}>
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
                <Bar dataKey="Income" fill="#10b981" radius={[5, 5, 0, 0]} />
                <Bar dataKey="Expenses" fill="#f06565" radius={[5, 5, 0, 0]} />
                <Bar dataKey="Net" fill="#3b82f6" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mm-card p-5 space-y-4">
          <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>Expense Composition</h2>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={[
                    { name: 'Fixed', value: minorToDisplayNumber(comp.fixedMinor, currency), color: '#8b5cf6' },
                    { name: 'Variable', value: minorToDisplayNumber(comp.variableMinor, currency), color: '#0ea5e9' },
                  ]}
                  dataKey="value"
                  innerRadius={42}
                  outerRadius={68}
                  paddingAngle={2}
                >
                  <Cell fill="#8b5cf6" />
                  <Cell fill="#0ea5e9" />
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)', borderRadius: '0.75rem', fontSize: 12 }}
                  formatter={(value) => formatMoney(Math.round(Number(value) * (currency === 'JPY' ? 1 : 100)), currency)}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span style={{ color: 'var(--text-secondary)' }}>Fixed vs Variable</span>
              <span className="font-mono" style={{ color: 'var(--text-primary)' }}>
                {formatMoney(comp.fixedMinor, currency, { compact: true })} / {formatMoney(comp.variableMinor, currency, { compact: true })}
              </span>
            </div>
            <div className="flex justify-between">
              <span style={{ color: 'var(--text-secondary)' }}>Recurring vs One-time</span>
              <span className="font-mono" style={{ color: 'var(--text-primary)' }}>
                {formatMoney(comp.recurringMinor, currency, { compact: true })} / {formatMoney(comp.oneTimeMinor, currency, { compact: true })}
              </span>
            </div>
            <div className="flex justify-between">
              <span style={{ color: 'var(--text-secondary)' }}>Internal transfers (excluded)</span>
              <Badge tone="blue">{formatMoney(curr.totalTransfersMinor, currency, { compact: true })}</Badge>
            </div>
          </div>
        </div>
      </div>

      {/* Transparent Formula Explanations */}
      <div className="mm-card p-5 space-y-3">
        <h2 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
          <HelpCircle className="w-4 h-4" style={{ color: 'var(--accent-blue-text)' }} />
          How every metric is calculated
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
          <div className="p-3 rounded-xl" style={{ backgroundColor: 'var(--bg-surface-elevated)' }}>
            <strong className="block mb-1" style={{ color: 'var(--text-primary)' }}>Net Cash Flow</strong>
            <code>Total Received Income − (Gross Expenses − Refunds)</code>. Internal account transfers and balance adjustments are strictly excluded.
          </div>
          <div className="p-3 rounded-xl" style={{ backgroundColor: 'var(--bg-surface-elevated)' }}>
            <strong className="block mb-1" style={{ color: 'var(--text-primary)' }}>Savings Rate</strong>
            <code>(Income − Expenses) ÷ Income × 100</code>. Displays “N/A” safely when received income is zero.
          </div>
          <div className="p-3 rounded-xl" style={{ backgroundColor: 'var(--bg-surface-elevated)' }}>
            <strong className="block mb-1" style={{ color: 'var(--text-primary)' }}>Average Spending</strong>
            Total net expenses divided by all calendar days or months in the selected period — <strong>zero-spend periods are included</strong> so averages are not artificially inflated.
          </div>
          <div className="p-3 rounded-xl" style={{ backgroundColor: 'var(--bg-surface-elevated)' }}>
            <strong className="block mb-1" style={{ color: 'var(--text-primary)' }}>Exact Arithmetic</strong>
            Every figure is stored and summed in integer minor units (e.g., paise/cents) using BigInt accumulation to avoid IEEE-754 floating-point drift.
          </div>
        </div>
      </div>
    </div>
  )
}
