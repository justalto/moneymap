import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Info,
  PiggyBank,
  Plus,
  Repeat,
  Target,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  computeAllAccountBalances,
  computeBudgetStatus,
  computeCategoryBreakdown,
  computeDailyCashFlow,
  computeMonthlySeries,
  computePeriodSummary,
  computeSubscriptionTotals,
  computeTotalSavingsGoals,
} from '../core/calculations'
import {
  formatShortDate,
  getPresetDateRange,
  todayISO,
  type DateRangePreset,
} from '../core/dates'
import { generateFinancialInsights } from '../core/insights'
import {
  formatMoney,
  formatMoneyAxis,
  minorToDisplayNumber,
  sumMinor,
} from '../core/money'
import type { NavPage } from '../core/types'
import { useMoneyMap } from '../storage/store'
import { Button } from '../components/ui/Button'
import { Badge, EmptyState, PageHeader } from '../components/ui/Primitives'

const PRESETS: { id: DateRangePreset; label: string }[] = [
  { id: 'this_week', label: 'This week' },
  { id: 'this_month', label: 'This month' },
  { id: 'last_month', label: 'Last month' },
  { id: 'last_3_months', label: 'Last 3 months' },
  { id: 'last_6_months', label: 'Last 6 months' },
  { id: 'this_year', label: 'This year' },
  { id: 'custom', label: 'Custom' },
]

