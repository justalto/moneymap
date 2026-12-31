import React, { useMemo, useState } from 'react'
import { ArrowLeftRight, Info, Pencil, Plus, Trash2, Wallet } from 'lucide-react'
import { computeAllAccountBalances } from '../core/calculations'
import {
  CURRENCY_LIST,
  formatMoney,
  minorToDecimalString,
  parseMoneyToMinor,
  sumMinor,
  type CurrencyCode,
} from '../core/money'
import type { Account, AccountType } from '../core/types'
import { createId } from '../core/validation'
import { useMoneyMap } from '../storage/store'
import { Button } from '../components/ui/Button'
import { Dialog } from '../components/ui/Dialog'
import { Badge, EmptyState, PageHeader } from '../components/ui/Primitives'

const TYPE_LABELS: Record<AccountType, string> = {
  cash: 'Cash',
  savings: 'Savings Account',
  current: 'Current Account',
  credit_card: 'Credit Card',
  digital_wallet: 'Digital Wallet',
  other: 'Other',
}

export function AccountsPage({ onAddTransfer }: { onAddTransfer: () => void }) {
  const { accounts, transactions, settings, upsertAccount, removeAccount, notify } = useMoneyMap()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Account | null>(null)
  const [name, setName] = useState('')
  const [type, setType] = useState<AccountType>('savings')
  const [currency, setCurrency] = useState<CurrencyCode>(settings.baseCurrency)
  const [openingStr, setOpeningStr] = useState('0')
  const [color, setColor] = useState('#10b981')
  const [notes, setNotes] = useState('')

  const balances = useMemo(
    () => computeAllAccountBalances(accounts, transactions),
    [accounts, transactions],
  )

  const totalsByCurrency = useMemo(() => {
    const grouped = new Map<CurrencyCode, number[]>()
    for (const acc of accounts) {
      const list = grouped.get(acc.currency) ?? []
      list.push(balances.get(acc.id) ?? 0)
      grouped.set(acc.currency, list)
    }
    return Array.from(grouped.entries()).map(([curr, vals]) => ({
      currency: curr,
      totalMinor: sumMinor(vals),
    }))
  }, [accounts, balances])

  const openCreate = () => {
    setEditing(null)
    setName('')
    setType('savings')
    setCurrency(settings.baseCurrency)
    setOpeningStr('0')
    setColor('#10b981')
    setNotes('')
    setModalOpen(true)
  }

  const openEdit = (acc: Account) => {
    setEditing(acc)
    setName(acc.name)
    setType(acc.type)
    setCurrency(acc.currency)
    setOpeningStr(minorToDecimalString(acc.openingBalanceMinor, acc.currency))
    setColor(acc.color)
    setNotes(acc.notes)
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const openingMinor = parseMoneyToMinor(openingStr, currency, {
      allowNegative: true,
      allowZero: true,
    })
    if (openingMinor === null || !name.trim()) {
      notify('Enter a valid account name and opening balance.', 'error')
      return
    }
    const now = new Date().toISOString()
    await upsertAccount({
      id: editing?.id ?? createId('acc'),
      name: name.trim(),
      type,
      currency,
      openingBalanceMinor: openingMinor,
      color,
      notes: notes.trim(),
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    })
    notify(editing ? 'Account updated.' : 'Account added.')
    setModalOpen(false)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Accounts & Wallets"
        subtitle="Manage cash, bank accounts, credit cards, and wallets. Balances reconcile directly from ledger entries."
        actions={
          <>
            <Button onClick={onAddTransfer} disabled={accounts.length < 2}>
              <ArrowLeftRight className="w-4 h-4" />
              Transfer funds
            </Button>
            <Button variant="primary" onClick={openCreate}>
              <Plus className="w-4 h-4" />
              Add account
            </Button>
          </>
        }
      />

      <div
        className="px-4 py-3 rounded-xl border text-xs flex items-start gap-2.5"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
      >
        <Info className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-blue-text)' }} />
        <span>
          <strong>Manual &amp; privacy-first:</strong> MoneyMap is not connected to any bank and never asks for internet banking passwords. Internal transfers between your accounts are excluded from income and expense totals.
        </span>
      </div>

      {totalsByCurrency.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {totalsByCurrency.map((t) => (
            <div key={t.currency} className="mm-card px-5 py-3">
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Combined {t.currency} balance</div>
              <div className="text-xl font-bold font-mono tabular-nums mt-0.5" style={{ color: t.totalMinor >= 0 ? 'var(--accent-emerald-text)' : 'var(--accent-coral-text)' }}>
                {formatMoney(t.totalMinor, t.currency)}
              </div>
            </div>
          ))}
        </div>
      )}

      {accounts.length === 0 ? (
        <EmptyState
          icon={<Wallet className="w-6 h-6" />}
          title="No accounts yet"
          description="Create your first cash, bank, credit card, or digital wallet account to begin tracking balances accurately."
          action={<Button variant="primary" onClick={openCreate}>Add first account</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {accounts.map((acc) => {
            const currentMinor = balances.get(acc.id) ?? acc.openingBalanceMinor
            const txCount = transactions.filter((t) => t.accountId === acc.id || t.toAccountId === acc.id).length
            return (
              <div key={acc.id} className="mm-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${acc.color}22`, color: acc.color }}
                    >
                      <Wallet className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-bold text-sm truncate" style={{ color: 'var(--text-primary)' }}>{acc.name}</h2>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <Badge tone="neutral">{TYPE_LABELS[acc.type]}</Badge>
                        <Badge tone="blue">{acc.currency}</Badge>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => openEdit(acc)} aria-label={`Edit ${acc.name}`} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (window.confirm(`Delete account "${acc.name}"? Linked transactions will remain in the ledger.`)) {
                          await removeAccount(acc.id)
                          notify('Account removed.')
                        }
                      }}
                      aria-label={`Delete ${acc.name}`}
                      className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                      style={{ color: 'var(--accent-coral-text)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Calculated current balance</div>
                  <div
                    className="text-2xl font-bold font-mono tabular-nums mt-1"
                    style={{ color: currentMinor < 0 ? 'var(--accent-coral-text)' : 'var(--text-primary)' }}
                  >
                    {formatMoney(currentMinor, acc.currency)}
                  </div>
                </div>

                <div className="pt-3 border-t flex items-center justify-between text-xs" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                  <span>Opening: {formatMoney(acc.openingBalanceMinor, acc.currency)}</span>
                  <span>{txCount} entry(s)</span>
                </div>
                {acc.notes && <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{acc.notes}</p>}
              </div>
            )
          })}
        </div>
      )}

      <Dialog open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit account' : 'Add account'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="acc-name" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Account name *</label>
            <input id="acc-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Primary Savings" className="mm-input" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="acc-type" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Type</label>
              <select id="acc-type" value={type} onChange={(e) => setType(e.target.value as AccountType)} className="mm-input">
                {Object.entries(TYPE_LABELS).map(([val, label]) => <option key={val} value={val}>{label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="acc-curr" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Currency</label>
              <select id="acc-curr" value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)} className="mm-input">
                {CURRENCY_LIST.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="acc-opening" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Opening balance (negative allowed for cards)</label>
              <input id="acc-opening" required inputMode="decimal" value={openingStr} onChange={(e) => setOpeningStr(e.target.value)} className="mm-input font-mono" />
            </div>
            <div>
              <label htmlFor="acc-color" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Accent color</label>
              <input id="acc-color" type="color" value={color} onChange={(e) => setColor(e.target.value)} className="mm-input h-10 p-1 cursor-pointer" />
            </div>
          </div>
          <div>
            <label htmlFor="acc-notes" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Notes</label>
            <textarea id="acc-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="mm-input resize-none" />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit">{editing ? 'Save changes' : 'Create account'}</Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
