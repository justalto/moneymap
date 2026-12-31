import React, { useMemo, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { getSubscriptionOccurrencesInRange } from '../core/calculations'
import {
  addDaysISO,
  endOfMonthISO,
  formatMonthLabel,
  formatShortDate,
  pad2,
  startOfMonthISO,
  startOfWeekISO,
  todayISO,
} from '../core/dates'
import { formatMoney, minorToDecimalString, parseMoneyToMinor } from '../core/money'
import type { Reminder, ReminderType } from '../core/types'
import { createId } from '../core/validation'
import { useMoneyMap } from '../storage/store'
import { Button } from '../components/ui/Button'
import { Dialog } from '../components/ui/Dialog'
import { Badge, PageHeader } from '../components/ui/Primitives'

interface CalendarEvent {
  id: string
  date: string
  title: string
  kind: 'reminder' | 'subscription' | 'expected_income' | 'goal'
  amountMinor?: number | null
  currency: Reminder['currency']
  completed?: boolean
  reminderRef?: Reminder
}

export function CalendarPage() {
  const { reminders, subscriptions, transactions, savingsGoals, settings, upsertReminder, removeReminder, notify } = useMoneyMap()
  const [view, setView] = useState<'month' | 'week'>('month')
  const [cursorDate, setCursorDate] = useState(todayISO())
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Reminder | null>(null)

  const [title, setTitle] = useState('')
  const [type, setType] = useState<ReminderType>('bill')
  const [date, setDate] = useState(todayISO())
  const [amountStr, setAmountStr] = useState('')
  const [recurring, setRecurring] = useState<Reminder['recurring']>('none')
  const [notes, setNotes] = useState('')

  const monthStart = startOfMonthISO(cursorDate)
  const monthEnd = endOfMonthISO(cursorDate)
  const weekStart = startOfWeekISO(cursorDate)
  const weekEnd = addDaysISO(weekStart, 6)

  const activeRange = useMemo(
    () => (view === 'month' ? { start: monthStart, end: monthEnd, label: 'Month' } : { start: weekStart, end: weekEnd, label: 'Week' }),
    [view, monthStart, monthEnd, weekStart, weekEnd],
  )

  const events = useMemo<CalendarEvent[]>(() => {
    const out: CalendarEvent[] = []
    for (const r of reminders) {
      if (r.date >= activeRange.start && r.date <= activeRange.end) {
        out.push({
          id: `r_${r.id}`,
          date: r.date,
          title: r.title,
          kind: r.type === 'expected_income' ? 'expected_income' : 'reminder',
          amountMinor: r.amountMinor,
          currency: r.currency,
          completed: r.completed,
          reminderRef: r,
        })
      }
    }
    for (const sub of subscriptions) {
      for (const d of getSubscriptionOccurrencesInRange(sub, activeRange)) {
        out.push({
          id: `s_${sub.id}_${d}`,
          date: d,
          title: sub.name,
          kind: 'subscription',
          amountMinor: sub.costMinor,
          currency: sub.currency,
        })
      }
    }
    for (const tx of transactions) {
      if (tx.type === 'income' && tx.status === 'expected' && tx.date >= activeRange.start && tx.date <= activeRange.end) {
        out.push({
          id: `e_${tx.id}`,
          date: tx.date,
          title: tx.description,
          kind: 'expected_income',
          amountMinor: tx.amountMinor,
          currency: tx.currency,
        })
      }
    }
    for (const g of savingsGoals) {
      if (g.targetDate >= activeRange.start && g.targetDate <= activeRange.end) {
        out.push({
          id: `g_${g.id}`,
          date: g.targetDate,
          title: `Goal target: ${g.name}`,
          kind: 'goal',
          amountMinor: g.targetMinor,
          currency: g.currency,
        })
      }
    }
    return out.sort((a, b) => a.date.localeCompare(b.date))
  }, [reminders, subscriptions, transactions, savingsGoals, activeRange])

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>()
    for (const ev of events) {
      map.set(ev.date, [...(map.get(ev.date) ?? []), ev])
    }
    return map
  }, [events])

  const shiftPeriod = (dir: -1 | 1) => {
    if (view === 'week') {
      setCursorDate(addDaysISO(cursorDate, dir * 7))
    } else {
      const [y, m] = cursorDate.split('-').map(Number)
      const next = new Date(y, m - 1 + dir, 1)
      setCursorDate(`${next.getFullYear()}-${pad2(next.getMonth() + 1)}-01`)
    }
  }

  const gridDays = useMemo(() => {
    if (view === 'week') {
      return Array.from({ length: 7 }, (_, i) => addDaysISO(weekStart, i))
    }
    const start = startOfWeekISO(monthStart)
    const days: string[] = []
    for (let i = 0; i < 42; i += 1) {
      days.push(addDaysISO(start, i))
    }
    return days
  }, [view, weekStart, monthStart])

  const openCreate = (defaultDate = todayISO()) => {
    setEditing(null)
    setTitle('')
    setType('bill')
    setDate(defaultDate)
    setAmountStr('')
    setRecurring('none')
    setNotes('')
    setModalOpen(true)
  }

  const openEdit = (r: Reminder) => {
    setEditing(r)
    setTitle(r.title)
    setType(r.type)
    setDate(r.date)
    setAmountStr(r.amountMinor ? minorToDecimalString(r.amountMinor, r.currency) : '')
    setRecurring(r.recurring)
    setNotes(r.notes)
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    const amountMinor = amountStr.trim()
      ? parseMoneyToMinor(amountStr, settings.baseCurrency, { allowZero: false })
      : null
    if (amountStr.trim() && amountMinor === null) {
      notify('Enter a valid amount or leave it blank.', 'error')
      return
    }
    await upsertReminder({
      id: editing?.id ?? createId('rem'),
      title: title.trim(),
      type,
      date,
      amountMinor,
      currency: settings.baseCurrency,
      recurring,
      completed: editing?.completed ?? false,
      notes: notes.trim(),
      createdAt: editing?.createdAt ?? new Date().toISOString(),
    })
    notify(editing ? 'Reminder updated.' : 'Reminder added to calendar.')
    setModalOpen(false)
  }

  const kindColor = (k: CalendarEvent['kind']) =>
    k === 'expected_income'
      ? { bg: 'var(--accent-emerald-soft)', fg: 'var(--accent-emerald-text)' }
      : k === 'subscription'
        ? { bg: 'var(--accent-coral-soft)', fg: 'var(--accent-coral-text)' }
        : k === 'goal'
          ? { bg: 'var(--accent-violet-soft)', fg: 'var(--accent-violet-text)' }
          : { bg: 'var(--accent-blue-soft)', fg: 'var(--accent-blue-text)' }

  const today = todayISO()

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Calendar"
        subtitle="Track expected income, bills, subscription renewals, budget reviews, and savings milestones."
        actions={
          <Button variant="primary" onClick={() => openCreate()}>
            <Plus className="w-4 h-4" />
            Add reminder
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button size="icon" variant="secondary" onClick={() => shiftPeriod(-1)} aria-label="Previous period">
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <h2 className="text-base font-bold min-w-[160px] text-center" style={{ color: 'var(--text-primary)' }}>
            {view === 'month' ? formatMonthLabel(cursorDate.slice(0, 7), false) : `${formatShortDate(weekStart)} – ${formatShortDate(weekEnd)}`}
          </h2>
          <Button size="icon" variant="secondary" onClick={() => shiftPeriod(1)} aria-label="Next period">
            <ChevronRight className="w-4 h-4" />
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setCursorDate(todayISO())}>Today</Button>
        </div>
        <div className="flex gap-1.5">
          {(['month', 'week'] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium capitalize border cursor-pointer"
              style={
                view === v
                  ? { backgroundColor: 'var(--accent-emerald)', color: '#04120c', borderColor: 'var(--accent-emerald)', fontWeight: 600 }
                  : { backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)', borderColor: 'var(--border-subtle)' }
              }
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      <div className="mm-card overflow-hidden">
        <div className="grid grid-cols-7 border-b text-center text-[11px] font-semibold uppercase tracking-wider" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--text-muted)' }}>
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
            <div key={d} className="py-2">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {gridDays.map((iso) => {
            const inCurrentMonth = view === 'week' || iso.slice(0, 7) === cursorDate.slice(0, 7)
            const dayEvents = eventsByDate.get(iso) ?? []
            const isToday = iso === today
            return (
              <div
                key={iso}
                onClick={() => openCreate(iso)}
                className="min-h-[86px] sm:min-h-[104px] p-1.5 border-b border-r cursor-pointer transition-colors hover:bg-white/5"
                style={{
                  borderColor: 'var(--border-subtle)',
                  opacity: inCurrentMonth ? 1 : 0.4,
                  backgroundColor: isToday ? 'var(--accent-blue-soft)' : undefined,
                }}
              >
                <div
                  className="text-xs font-mono font-semibold mb-1"
                  style={{ color: isToday ? 'var(--accent-blue-text)' : 'var(--text-secondary)' }}
                >
                  {Number(iso.slice(8))}
                </div>
                <div className="space-y-1">
                  {dayEvents.slice(0, 3).map((ev) => {
                    const kc = kindColor(ev.kind)
                    return (
                      <div
                        key={ev.id}
                        onClick={(e) => {
                          e.stopPropagation()
                          if (ev.reminderRef) openEdit(ev.reminderRef)
                        }}
                        className="text-[10px] leading-tight px-1.5 py-0.5 rounded truncate font-medium"
                        style={{ backgroundColor: kc.bg, color: kc.fg, textDecoration: ev.completed ? 'line-through' : undefined }}
                        title={ev.title}
                      >
                        {ev.title}
                      </div>
                    )
                  })}
                  {dayEvents.length > 3 && (
                    <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      +{dayEvents.length - 3} more
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Upcoming events list */}
      <div className="mm-card p-5">
        <h2 className="text-base font-bold mb-3" style={{ color: 'var(--text-primary)' }}>
          Scheduled Events ({events.length})
        </h2>
        {events.length === 0 ? (
          <p className="text-xs py-6 text-center" style={{ color: 'var(--text-muted)' }}>No scheduled items in this {view}.</p>
        ) : (
          <div className="space-y-2">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl border"
                style={{ backgroundColor: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)', textDecoration: ev.completed ? 'line-through' : undefined }}>
                      {ev.title}
                    </span>
                    <Badge tone={ev.kind === 'expected_income' ? 'emerald' : ev.kind === 'subscription' ? 'coral' : ev.kind === 'goal' ? 'violet' : 'blue'}>
                      {ev.kind.replace('_', ' ')}
                    </Badge>
                  </div>
                  <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{formatShortDate(ev.date)}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {ev.amountMinor ? (
                    <span className="font-mono text-xs font-semibold tabular-nums" style={{ color: 'var(--text-primary)' }}>
                      {formatMoney(ev.amountMinor, ev.currency)}
                    </span>
                  ) : null}
                  {ev.reminderRef && (
                    <>
                      <button
                        type="button"
                        onClick={() => void upsertReminder({ ...ev.reminderRef!, completed: !ev.completed })}
                        aria-label={ev.completed ? 'Mark incomplete' : 'Mark complete'}
                        className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                        style={{ color: 'var(--accent-emerald-text)' }}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await removeReminder(ev.reminderRef!.id)
                          notify('Reminder deleted.')
                        }}
                        aria-label={`Delete ${ev.title}`}
                        className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                        style={{ color: 'var(--accent-coral-text)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit reminder' : 'Add financial reminder'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="rem-title" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Title *</label>
            <input id="rem-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Monthly Rent Due" className="mm-input" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="rem-type" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Category</label>
              <select id="rem-type" value={type} onChange={(e) => setType(e.target.value as ReminderType)} className="mm-input">
                <option value="expected_income">Expected income</option>
                <option value="bill">Recurring bill</option>
                <option value="subscription">Subscription renewal</option>
                <option value="budget_review">Budget review</option>
                <option value="savings_milestone">Savings milestone</option>
                <option value="custom">Custom reminder</option>
              </select>
            </div>
            <div>
              <label htmlFor="rem-date" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Date *</label>
              <input id="rem-date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="mm-input" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="rem-amt" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Amount (optional, {settings.baseCurrency})</label>
              <input id="rem-amt" inputMode="decimal" value={amountStr} onChange={(e) => setAmountStr(e.target.value)} className="mm-input font-mono" />
            </div>
            <div>
              <label htmlFor="rem-rec" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Repeat</label>
              <select id="rem-rec" value={recurring} onChange={(e) => setRecurring(e.target.value as Reminder['recurring'])} className="mm-input">
                <option value="none">One-time</option>
                <option value="monthly">Monthly</option>
                <option value="annual">Annual</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="rem-notes" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Notes</label>
            <textarea id="rem-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="mm-input resize-none" />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit">{editing ? 'Save changes' : 'Save reminder'}</Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
