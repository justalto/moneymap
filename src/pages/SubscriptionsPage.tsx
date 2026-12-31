import React, { useMemo, useState } from 'react'
import { Bell, Info, Pencil, Plus, Repeat, Trash2 } from 'lucide-react'
import {
  computeSubscriptionTotals,
  subscriptionAnnualEquivalentMinor,
  subscriptionMonthlyEquivalentMinor,
} from '../core/calculations'
import { formatShortDate, todayISO } from '../core/dates'
import {
  CURRENCY_LIST,
  formatMoney,
  minorToDecimalString,
  parseMoneyToMinor,
  type CurrencyCode,
} from '../core/money'
import type { BillingFrequency, Subscription, SubscriptionStatus } from '../core/types'
import { createId } from '../core/validation'
import { useMoneyMap } from '../storage/store'
import { Button } from '../components/ui/Button'
import { Dialog } from '../components/ui/Dialog'
import { Badge, EmptyState, PageHeader } from '../components/ui/Primitives'

export function SubscriptionsPage() {
  const { subscriptions, accounts, categories, settings, upsertSubscription, removeSubscription, notify } = useMoneyMap()
  const currency = settings.baseCurrency
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Subscription | null>(null)
  const [filter, setFilter] = useState<'all' | SubscriptionStatus>('all')

  const [name, setName] = useState('')
  const [provider, setProvider] = useState('')
  const [costStr, setCostStr] = useState('')
  const [frequency, setFrequency] = useState<BillingFrequency>('monthly')
  const [nextPaymentDate, setNextPaymentDate] = useState(todayISO())
  const [subCurrency, setSubCurrency] = useState<CurrencyCode>(currency)
  const [accountId, setAccountId] = useState('')
  const [categoryId, setCategoryId] = useState('cat_subscriptions')
  const [status, setStatus] = useState<SubscriptionStatus>('active')
  const [reminderEnabled, setReminderEnabled] = useState(true)
  const [notes, setNotes] = useState('')

  const totals = useMemo(() => computeSubscriptionTotals(subscriptions, currency), [subscriptions, currency])
  const visible = useMemo(
    () =>
      subscriptions
        .filter((s) => filter === 'all' || s.status === filter)
        .sort((a, b) => a.nextPaymentDate.localeCompare(b.nextPaymentDate)),
    [subscriptions, filter],
  )
  const accMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts])

  const openCreate = () => {
    setEditing(null)
    setName('')
    setProvider('')
    setCostStr('')
    setFrequency('monthly')
    setNextPaymentDate(todayISO())
    setSubCurrency(currency)
    setAccountId(accounts[0]?.id ?? '')
    setCategoryId('cat_subscriptions')
    setStatus('active')
    setReminderEnabled(true)
    setNotes('')
    setModalOpen(true)
  }

  const openEdit = (s: Subscription) => {
    setEditing(s)
    setName(s.name)
    setProvider(s.provider)
    setCostStr(minorToDecimalString(s.costMinor, s.currency))
    setFrequency(s.frequency)
    setNextPaymentDate(s.nextPaymentDate)
    setSubCurrency(s.currency)
    setAccountId(s.accountId)
    setCategoryId(s.categoryId)
    setStatus(s.status)
    setReminderEnabled(s.reminderEnabled)
    setNotes(s.notes)
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const costMinor = parseMoneyToMinor(costStr, subCurrency, { allowZero: false })
    if (costMinor === null || !name.trim() || !provider.trim()) {
      notify('Enter valid subscription name, provider, and cost.', 'error')
      return
    }
    const now = new Date().toISOString()
    await upsertSubscription({
      id: editing?.id ?? createId('sub'),
      name: name.trim(),
      provider: provider.trim(),
      costMinor,
      frequency,
      nextPaymentDate,
      currency: subCurrency,
      accountId: accountId || accounts[0]?.id || '',
      categoryId,
      status,
      reminderEnabled,
      notes: notes.trim(),
      history: editing?.history ?? [],
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    })
    notify(editing ? 'Subscription updated.' : 'Subscription added.')
    setModalOpen(false)
  }

  const toggleStatus = async (s: Subscription) => {
    const next: SubscriptionStatus = s.status === 'active' ? 'cancelled' : 'active'
    await upsertSubscription({ ...s, status: next, updatedAt: new Date().toISOString() })
    notify(`Marked "${s.name}" as ${next} (manual tracking only).`)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscriptions"
        subtitle="Track recurring memberships, monthly/annual equivalent cost, and renewal dates."
        actions={
          <Button variant="primary" onClick={openCreate}>
            <Plus className="w-4 h-4" />
            Add subscription
          </Button>
        }
      />

      <div
        className="px-4 py-2.5 rounded-xl border text-xs flex items-center gap-2"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
      >
        <Info className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-blue-text)' }} />
        <span>MoneyMap tracks subscription status locally. Marking a subscription “Cancelled” does not cancel billing with the provider.</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="mm-card p-5">
          <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>Monthly equivalent</div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2" style={{ color: 'var(--text-primary)' }}>
            {formatMoney(totals.monthlyMinor, currency)}
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>{totals.activeCount} active {currency} plan(s)</div>
        </div>
        <div className="mm-card p-5">
          <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>Annual equivalent</div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2" style={{ color: 'var(--accent-coral-text)' }}>
            {formatMoney(totals.annualMinor, currency)}
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>Projected 12-month recurring spend</div>
        </div>
        <div className="mm-card p-5">
          <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>Due in next 30 days</div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2" style={{ color: 'var(--accent-amber-text)' }}>
            {totals.upcoming30Days.length}
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            {totals.upcoming30Days[0] ? `Next: ${totals.upcoming30Days[0].name}` : 'No renewals imminent'}
          </div>
        </div>
      </div>

      <div className="flex gap-2">
        {(['all', 'active', 'cancelled'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className="px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer capitalize"
            style={
              filter === f
                ? { backgroundColor: 'var(--accent-emerald)', color: '#04120c', borderColor: 'var(--accent-emerald)', fontWeight: 600 }
                : { backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)', borderColor: 'var(--border-subtle)' }
            }
          >
            {f}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<Repeat className="w-6 h-6" />}
          title="No subscriptions found"
          description="Add streaming plans, software tools, hosting, or gym memberships to track their true annual cost."
          action={<Button variant="primary" onClick={openCreate}>Add subscription</Button>}
        />
      ) : (
        <div className="mm-card p-1">
          <div tabIndex={0} role="region" aria-label="Subscriptions list" className="mm-table-wrapper">
            <table className="mm-table mm-table-stack">
              <thead>
                <tr>
                  <th>Subscription</th>
                  <th>Status</th>
                  <th>Next Payment</th>
                  <th>Account</th>
                  <th style={{ textAlign: 'right' }}>Billed</th>
                  <th style={{ textAlign: 'right' }}>Monthly Eq.</th>
                  <th style={{ textAlign: 'right' }}>Annual Eq.</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((s) => (
                  <tr key={s.id} style={{ opacity: s.status === 'cancelled' ? 0.65 : 1 }}>
                    <th scope="row">
                      <div className="font-semibold flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                        {s.name}
                        {s.reminderEnabled && s.status === 'active' && (
                          <Bell className="w-3 h-3" style={{ color: 'var(--accent-amber-text)' }} aria-label="Reminder enabled" />
                        )}
                      </div>
                      <div className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}>{s.provider} · {s.frequency}</div>
                    </th>
                    <td data-label="Status">
                      <button type="button" onClick={() => void toggleStatus(s)} className="cursor-pointer">
                        <Badge tone={s.status === 'active' ? 'emerald' : 'neutral'}>{s.status}</Badge>
                      </button>
                    </td>
                    <td data-label="Next Payment" className="text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
                      {s.status === 'active' ? formatShortDate(s.nextPaymentDate) : '—'}
                    </td>
                    <td data-label="Account" className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {accMap.get(s.accountId)?.name ?? '—'}
                    </td>
                    <td data-label="Billed" className="font-mono tabular-nums" style={{ textAlign: 'right' }}>
                      {formatMoney(s.costMinor, s.currency)}
                    </td>
                    <td data-label="Monthly Eq." className="font-mono tabular-nums" style={{ textAlign: 'right', color: 'var(--text-secondary)' }}>
                      {formatMoney(subscriptionMonthlyEquivalentMinor(s.costMinor, s.frequency), s.currency)}
                    </td>
                    <td data-label="Annual Eq." className="font-mono tabular-nums" style={{ textAlign: 'right', color: 'var(--accent-coral-text)' }}>
                      {formatMoney(subscriptionAnnualEquivalentMinor(s.costMinor, s.frequency), s.currency)}
                    </td>
                    <td data-label="Actions">
                      <div className="flex justify-end gap-1">
                        <button type="button" onClick={() => openEdit(s)} aria-label={`Edit ${s.name}`} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (window.confirm(`Delete "${s.name}"?`)) {
                              await removeSubscription(s.id)
                              notify('Subscription deleted.')
                            }
                          }}
                          aria-label={`Delete ${s.name}`}
                          className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                          style={{ color: 'var(--accent-coral-text)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Dialog open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit subscription' : 'Add subscription'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="sub-name" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Name *</label>
              <input id="sub-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Spotify Premium" className="mm-input" />
            </div>
            <div>
              <label htmlFor="sub-prov" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Provider *</label>
              <input id="sub-prov" required value={provider} onChange={(e) => setProvider(e.target.value)} placeholder="e.g. Spotify" className="mm-input" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="sub-cost" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Cost *</label>
              <input id="sub-cost" required inputMode="decimal" value={costStr} onChange={(e) => setCostStr(e.target.value)} className="mm-input font-mono" />
            </div>
            <div>
              <label htmlFor="sub-curr" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Currency</label>
              <select id="sub-curr" value={subCurrency} onChange={(e) => setSubCurrency(e.target.value as CurrencyCode)} className="mm-input">
                {CURRENCY_LIST.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="sub-freq" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Frequency</label>
              <select id="sub-freq" value={frequency} onChange={(e) => setFrequency(e.target.value as BillingFrequency)} className="mm-input">
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="annual">Annual</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="sub-date" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Next payment date</label>
              <input id="sub-date" type="date" required value={nextPaymentDate} onChange={(e) => setNextPaymentDate(e.target.value)} className="mm-input" />
            </div>
            <div>
              <label htmlFor="sub-acc" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Payment account</label>
              <select id="sub-acc" value={accountId} onChange={(e) => setAccountId(e.target.value)} className="mm-input">
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="sub-cat" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Category</label>
              <select id="sub-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="mm-input">
                {categories.filter((c) => c.kind !== 'income').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
            <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as SubscriptionStatus)} className="mm-input w-auto py-1 text-xs">
              <option value="active">Active</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={reminderEnabled} onChange={(e) => setReminderEnabled(e.target.checked)} className="accent-emerald-500 w-4 h-4" />
              Enable renewal reminder
            </label>
          </div>
          <div>
            <label htmlFor="sub-notes" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Notes</label>
            <textarea id="sub-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="mm-input resize-none" />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit">{editing ? 'Save changes' : 'Add subscription'}</Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
