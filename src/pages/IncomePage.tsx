import { useMemo } from 'react'
import { Plus, Repeat, TrendingUp } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { computeCategoryBreakdown, computeMonthlySeries } from '../core/calculations'
import { formatShortDate, getPresetDateRange } from '../core/dates'
import { formatMoney, formatMoneyAxis, minorToDisplayNumber, sumMinor } from '../core/money'
import type { Transaction } from '../core/types'
import { useMoneyMap } from '../storage/store'
import { Button } from '../components/ui/Button'
import { Badge, PageHeader } from '../components/ui/Primitives'

export function IncomePage({
  onAddIncome,
  onEdit,
}: {
  onAddIncome: () => void
  onEdit: (tx: Transaction) => void
}) {
  const { transactions, categories, settings } = useMoneyMap()
  const currency = settings.baseCurrency
  const range = useMemo(() => getPresetDateRange('last_6_months'), [])
  const thisMonth = useMemo(() => getPresetDateRange('this_month'), [])

  const incomeTxs = useMemo(
    () =>
      transactions
        .filter((t) => t.type === 'income' && t.currency === currency)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [transactions, currency],
  )

  const received = useMemo(
    () => incomeTxs.filter((t) => t.status !== 'expected'),
    [incomeTxs],
  )
  const expected = useMemo(
    () => incomeTxs.filter((t) => t.status === 'expected'),
    [incomeTxs],
  )
  const receivedThisMonth = useMemo(
    () =>
      sumMinor(
        received
          .filter((t) => t.date >= thisMonth.start && t.date <= thisMonth.end)
          .map((t) => t.amountMinor),
      ),
    [received, thisMonth],
  )
  const expectedTotal = useMemo(() => sumMinor(expected.map((t) => t.amountMinor)), [expected])
  const recurringCount = useMemo(() => received.filter((t) => t.isRecurring).length, [received])

  const sources = useMemo(
    () => computeCategoryBreakdown(transactions, categories, range, currency, 'income'),
    [transactions, categories, range, currency],
  )
  const monthly = useMemo(
    () => computeMonthlySeries(transactions, range, currency),
    [transactions, range, currency],
  )
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Income Management"
        subtitle="Clearly separates received income from expected future earnings."
        actions={
          <Button variant="primary" onClick={onAddIncome}>
            <Plus className="w-4 h-4" />
            Record income
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="mm-card p-5">
          <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>Received this month</div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2" style={{ color: 'var(--accent-emerald-text)' }}>
            {formatMoney(receivedThisMonth, currency)}
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>Included in account balances</div>
        </div>
        <div className="mm-card p-5">
          <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>Expected future income</div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2" style={{ color: 'var(--accent-amber-text)' }}>
            {formatMoney(expectedTotal, currency)}
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            {expected.length} pending item(s) · Excluded from cash balance
          </div>
        </div>
        <div className="mm-card p-5">
          <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>Recurring income entries</div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2" style={{ color: 'var(--text-primary)' }}>
            {recurringCount}
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>Marked recurring in ledger</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="mm-card p-5 lg:col-span-2">
          <h2 className="text-base font-bold mb-1" style={{ color: 'var(--text-primary)' }}>Monthly Received Income</h2>
          <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>Last 6 months ({currency})</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly.map((m) => ({ label: m.label, Income: minorToDisplayNumber(m.incomeMinor, currency) }))}>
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
                <Bar dataKey="Income" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mm-card p-5">
          <h2 className="text-base font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Income Sources (6 mo)</h2>
          <div className="space-y-3">
            {sources.length === 0 ? (
              <p className="text-xs text-center py-10" style={{ color: 'var(--text-muted)' }}>No income logged yet.</p>
            ) : (
              sources.map((src) => (
                <div key={src.categoryId}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium" style={{ color: 'var(--text-primary)' }}>{src.name}</span>
                    <span className="font-mono tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                      {formatMoney(src.amountMinor, currency, { hideDecimalsIfWhole: true })} ({src.sharePercent}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-surface-elevated)' }}>
                    <div className="h-full rounded-full" style={{ width: `${src.sharePercent}%`, backgroundColor: src.color }} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="mm-card p-5">
        <h2 className="text-base font-bold mb-4 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
          <TrendingUp className="w-4 h-4" style={{ color: 'var(--accent-emerald-text)' }} />
          Income History
        </h2>
        <div className="mm-table-wrapper">
          <table className="mm-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
                <th>Source</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {incomeTxs.slice(0, 25).map((tx) => (
                <tr key={tx.id} className="cursor-pointer" onClick={() => onEdit(tx)}>
                  <td className="font-mono text-xs" style={{ color: 'var(--text-secondary)' }}>{formatShortDate(tx.date)}</td>
                  <td className="font-medium" style={{ color: 'var(--text-primary)' }}>
                    <span className="flex items-center gap-2">
                      {tx.description}
                      {tx.isRecurring && <Repeat className="w-3 h-3" style={{ color: 'var(--accent-blue-text)' }} />}
                    </span>
                  </td>
                  <td className="text-xs" style={{ color: 'var(--text-secondary)' }}>{catMap.get(tx.categoryId)?.name ?? 'Other'}</td>
                  <td>
                    <Badge tone={tx.status === 'expected' ? 'amber' : 'emerald'}>
                      {tx.status === 'expected' ? 'Expected' : 'Received'}
                    </Badge>
                  </td>
                  <td className="font-mono font-semibold tabular-nums" style={{ textAlign: 'right', color: 'var(--accent-emerald-text)' }}>
                    +{formatMoney(tx.amountMinor, tx.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
