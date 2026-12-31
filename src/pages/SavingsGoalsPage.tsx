import React, { useState } from 'react'
import { Pencil, Plus, Target, Trash2 } from 'lucide-react'
import { addMonthsISO, daysBetweenISO, formatShortDate, todayISO } from '../core/dates'
import {
  CURRENCY_LIST,
  addMinor,
  formatMoney,
  minorToDecimalString,
  parseMoneyToMinor,
  type CurrencyCode,
} from '../core/money'
import type { SavingsGoal } from '../core/types'
import { createId } from '../core/validation'
import { useMoneyMap } from '../storage/store'
import { Button } from '../components/ui/Button'
import { Dialog } from '../components/ui/Dialog'
import { Badge, EmptyState, PageHeader } from '../components/ui/Primitives'

export function SavingsGoalsPage() {
  const { savingsGoals, settings, upsertGoal, removeGoal, notify } = useMoneyMap()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<SavingsGoal | null>(null)
  const [contribGoal, setContribGoal] = useState<SavingsGoal | null>(null)

  const [name, setName] = useState('')
  const [targetStr, setTargetStr] = useState('')
  const [currentStr, setCurrentStr] = useState('0')
  const [targetDate, setTargetDate] = useState(addMonthsISO(todayISO(), 6))
  const [currency, setCurrency] = useState<CurrencyCode>(settings.baseCurrency)
  const [color, setColor] = useState('#10b981')
  const [description, setDescription] = useState('')

  const [contribAmt, setContribAmt] = useState('')
  const [contribDate, setContribDate] = useState(todayISO())
  const [contribNote, setContribNote] = useState('')

  const openCreate = () => {
    setEditing(null)
    setName('')
    setTargetStr('')
    setCurrentStr('0')
    setTargetDate(addMonthsISO(todayISO(), 6))
    setCurrency(settings.baseCurrency)
    setColor('#10b981')
    setDescription('')
    setModalOpen(true)
  }

  const openEdit = (g: SavingsGoal) => {
    setEditing(g)
    setName(g.name)
    setTargetStr(minorToDecimalString(g.targetMinor, g.currency))
    setCurrentStr(minorToDecimalString(g.currentMinor, g.currency))
    setTargetDate(g.targetDate)
    setCurrency(g.currency)
    setColor(g.color)
    setDescription(g.description)
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const targetMinor = parseMoneyToMinor(targetStr, currency, { allowZero: false })
    const currentMinor = parseMoneyToMinor(currentStr, currency, { allowZero: true })
    if (targetMinor === null || currentMinor === null || !name.trim()) {
      notify('Enter a valid goal name, target amount, and current amount.', 'error')
      return
    }
    const now = new Date().toISOString()
    await upsertGoal({
      id: editing?.id ?? createId('goal'),
      name: name.trim(),
      targetMinor,
      currentMinor,
      targetDate,
      currency,
      description: description.trim(),
      color,
      contributions: editing?.contributions ?? [],
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    })
    notify(editing ? 'Goal updated.' : 'Savings goal created.')
    setModalOpen(false)
  }

  const handleContribute = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!contribGoal) return
    const amountMinor = parseMoneyToMinor(contribAmt, contribGoal.currency, { allowZero: false })
    if (amountMinor === null) {
      notify('Enter a contribution amount greater than zero.', 'error')
      return
    }
    const nextGoal: SavingsGoal = {
      ...contribGoal,
      currentMinor: addMinor(contribGoal.currentMinor, amountMinor),
      contributions: [
        { id: createId('gc'), amountMinor, date: contribDate, note: contribNote.trim() || 'Manual contribution' },
        ...contribGoal.contributions,
      ],
      updatedAt: new Date().toISOString(),
    }
    await upsertGoal(nextGoal)
    notify(`Added ${formatMoney(amountMinor, contribGoal.currency)} to ${contribGoal.name}.`)
    setContribGoal(null)
    setContribAmt('')
    setContribNote('')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Savings Goals"
        subtitle="Track deliberate goal contributions manually — account balances are never auto-classified as savings."
        actions={
          <Button variant="primary" onClick={openCreate}>
            <Plus className="w-4 h-4" />
            New goal
          </Button>
        }
      />

      {savingsGoals.length === 0 ? (
        <EmptyState
          icon={<Target className="w-6 h-6" />}
          title="No savings goals yet"
          description="Set targets for an emergency fund, laptop, education, holiday, or house deposit and log contributions."
          action={<Button variant="primary" onClick={openCreate}>Create first goal</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {savingsGoals.map((goal) => {
            const pct = goal.targetMinor > 0 ? Math.min(100, Math.round((goal.currentMinor / goal.targetMinor) * 1000) / 10) : 0
            const remaining = Math.max(0, goal.targetMinor - goal.currentMinor)
            const daysLeft = daysBetweenISO(todayISO(), goal.targetDate)
            return (
              <div key={goal.id} className="mm-card p-5 space-y-4 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-base font-bold truncate" style={{ color: 'var(--text-primary)' }}>{goal.name}</h2>
                    <div className="flex items-center gap-1.5 mt-1">
                      <Badge tone={pct >= 100 ? 'emerald' : 'blue'}>{pct}% complete</Badge>
                      <Badge tone="neutral">{daysLeft >= 0 ? `${daysLeft}d left` : 'Past target date'}</Badge>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button type="button" onClick={() => openEdit(goal)} aria-label={`Edit ${goal.name}`} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (window.confirm(`Delete goal "${goal.name}"?`)) {
                          await removeGoal(goal.id)
                          notify('Savings goal removed.')
                        }
                      }}
                      aria-label={`Delete ${goal.name}`}
                      className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                      style={{ color: 'var(--accent-coral-text)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {goal.description && <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{goal.description}</p>}

                <div>
                  <div className="flex justify-between text-xs mb-1.5 font-mono tabular-nums">
                    <span style={{ color: 'var(--accent-emerald-text)' }}>{formatMoney(goal.currentMinor, goal.currency, { hideDecimalsIfWhole: true })}</span>
                    <span style={{ color: 'var(--text-muted)' }}>{formatMoney(goal.targetMinor, goal.currency, { hideDecimalsIfWhole: true })}</span>
                  </div>
                  <div className="h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-surface-elevated)' }}>
                    <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: goal.color }} />
                  </div>
                  <div className="flex justify-between text-[11px] mt-1.5" style={{ color: 'var(--text-muted)' }}>
                    <span>Remaining: {formatMoney(remaining, goal.currency, { hideDecimalsIfWhole: true })}</span>
                    <span>Target: {formatShortDate(goal.targetDate)}</span>
                  </div>
                </div>

                {goal.contributions.length > 0 && (
                  <div className="pt-3 border-t space-y-1" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div className="text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--text-muted)' }}>
                      Recent contributions
                    </div>
                    {goal.contributions.slice(0, 3).map((c) => (
                      <div key={c.id} className="flex justify-between text-xs">
                        <span className="truncate" style={{ color: 'var(--text-secondary)' }}>{formatShortDate(c.date)} · {c.note}</span>
                        <span className="font-mono tabular-nums shrink-0" style={{ color: 'var(--accent-emerald-text)' }}>
                          +{formatMoney(c.amountMinor, goal.currency, { hideDecimalsIfWhole: true })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-auto pt-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      setContribGoal(goal)
                      setContribDate(todayISO())
                      setContribAmt('')
                      setContribNote('')
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Record contribution
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Dialog open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit savings goal' : 'New savings goal'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="g-name" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Goal name *</label>
            <input id="g-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Emergency Fund" className="mm-input" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="g-target" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Target amount *</label>
              <input id="g-target" required inputMode="decimal" value={targetStr} onChange={(e) => setTargetStr(e.target.value)} className="mm-input font-mono" />
            </div>
            <div>
              <label htmlFor="g-current" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Current saved</label>
              <input id="g-current" required inputMode="decimal" value={currentStr} onChange={(e) => setCurrentStr(e.target.value)} className="mm-input font-mono" />
            </div>
            <div>
              <label htmlFor="g-curr" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Currency</label>
              <select id="g-curr" value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)} className="mm-input">
                {CURRENCY_LIST.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="g-date" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Target date *</label>
              <input id="g-date" type="date" required value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className="mm-input" />
            </div>
            <div>
              <label htmlFor="g-color" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Color</label>
              <input id="g-color" type="color" value={color} onChange={(e) => setColor(e.target.value)} className="mm-input h-10 p-1 cursor-pointer" />
            </div>
          </div>
          <div>
            <label htmlFor="g-desc" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Description</label>
            <textarea id="g-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="mm-input resize-none" />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit">{editing ? 'Save changes' : 'Create goal'}</Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(contribGoal)}
        onClose={() => setContribGoal(null)}
        title={`Add to ${contribGoal?.name ?? 'goal'}`}
        size="sm"
      >
        <form onSubmit={handleContribute} className="space-y-4">
          <div>
            <label htmlFor="gc-amt" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Contribution amount ({contribGoal?.currency}) *
            </label>
            <input id="gc-amt" required inputMode="decimal" value={contribAmt} onChange={(e) => setContribAmt(e.target.value)} className="mm-input font-mono" />
          </div>
          <div>
            <label htmlFor="gc-date" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Date</label>
            <input id="gc-date" type="date" required value={contribDate} onChange={(e) => setContribDate(e.target.value)} className="mm-input" />
          </div>
          <div>
            <label htmlFor="gc-note" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Note</label>
            <input id="gc-note" value={contribNote} onChange={(e) => setContribNote(e.target.value)} placeholder="e.g. Monthly transfer" className="mm-input" />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <Button variant="ghost" onClick={() => setContribGoal(null)}>Cancel</Button>
            <Button variant="primary" type="submit">Add contribution</Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
