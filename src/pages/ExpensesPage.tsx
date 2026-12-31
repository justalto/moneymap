import { useMemo } from 'react'
import { Paperclip, Plus, Store, TrendingDown } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  computeCategoryBreakdown,
  computeMerchantTotals,
  computeMonthlySeries,
} from '../core/calculations'
import { formatShortDate, getPresetDateRange } from '../core/dates'
import { formatMoney, formatMoneyAxis, minorToDisplayNumber } from '../core/money'
import type { Transaction } from '../core/types'
import { useMoneyMap } from '../storage/store'
import { Button } from '../components/ui/Button'
import { Badge, PageHeader } from '../components/ui/Primitives'

export function ExpensesPage({
  onAddExpense,
  onEdit,
}: {
  onAddExpense: () => void
  onEdit: (tx: Transaction) => void
}) {
  const { transactions, categories, attachments, settings } = useMoneyMap()
  const currency = settings.baseCurrency
  const thisMonth = useMemo(() => getPresetDateRange('this_month'), [])
  const last6 = useMemo(() => getPresetDateRange('last_6_months'), [])

  const categoryData = useMemo(
    () => computeCategoryBreakdown(transactions, categories, thisMonth, currency, 'expense'),
    [transactions, categories, thisMonth, currency],
  )
  const monthly = useMemo(
    () => computeMonthlySeries(transactions, last6, currency),
    [transactions, last6, currency],
  )
  const merchants = useMemo(
    () => computeMerchantTotals(transactions, last6, currency).slice(0, 8),
    [transactions, last6, currency],
  )
  const largestExpenses = useMemo(
    () =>
      transactions
        .filter((t) => t.type === 'expense' && t.currency === currency && t.date >= last6.start)
        .sort((a, b) => b.amountMinor - a.amountMinor)
        .slice(0, 8),
    [transactions, currency, last6],
  )
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expense Analysis"
        subtitle="Track category spending, monthly trends, top merchants, and largest purchases."
        actions={
          <Button variant="primary" onClick={onAddExpense}>
            <Plus className="w-4 h-4" />
            Record expense
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="mm-card p-5">
          <h2 className="text-base font-bold mb-1" style={{ color: 'var(--text-primary)' }}>Monthly Expense Comparison</h2>
          <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>Net expenses (refunds deducted) over 6 months</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly.map((m) => ({ label: m.label, Expenses: minorToDisplayNumber(m.expensesMinor, currency) }))}>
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
                <Bar dataKey="Expenses" fill="#f06565" radius={[6, 6, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mm-card p-5">
          <h2 className="text-base font-bold mb-1" style={{ color: 'var(--text-primary)' }}>This Month by Category</h2>
          <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>Including optional category spending limits</p>
          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {categoryData.length === 0 ? (
              <p className="text-xs text-center py-12" style={{ color: 'var(--text-muted)' }}>No expenses this month.</p>
            ) : (
              categoryData.map((c) => {
                const limit = catMap.get(c.categoryId)?.monthlyLimitMinor
                return (
                  <div key={c.categoryId}>
                    <div className="flex justify-between text-xs mb-1 gap-2">
                      <span className="font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                        {c.name} <span style={{ color: 'var(--text-muted)' }}>({c.transactionCount})</span>
                      </span>
                      <span className="font-mono tabular-nums shrink-0" style={{ color: 'var(--text-secondary)' }}>
                        {formatMoney(c.amountMinor, currency, { hideDecimalsIfWhole: true })}
                        {limit ? ` / ${formatMoney(limit, currency, { hideDecimalsIfWhole: true })}` : ` (${c.sharePercent}%)`}
                      </span>
                    </div>
                    <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-surface-elevated)' }}>
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, limit ? (c.amountMinor / limit) * 100 : c.sharePercent)}%`,
                          backgroundColor: limit && c.amountMinor > limit ? 'var(--accent-coral)' : c.color,
                        }}
                      />
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="mm-card p-5">
          <h2 className="text-base font-bold mb-4 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <TrendingDown className="w-4 h-4" style={{ color: 'var(--accent-coral-text)' }} />
            Largest Expenses (6 mo)
          </h2>
          <div className="space-y-2.5">
            {largestExpenses.map((tx) => (
              <button
                key={tx.id}
                type="button"
                onClick={() => onEdit(tx)}
                className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-white/6 cursor-pointer text-left"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>{tx.description}</div>
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {formatShortDate(tx.date)} · {catMap.get(tx.categoryId)?.name ?? 'Other'}
                  </div>
                </div>
                <span className="font-mono text-sm font-semibold tabular-nums shrink-0" style={{ color: 'var(--accent-coral-text)' }}>
                  {formatMoney(tx.amountMinor, tx.currency)}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="mm-card p-5">
          <h2 className="text-base font-bold mb-4 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <Store className="w-4 h-4" style={{ color: 'var(--accent-blue-text)' }} />
            Top Merchants (6 mo)
          </h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                layout="vertical"
                data={merchants.slice(0, 6).map((m) => ({
                  name: m.merchant.length > 18 ? m.merchant.slice(0, 18) + '…' : m.merchant,
                  Total: minorToDisplayNumber(m.totalMinor, currency),
                }))}
                margin={{ left: 10, right: 16 }}
              >
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" width={120} stroke="var(--text-secondary)" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)', borderRadius: '0.75rem', fontSize: 12 }}
                  formatter={(value) => formatMoney(Math.round(Number(value) * (currency === 'JPY' ? 1 : 100)), currency)}
                />
                <Bar dataKey="Total" radius={[0, 6, 6, 0]} maxBarSize={24}>
                  {merchants.slice(0, 6).map((m, idx) => (
                    <Cell key={m.merchant} fill={idx === 0 ? '#f06565' : idx === 1 ? '#f97316' : '#3b82f6'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 pt-3 border-t flex items-center justify-between text-xs" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
            <span className="inline-flex items-center gap-1.5">
              <Paperclip className="w-3.5 h-3.5" /> Local receipt attachments stored
            </span>
            <Badge tone="neutral">{attachments.length}</Badge>
          </div>
        </div>
      </div>
    </div>
  )
}