export function DashboardPage({
  onNavigate,
  onOpenAddTransaction,
}: {
  onNavigate: (page: NavPage) => void
  onOpenAddTransaction: () => void
}) {
  const {
    accounts,
    categories,
    transactions,
    budgets,
    savingsGoals,
    subscriptions,
    settings,
    dismissInsight,
    loadDemoData,
  } = useMoneyMap()

  const currency = settings.baseCurrency
  const [preset, setPreset] = useState<DateRangePreset>('last_6_months')
  const [customStart, setCustomStart] = useState(getPresetDateRange('last_3_months').start)
  const [customEnd, setCustomEnd] = useState(todayISO())

  const range = useMemo(
    () => getPresetDateRange(preset, customStart, customEnd),
    [preset, customStart, customEnd],
  )

  const summary = useMemo(
    () => computePeriodSummary(transactions, range, currency),
    [transactions, range, currency],
  )

  const balances = useMemo(
    () => computeAllAccountBalances(accounts, transactions),
    [accounts, transactions],
  )

  const availableBalanceMinor = useMemo(() => {
    const baseAccs = accounts.filter((a) => a.currency === currency && !a.archived)
    return sumMinor(baseAccs.map((a) => balances.get(a.id) ?? 0))
  }, [accounts, balances, currency])

  const savingsSummary = useMemo(
    () => computeTotalSavingsGoals(savingsGoals, currency),
    [savingsGoals, currency],
  )

  const budgetStatuses = useMemo(
    () =>
      budgets
        .filter((b) => b.currency === currency)
        .map((b) => computeBudgetStatus(b, transactions, categories)),
    [budgets, transactions, categories, currency],
  )

  const overallBudgetUtilization = useMemo(() => {
    if (budgetStatuses.length === 0) return null
    const overall = budgetStatuses.find((b) => b.budget.categoryId === null)
    if (overall) return overall.utilizationPercent
    const totalLimit = sumMinor(budgetStatuses.map((b) => b.budget.limitMinor))
    const totalSpent = sumMinor(budgetStatuses.map((b) => b.spentMinor))
    return totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 1000) / 10 : null
  }, [budgetStatuses])

  const subTotals = useMemo(
    () => computeSubscriptionTotals(subscriptions, currency),
    [subscriptions, currency],
  )

  const monthlySeries = useMemo(
    () => computeMonthlySeries(transactions, range, currency),
    [transactions, range, currency],
  )

  const dailyFlow = useMemo(
    () => computeDailyCashFlow(transactions, range, currency),
    [transactions, range, currency],
  )

  const categoryBreakdown = useMemo(
    () => computeCategoryBreakdown(transactions, categories, range, currency, 'expense'),
    [transactions, categories, range, currency],
  )

  const insights = useMemo(
    () =>
      generateFinancialInsights({
        transactions,
        categories,
        budgets,
        subscriptions,
        savingsGoals,
        currency,
        savingsRateTarget: settings.savingsRateTarget,
        dismissedIds: settings.dismissedInsightIds,
      }),
    [
      transactions,
      categories,
      budgets,
      subscriptions,
      savingsGoals,
      currency,
      settings.savingsRateTarget,
      settings.dismissedInsightIds,
    ],
  )

  const chartMonthlyData = monthlySeries.map((m) => ({
    label: m.label,
    Income: minorToDisplayNumber(m.incomeMinor, currency),
    Expenses: minorToDisplayNumber(m.expensesMinor, currency),
    Savings: minorToDisplayNumber(m.cumulativeSavingsMinor, currency),
    incomeMinor: m.incomeMinor,
    expensesMinor: m.expensesMinor,
  }))

  const chartFlowData = dailyFlow.map((d) => ({
    label: d.label,
    Net: minorToDisplayNumber(d.netMinor, currency),
  }))

  const tooltipStyle = {
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-strong)',
    borderRadius: '0.75rem',
    color: 'var(--text-primary)',
    fontSize: '0.75rem',
  }

  const hasAnyData = accounts.length > 0 || transactions.length > 0

  if (!hasAnyData) {
    return (
      <div>
        <PageHeader
          title="Welcome to MoneyMap"
          subtitle="Know your money. Control your future. Every figure stays private in your browser."
        />
        <EmptyState
          icon={<Wallet className="w-6 h-6" />}
          title="Your clean financial workspace is ready"
          description="Add your first account and transaction, import a CSV/OFX bank statement, or load clearly labelled demo data to explore all charts, budgets, and forecasts."
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button variant="primary" onClick={() => onNavigate('accounts')}>
                <Plus className="w-4 h-4" />
                Create first account
              </Button>
              <Button onClick={() => onNavigate('import-export')}>Import CSV / OFX</Button>
              <Button variant="ghost" onClick={() => void loadDemoData()}>
                Explore with demo data
              </Button>
            </div>
          }
        />
      </div>
    )
  }

  const kpis = [
    {
      label: 'Total income',
      value: formatMoney(summary.totalIncomeMinor, currency),
      sub:
        summary.expectedIncomeMinor > 0
          ? `+${formatMoney(summary.expectedIncomeMinor, currency, { compact: true })} expected`
          : 'Received only',
      icon: ArrowUpRight,
      tone: 'emerald' as const,
      onClick: () => onNavigate('income'),
    },
    {
      label: 'Total expenses',
      value: formatMoney(summary.totalExpensesMinor, currency),
      sub:
        summary.totalRefundsMinor > 0
          ? `Net of ${formatMoney(summary.totalRefundsMinor, currency, { compact: true })} refunds`
          : 'Transfers excluded',
      icon: ArrowDownRight,
      tone: 'coral' as const,
      onClick: () => onNavigate('expenses'),
    },
    {
      label: 'Net cash flow',
      value: formatMoney(summary.netCashFlowMinor, currency, { showSign: true }),
      sub: `${range.label}`,
      icon: TrendingUp,
      tone: summary.netCashFlowMinor >= 0 ? ('emerald' as const) : ('coral' as const),
      onClick: () => onNavigate('reports'),
    },
    {
      label: 'Available balance',
      value: formatMoney(availableBalanceMinor, currency),
      sub: `${accounts.filter((a) => a.currency === currency).length} ${currency} account(s)`,
      icon: Wallet,
      tone: 'blue' as const,
      onClick: () => onNavigate('accounts'),
    },
    {
      label: 'Total savings goals',
      value: formatMoney(savingsSummary.savedMinor, currency),
      sub: `${savingsSummary.percentComplete}% of ${formatMoney(savingsSummary.targetMinor, currency, { compact: true })}`,
      icon: Target,
      tone: 'violet' as const,
      onClick: () => onNavigate('savings'),
    },
    {
      label: 'Savings rate',
      value: summary.savingsRate !== null ? `${summary.savingsRate}%` : 'N/A',
      sub: `Target: ${settings.savingsRateTarget}%`,
      icon: PiggyBank,
      tone:
        summary.savingsRate !== null && summary.savingsRate >= settings.savingsRateTarget
          ? ('emerald' as const)
          : ('amber' as const),
      onClick: () => onNavigate('reports'),
    },
    {
      label: 'Budget utilization',
      value: overallBudgetUtilization !== null ? `${overallBudgetUtilization}%` : '—',
      sub: `${budgetStatuses.length} active budget(s)`,
      icon: CalendarClock,
      tone:
        overallBudgetUtilization !== null && overallBudgetUtilization > 100
          ? ('coral' as const)
          : overallBudgetUtilization !== null && overallBudgetUtilization >= 75
            ? ('amber' as const)
            : ('emerald' as const),
      onClick: () => onNavigate('budgets'),
    },
    {
      label: 'Upcoming recurring',
      value: formatMoney(subTotals.monthlyMinor, currency),
      sub: `${subTotals.upcoming30Days.length} due in 30 days`,
      icon: Repeat,
      tone: 'blue' as const,
      onClick: () => onNavigate('subscriptions'),
    },
  ]

  const toneColors = {
    emerald: { bg: 'var(--accent-emerald-soft)', fg: 'var(--accent-emerald-text)' },
    coral: { bg: 'var(--accent-coral-soft)', fg: 'var(--accent-coral-text)' },
    blue: { bg: 'var(--accent-blue-soft)', fg: 'var(--accent-blue-text)' },
    amber: { bg: 'var(--accent-amber-soft)', fg: 'var(--accent-amber-text)' },
    violet: { bg: 'var(--accent-violet-soft)', fg: 'var(--accent-violet-text)' },
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Overview"
        subtitle={`Showing calculated ${currency} figures for ${range.label} (${formatShortDate(range.start)} – ${formatShortDate(range.end)}).`}
        actions={
          <Button variant="primary" size="sm" onClick={onOpenAddTransaction}>
            <Plus className="w-4 h-4" />
            Record entry
          </Button>
        }
      />

      {/* Date filter pills */}
      <div className="flex flex-wrap items-center gap-2">
        {PRESETS.map((p) => {
          const active = preset === p.id
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreset(p.id)}
              className="px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer"
              style={
                active
                  ? {
                      backgroundColor: 'var(--accent-emerald)',
                      color: '#04120c',
                      borderColor: 'var(--accent-emerald)',
                      fontWeight: 600,
                    }
                  : {
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-secondary)',
                      borderColor: 'var(--border-subtle)',
                    }
              }
            >
              {p.label}
            </button>
          )
        })}

        {preset === 'custom' && (
          <div className="flex items-center gap-2 ml-1">
            <input
              type="date"
              aria-label="Start date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="mm-input py-1 px-2.5 text-xs w-auto"
            />
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>to</span>
            <input
              type="date"
              aria-label="End date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="mm-input py-1 px-2.5 text-xs w-auto"
            />
          </div>
        )}
      </div>

      {summary.otherCurrencyCount > 0 && (
        <div
          className="px-4 py-2.5 rounded-xl border text-xs flex items-center gap-2"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          <Info className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-blue-text)' }} />
          <span>
            {summary.otherCurrencyCount} transaction(s) in another currency were excluded from {currency} totals to prevent inaccurate cross-currency addition.
          </span>
        </div>
      )}

      {/* 8 KPI Cards */}
      <section aria-label="Key financial metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon
          const c = toneColors[kpi.tone]
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={kpi.onClick}
              className="mm-card p-4 text-left transition-transform hover:-translate-y-0.5 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  {kpi.label}
                </span>
                <span
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  style={{ backgroundColor: c.bg, color: c.fg }}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
              </div>
              <div
                className="mt-2.5 text-2xl font-bold tracking-tight font-mono tabular-nums truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                {kpi.value}
              </div>
              <div className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                {kpi.sub}
              </div>
            </button>
          )
        })}
      </section>

      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="mm-card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                Income vs Expenses
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Internal transfers excluded · Net of refunds
              </p>
            </div>
            <Badge tone="neutral">{chartMonthlyData.length} mo</Badge>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartMonthlyData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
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
                  contentStyle={tooltipStyle}
                  formatter={(value) => formatMoney(Math.round(Number(value) * (currency === 'JPY' ? 1 : 100)), currency)}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Income" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={36} />
                <Bar dataKey="Expenses" fill="#f06565" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mm-card p-5">
          <div className="mb-4">
            <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
              Expense Breakdown
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              By category for {range.label.toLowerCase()}
            </p>
          </div>
          {categoryBreakdown.length === 0 ? (
            <p className="text-xs py-16 text-center" style={{ color: 'var(--text-muted)' }}>
              No expenses recorded in this period.
            </p>
          ) : (
            <>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown.slice(0, 7).map((c) => ({
                        name: c.name,
                        value: minorToDisplayNumber(c.amountMinor, currency),
                        color: c.color,
                      }))}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={2}
                    >
                      {categoryBreakdown.slice(0, 7).map((c) => (
                        <Cell key={c.categoryId} fill={c.color} stroke="var(--bg-surface)" strokeWidth={2} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value) => formatMoney(Math.round(Number(value) * (currency === 'JPY' ? 1 : 100)), currency)}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 space-y-2">
                {categoryBreakdown.slice(0, 5).map((item) => (
                  <div key={item.categoryId} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                      <span className="truncate" style={{ color: 'var(--text-secondary)' }}>{item.name}</span>
                    </span>
                    <span className="font-mono tabular-nums shrink-0" style={{ color: 'var(--text-primary)' }}>
                      {item.sharePercent}%
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Secondary Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="mm-card p-5">
          <h2 className="text-base font-bold mb-1" style={{ color: 'var(--text-primary)' }}>
            Monthly Spending Trend
          </h2>
          <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
            Net monthly expenses trajectory
          </p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartMonthlyData}>
                <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="var(--text-muted)"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => formatMoneyAxis(Math.round(v * (currency === 'JPY' ? 1 : 100)), currency)}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => formatMoney(Math.round(Number(value) * (currency === 'JPY' ? 1 : 100)), currency)}
                />
                <Line type="monotone" dataKey="Expenses" stroke="#f06565" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mm-card p-5">
          <h2 className="text-base font-bold mb-1" style={{ color: 'var(--text-primary)' }}>
            Savings Progression
          </h2>
          <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
            Cumulative net cash flow in period
          </p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartMonthlyData}>
                <defs>
                  <linearGradient id="savingsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="var(--text-muted)"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => formatMoneyAxis(Math.round(v * (currency === 'JPY' ? 1 : 100)), currency)}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => formatMoney(Math.round(Number(value) * (currency === 'JPY' ? 1 : 100)), currency)}
                />
                <Area type="monotone" dataKey="Savings" stroke="#10b981" strokeWidth={2.5} fill="url(#savingsGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mm-card p-5">
          <h2 className="text-base font-bold mb-1" style={{ color: 'var(--text-primary)' }}>
            Cash-Flow Timeline
          </h2>
          <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
            Net surplus or deficit per interval
          </p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartFlowData}>
                <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="var(--text-muted)"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => formatMoneyAxis(Math.round(v * (currency === 'JPY' ? 1 : 100)), currency)}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => formatMoney(Math.round(Number(value) * (currency === 'JPY' ? 1 : 100)), currency)}
                />
                <Bar dataKey="Net" radius={[4, 4, 0, 0]}>
                  {chartFlowData.map((d) => (
                    <Cell key={d.label} fill={d.Net >= 0 ? '#10b981' : '#f06565'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Budget Performance + Smart Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="mm-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                Budget Performance
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Active limits calculated from current period transactions
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('budgets')}>
              Manage
            </Button>
          </div>
          {budgetStatuses.length === 0 ? (
            <p className="text-xs py-8 text-center" style={{ color: 'var(--text-muted)' }}>
              No budgets configured yet.
            </p>
          ) : (
            <div className="space-y-4">
              {budgetStatuses.slice(0, 5).map((bs) => {
                const pct = Math.min(100, bs.utilizationPercent)
                const barColor = bs.isOverBudget
                  ? 'var(--accent-coral)'
                  : bs.utilizationPercent >= 75
                    ? 'var(--accent-amber)'
                    : 'var(--accent-emerald)'
                return (
                  <div key={bs.budget.id}>
                    <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
                      <span className="font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                        {bs.budget.name}
                      </span>
                      <span className="font-mono tabular-nums shrink-0" style={{ color: bs.isOverBudget ? 'var(--accent-coral-text)' : 'var(--text-secondary)' }}>
                        {formatMoney(bs.spentMinor, currency, { hideDecimalsIfWhole: true })} /{' '}
                        {formatMoney(bs.budget.limitMinor, currency, { hideDecimalsIfWhole: true })}
                      </span>
                    </div>
                    <div
                      className="h-2 rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--bg-surface-elevated)' }}
                      role="progressbar"
                      aria-valuenow={Math.round(bs.utilizationPercent)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${bs.budget.name} utilization`}
                    >
                      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: barColor }} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="mm-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                Smart Financial Insights
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                100% local, explainable rules — no external AI calls
              </p>
            </div>
            <Badge tone="emerald">{insights.length} active</Badge>
          </div>
          {insights.length === 0 ? (
            <p className="text-xs py-8 text-center" style={{ color: 'var(--text-muted)' }}>
              All clear! No new insights to review right now.
            </p>
          ) : (
            <div className="space-y-3">
              {insights.slice(0, 4).map((ins) => {
                const Icon =
                  ins.tone === 'positive'
                    ? CheckCircle2
                    : ins.tone === 'alert' || ins.tone === 'warning'
                      ? AlertTriangle
                      : Info
                const color =
                  ins.tone === 'positive'
                    ? 'var(--accent-emerald-text)'
                    : ins.tone === 'alert'
                      ? 'var(--accent-coral-text)'
                      : ins.tone === 'warning'
                        ? 'var(--accent-amber-text)'
                        : 'var(--accent-blue-text)'
                return (
                  <div
                    key={ins.id}
                    className="p-3.5 rounded-xl border flex items-start gap-3"
                    style={{
                      backgroundColor: 'var(--bg-surface-elevated)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <Icon className="w-4 h-4 shrink-0 mt-0.5" style={{ color }} />
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onNavigate(ins.actionPage)}
                        className="text-sm font-semibold text-left hover:underline cursor-pointer"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {ins.title}
                      </button>
                      <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {ins.summary}
                      </p>
                      <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                        {ins.comparisonPeriod} · {ins.detail}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void dismissInsight(ins.id)}
                      aria-label={`Dismiss insight: ${ins.title}`}
                      className="p-1 rounded hover:bg-white/10 shrink-0 cursor-pointer"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
