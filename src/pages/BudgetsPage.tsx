import React, { useMemo, useState } from 'react'
import { AlertTriangle, Bell, CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react'
import { computeBudgetStatus } from '../core/calculations'
import { CURRENCY_LIST, formatMoney, minorToDecimalString, parseMoneyToMinor, type CurrencyCode } from '../core/money'
import type { Budget, BudgetPeriod } from '../core/types'
import { createId } from '../core/validation'
import { useMoneyMap } from '../storage/store'
import { Button } from '../components/ui/Button'
import { Dialog } from '../components/ui/Dialog'
import { Badge, EmptyState, PageHeader } from '../components/ui/Primitives'

export function BudgetsPage() {
  const { budgets, categories, transactions, settings, upsertBudget, removeBudget, notify } = useMoneyMap()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Budget | null>(null)

  const [name, setName] = useState('')
  const [period, setPeriod] = useState<BudgetPeriod>('monthly')
  const [categoryId, setCategoryId] = useState<string>('')
  const [limitStr, setLimitStr] = useState('')
  const [currency, setCurrency] = useState<CurrencyCode>(settings.baseCurrency)
  const [thresholdsStr, setThresholdsStr] = useState('50, 75, 90, 100')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [notes, setNotes] = useState('')

  const statuses = useMemo(
    () => budgets.map((b) => computeBudgetStatus(b, transactions, categories)),
    [budgets, transactions, categories],
  )
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])

  const openCreate = () => {
    setEditing(null)
    setName('')
    setPeriod('monthly')
    setCategoryId('')
    setLimitStr('')
    setCurrency(settings.baseCurrency)
    setThresholdsStr('50, 75, 90, 100')
    setStartDate('')
    setEndDate('')
    setNotes('')
    setModalOpen(true)
  }

  const openEdit = (b: Budget) => {
    setEditing(b)
    setName(b.name)
    setPeriod(b.period)
    setCategoryId(b.categoryId ?? '')
    setLimitStr(minorToDecimalString(b.limitMinor, b.currency))
    setCurrency(b.currency)
    setThresholdsStr(b.alertThresholds.join(', '))
    setStartDate(b.startDate ?? '')
    setEndDate(b.endDate ?? '')
    setNotes(b.notes)
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const limitMinor = parseMoneyToMinor(limitStr, currency, { allowZero: false })
    if (limitMinor === null || !name.trim()) {
      notify('Enter a valid budget name and limit greater than zero.', 'error')
      return
    }
    const alertThresholds = thresholdsStr
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0 && n <= 200)
      .sort((a, b) => a - b)

    const now = new Date().toISOString()
    await upsertBudget({
      id: editing?.id ?? createId('bgt'),
      name: name.trim(),
      period,
      categoryId: categoryId || null,
      limitMinor,
      currency,
      startDate: period === 'custom' ? startDate || undefined : undefined,
      endDate: period === 'custom' ? endDate || undefined : undefined,
      alertThresholds: alertThresholds.length > 0 ? alertThresholds : [50, 75, 90, 100],
      notes: notes.trim(),
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    })
    notify(editing ? 'Budget updated.' : 'Budget created.')
    setModalOpen(false)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Budgets"
        subtitle="Dynamic spending limits calculated live from stored transactions and refunds."
        actions={
          <Button variant="primary" onClick={openCreate}>
            <Plus className="w-4 h-4" />
            Create budget
          </Button>
        }
      />

      {!settings.budgetAlertsEnabled && (
        <div
          className="px-4 py-3 rounded-xl border text-xs flex items-center gap-2"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
        >
          <Bell className="w-4 h-4 shrink-0" />
          <span>In-app budget threshold alerts are currently paused in Settings (respecting your consent preference).</span>
        </div>
      )}

      {statuses.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="w-6 h-6" />}
          title="No budgets yet"
          description="Set monthly, weekly, annual, or custom budgets per category or overall spending."
          action={<Button variant="primary" onClick={openCreate}>Create first budget</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {statuses.map((st) => {
            const { budget } = st
            const cat = budget.categoryId ? catMap.get(budget.categoryId) : null
            const pctClamped = Math.min(100, st.utilizationPercent)
            const barColor = st.isOverBudget
              ? 'var(--accent-coral)'
              : st.utilizationPercent >= 90
                ? 'var(--accent-coral)'
                : st.utilizationPercent >= 75
                  ? 'var(--accent-amber)'
                  : 'var(--accent-emerald)'

            return (
              <div key={budget.id} className="mm-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                        {budget.name}
                      </h2>
                      <Badge tone={budget.period === 'monthly' ? 'blue' : 'neutral'}>
                        {budget.period}
                      </Badge>
                      {cat && <Badge tone="neutral">{cat.name}</Badge>}
                    </div>
                    <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                      {st.range.label} · Alerts at {budget.alertThresholds.join('%, ')}%
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button type="button" onClick={() => openEdit(budget)} aria-label={`Edit ${budget.name}`} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (window.confirm(`Delete budget "${budget.name}"?`)) {
                          await removeBudget(budget.id)
                          notify('Budget deleted.')
                        }
                      }}
                      aria-label={`Delete ${budget.name}`}
                      className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                      style={{ color: 'var(--accent-coral-text)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-xl p-2.5" style={{ backgroundColor: 'var(--bg-surface-elevated)' }}>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Limit</div>
                    <div className="text-sm font-bold font-mono tabular-nums mt-0.5" style={{ color: 'var(--text-primary)' }}>
                      {formatMoney(budget.limitMinor, budget.currency, { hideDecimalsIfWhole: true })}
                    </div>
                  </div>
                  <div className="rounded-xl p-2.5" style={{ backgroundColor: 'var(--bg-surface-elevated)' }}>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Spent</div>
                    <div className="text-sm font-bold font-mono tabular-nums mt-0.5" style={{ color: st.isOverBudget ? 'var(--accent-coral-text)' : 'var(--text-primary)' }}>
                      {formatMoney(st.spentMinor, budget.currency, { hideDecimalsIfWhole: true })}
                    </div>
                  </div>
                  <div className="rounded-xl p-2.5" style={{ backgroundColor: 'var(--bg-surface-elevated)' }}>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{st.remainingMinor < 0 ? 'Over by' : 'Remaining'}</div>
                    <div className="text-sm font-bold font-mono tabular-nums mt-0.5" style={{ color: st.remainingMinor < 0 ? 'var(--accent-coral-text)' : 'var(--accent-emerald-text)' }}>
                      {formatMoney(Math.abs(st.remainingMinor), budget.currency, { hideDecimalsIfWhole: true })}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="font-medium" style={{ color: 'var(--text-secondary)' }}>Utilization</span>
                    <span className="font-mono font-semibold tabular-nums" style={{ color: barColor }}>
                      {st.utilizationPercent}%
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-surface-elevated)' }}>
                    <div className="h-full rounded-full transition-all" style={{ width: `${pctClamped}%`, backgroundColor: barColor }} />
                  </div>
                </div>

                {settings.budgetAlertsEnabled && st.highestThresholdReached !== null && (
                  <div
                    className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg font-medium"
                    style={{
                      backgroundColor: st.isOverBudget ? 'var(--accent-coral-soft)' : 'var(--accent-amber-soft)',
                      color: st.isOverBudget ? 'var(--accent-coral-text)' : 'var(--accent-amber-text)',
                    }}
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {st.isOverBudget
                        ? `Over budget! Crossed ${st.highestThresholdReached}% threshold.`
                        : `Reached ${st.highestThresholdReached}% of your configured budget limit.`}
                    </span>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      <Dialog open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit budget' : 'Create budget'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="bgt-name" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Budget name *</label>
            <input id="bgt-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Monthly Food Budget" className="mm-input" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="bgt-period" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Period *</label>
              <select id="bgt-period" value={period} onChange={(e) => setPeriod(e.target.value as BudgetPeriod)} className="mm-input">
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="annual">Annual</option>
                <option value="custom">Custom range</option>
              </select>
            </div>
            <div>
              <label htmlFor="bgt-limit" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Spending limit *</label>
              <input id="bgt-limit" required inputMode="decimal" value={limitStr} onChange={(e) => setLimitStr(e.target.value)} placeholder="8000" className="mm-input font-mono" />
            </div>
            <div>
              <label htmlFor="bgt-curr" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Currency *</label>
              <select id="bgt-curr" value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)} className="mm-input">
                {CURRENCY_LIST.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
              </select>
            </div>
          </div>

          {period === 'custom' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="bgt-start" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Start date</label>
                <input id="bgt-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="mm-input" />
              </div>
              <div>
                <label htmlFor="bgt-end" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>End date</label>
                <input id="bgt-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="mm-input" />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="bgt-cat" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Category scope</label>
            <select id="bgt-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="mm-input">
              <option value="">All expense categories (overall budget)</option>
              {categories.filter((c) => c.kind !== 'income').map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="bgt-thresh" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Alert thresholds % (comma-separated)
            </label>
            <input id="bgt-thresh" value={thresholdsStr} onChange={(e) => setThresholdsStr(e.target.value)} placeholder="50, 75, 90, 100" className="mm-input font-mono" />
          </div>

          <div>
            <label htmlFor="bgt-notes" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Notes</label>
            <textarea id="bgt-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="mm-input resize-none" />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit">{editing ? 'Save changes' : 'Create budget'}</Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
