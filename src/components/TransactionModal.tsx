import React, { useState } from 'react'
import { AlertCircle, Paperclip, Trash2 } from 'lucide-react'
import { todayISO } from '../core/dates'
import {
  CURRENCY_LIST,
  minorToDecimalString,
  parseMoneyToMinor,
  type CurrencyCode,
} from '../core/money'
import type {
  Attachment,
  IncomeStatus,
  Transaction,
  TransactionType,
} from '../core/types'
import { createId, validateReceiptFile } from '../core/validation'
import { useMoneyMap } from '../storage/store'
import { Button } from './ui/Button'
import { Dialog } from './ui/Dialog'

interface TransactionModalProps {
  open: boolean
  onClose: () => void
  initialTransaction?: Transaction | null
  mode?: 'create' | 'edit' | 'duplicate'
  defaultType?: TransactionType
}

export function TransactionModal(props: TransactionModalProps) {
  const { open, onClose, initialTransaction, mode = 'create', defaultType = 'expense' } = props
  const formKey = `${mode}_${initialTransaction?.id ?? 'new'}_${defaultType}`

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={
        mode === 'edit'
          ? 'Edit transaction'
          : mode === 'duplicate'
            ? 'Duplicate transaction'
            : 'Add transaction'
      }
      description="Stored locally in your browser using exact minor-unit integer arithmetic."
    >
      {open && (
        <TransactionForm
          key={formKey}
          onClose={onClose}
          initialTransaction={initialTransaction}
          mode={mode}
          defaultType={defaultType}
        />
      )}
    </Dialog>
  )
}

function TransactionForm({
  onClose,
  initialTransaction,
  mode,
  defaultType,
}: Omit<TransactionModalProps, 'open'> & { mode: 'create' | 'edit' | 'duplicate'; defaultType: TransactionType }) {
  const { accounts, categories, settings, getAttachment, upsertTransaction, notify } = useMoneyMap()

  const firstAcc = accounts.find((a) => !a.archived) ?? accounts[0]
  const fallbackCat =
    categories.find((c) =>
      defaultType === 'income' ? c.kind === 'income' : c.kind === 'expense',
    ) ?? categories[0]

  const [type, setType] = useState<TransactionType>(initialTransaction?.type ?? defaultType)
  const [currency, setCurrency] = useState<CurrencyCode>(
    initialTransaction?.currency ?? firstAcc?.currency ?? settings.baseCurrency,
  )
  const [amountStr, setAmountStr] = useState(
    initialTransaction
      ? minorToDecimalString(initialTransaction.amountMinor, initialTransaction.currency)
      : '',
  )
  const [date, setDate] = useState(
    initialTransaction && mode !== 'duplicate' ? initialTransaction.date : todayISO(),
  )
  const [description, setDescription] = useState(
    initialTransaction
      ? mode === 'duplicate'
        ? `${initialTransaction.description} (Copy)`
        : initialTransaction.description
      : '',
  )
  const [categoryId, setCategoryId] = useState(
    initialTransaction?.categoryId ??
      (defaultType === 'transfer'
        ? (categories.find((c) => c.id === 'cat_transfer')?.id ?? fallbackCat?.id ?? '')
        : (fallbackCat?.id ?? '')),
  )
  const [accountId, setAccountId] = useState(initialTransaction?.accountId ?? firstAcc?.id ?? '')
  const [toAccountId, setToAccountId] = useState(
    initialTransaction?.toAccountId ?? accounts.find((a) => a.id !== firstAcc?.id)?.id ?? '',
  )
  const [merchant, setMerchant] = useState(initialTransaction?.merchant ?? '')
  const [notes, setNotes] = useState(initialTransaction?.notes ?? '')
  const [tagsStr, setTagsStr] = useState(initialTransaction?.tags.join(', ') ?? '')
  const [status, setStatus] = useState<IncomeStatus>(initialTransaction?.status ?? 'received')
  const [isRecurring, setIsRecurring] = useState(Boolean(initialTransaction?.isRecurring))
  const [isFixed, setIsFixed] = useState(Boolean(initialTransaction?.isFixed))
  const [pendingAttachment, setPendingAttachment] = useState<Attachment | null>(null)
  const [existingAttachmentId, setExistingAttachmentId] = useState<string | null>(
    mode === 'edit' ? (initialTransaction?.attachmentId ?? null) : null,
  )
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const filteredCategories = categories.filter((c) => {
    if (type === 'income') return c.kind === 'income' || c.kind === 'both'
    if (type === 'expense' || type === 'refund') return c.kind === 'expense' || c.kind === 'both'
    return true
  })

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const check = validateReceiptFile(file)
    if (!check.valid) {
      setError(check.error ?? 'Invalid file.')
      e.target.value = ''
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result !== 'string') return
      setPendingAttachment({
        id: createId('att'),
        name: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        dataUrl: reader.result,
        createdAt: new Date().toISOString(),
      })
      setError(null)
    }
    reader.readAsDataURL(file)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!accountId) {
      setError('Create an account first before adding a transaction.')
      return
    }

    const minor = parseMoneyToMinor(amountStr, currency, {
      allowNegative: type === 'adjustment',
      allowZero: false,
    })
    if (minor === null) {
      setError(
        type === 'adjustment'
          ? 'Enter a valid non-zero adjustment amount.'
          : 'Enter a valid amount greater than zero.',
      )
      return
    }

    if (!description.trim()) {
      setError('Enter a description for this transaction.')
      return
    }

    if (!date) {
      setError('Select a valid transaction date.')
      return
    }

    if (type === 'transfer') {
      if (!toAccountId) {
        setError('Select a destination account for the transfer.')
        return
      }
      if (toAccountId === accountId) {
        setError('Destination account must differ from the source account.')
        return
      }
    }

    const tags = tagsStr
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 12)

    const now = new Date().toISOString()
    const isEditing = mode === 'edit' && initialTransaction

    const tx: Transaction = {
      id: isEditing ? initialTransaction.id : createId('tx'),
      type,
      amountMinor: minor,
      currency,
      date,
      description: description.trim(),
      categoryId: type === 'transfer' ? 'cat_transfer' : categoryId || 'cat_other',
      accountId,
      toAccountId: type === 'transfer' ? toAccountId : null,
      merchant: merchant.trim() || undefined,
      notes: notes.trim(),
      tags,
      status: type === 'income' ? status : undefined,
      isRecurring,
      isFixed: type === 'expense' ? isFixed : undefined,
      attachmentId: pendingAttachment?.id ?? existingAttachmentId ?? null,
      createdAt: isEditing ? initialTransaction.createdAt : now,
      updatedAt: now,
    }

    setSaving(true)
    try {
      await upsertTransaction(tx, pendingAttachment)
      notify(isEditing ? 'Transaction updated.' : mode === 'duplicate' ? 'Transaction duplicated.' : 'Transaction added.')
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save transaction.')
    } finally {
      setSaving(false)
    }
  }

  const currentAttachment = pendingAttachment ?? getAttachment(existingAttachmentId)

  const txTypes: { value: TransactionType; label: string }[] = [
    { value: 'expense', label: 'Expense' },
    { value: 'income', label: 'Income' },
    { value: 'transfer', label: 'Transfer' },
    { value: 'refund', label: 'Refund' },
    { value: 'adjustment', label: 'Adjustment' },
  ]

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <span className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
          Transaction type
        </span>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
          {txTypes.map((opt) => {
            const active = type === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setType(opt.value)
                  if (opt.value === 'transfer') {
                    setCategoryId('cat_transfer')
                  } else if (categoryId === 'cat_transfer') {
                    const next = categories.find((c) =>
                      opt.value === 'income' ? c.kind === 'income' : c.kind === 'expense',
                    )
                    if (next) setCategoryId(next.id)
                  }
                }}
                className="px-2.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer"
                style={
                  active
                    ? {
                        backgroundColor:
                          opt.value === 'income' || opt.value === 'refund'
                            ? 'var(--accent-emerald-soft)'
                            : opt.value === 'expense'
                              ? 'var(--accent-coral-soft)'
                              : 'var(--accent-blue-soft)',
                        color:
                          opt.value === 'income' || opt.value === 'refund'
                            ? 'var(--accent-emerald-text)'
                            : opt.value === 'expense'
                              ? 'var(--accent-coral-text)'
                              : 'var(--accent-blue-text)',
                        borderColor: 'currentColor',
                      }
                    : {
                        backgroundColor: 'var(--bg-surface-elevated)',
                        color: 'var(--text-secondary)',
                        borderColor: 'var(--border-subtle)',
                      }
                }
              >
                {opt.label}
              </button>
            )
          })}
        </div>
        {type === 'transfer' && (
          <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>
            Internal transfers move money between your own accounts and are excluded from income and expense totals.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label htmlFor="tx-amount" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
            Amount *
          </label>
          <input
            id="tx-amount"
            type="text"
            inputMode="decimal"
            required
            placeholder={type === 'adjustment' ? 'e.g. -250.00' : 'e.g. 1250.00'}
            value={amountStr}
            onChange={(e) => setAmountStr(e.target.value)}
            className="mm-input font-mono tabular-nums"
          />
        </div>

        <div>
          <label htmlFor="tx-currency" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
            Currency *
          </label>
          <select
            id="tx-currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            className="mm-input"
          >
            {CURRENCY_LIST.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="tx-date" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
            Date *
          </label>
          <input
            id="tx-date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mm-input"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="tx-desc" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
            Description *
          </label>
          <input
            id="tx-desc"
            type="text"
            required
            maxLength={140}
            placeholder="e.g. Grocery run, Monthly salary"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mm-input"
          />
        </div>
        <div>
          <label htmlFor="tx-merchant" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
            Merchant / Source
          </label>
          <input
            id="tx-merchant"
            type="text"
            maxLength={80}
            placeholder="e.g. FreshMart, Employer"
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
            className="mm-input"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="tx-account" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
            {type === 'transfer' ? 'From Account *' : 'Account *'}
          </label>
          <select
            id="tx-account"
            required
            value={accountId}
            onChange={(e) => {
              setAccountId(e.target.value)
              const acc = accounts.find((a) => a.id === e.target.value)
              if (acc) setCurrency(acc.currency)
            }}
            className="mm-input"
          >
            {accounts.length === 0 && <option value="">No accounts yet</option>}
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.currency})
              </option>
            ))}
          </select>
        </div>

        {type === 'transfer' ? (
          <div>
            <label htmlFor="tx-to-account" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              To Account *
            </label>
            <select
              id="tx-to-account"
              required
              value={toAccountId}
              onChange={(e) => setToAccountId(e.target.value)}
              className="mm-input"
            >
              <option value="">Select destination account</option>
              {accounts
                .filter((a) => a.id !== accountId)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.currency})
                  </option>
                ))}
            </select>
          </div>
        ) : (
          <div>
            <label htmlFor="tx-category" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Category *
            </label>
            <select
              id="tx-category"
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="mm-input"
            >
              {filteredCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
        {type === 'income' && (
          <div className="flex items-center gap-2">
            <span>Status:</span>
            <select
              aria-label="Income status"
              value={status}
              onChange={(e) => setStatus(e.target.value as IncomeStatus)}
              className="mm-input py-1 px-2 w-auto text-xs"
            >
              <option value="received">Received (counts in balance)</option>
              <option value="expected">Expected future income</option>
            </select>
          </div>
        )}
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={isRecurring}
            onChange={(e) => setIsRecurring(e.target.checked)}
            className="accent-emerald-500 w-4 h-4"
          />
          Recurring entry
        </label>
        {type === 'expense' && (
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isFixed}
              onChange={(e) => setIsFixed(e.target.checked)}
              className="accent-emerald-500 w-4 h-4"
            />
            Fixed expense (rent, bill, premium)
          </label>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="tx-tags" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
            Tags (comma-separated)
          </label>
          <input
            id="tx-tags"
            type="text"
            placeholder="e.g. work, tax-deductible, trip"
            value={tagsStr}
            onChange={(e) => setTagsStr(e.target.value)}
            className="mm-input"
          />
        </div>
        <div>
          <label htmlFor="tx-receipt" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
            Receipt attachment (local, max 2 MB)
          </label>
          <div className="flex items-center gap-2">
            <label
              htmlFor="tx-receipt"
              className="mm-input flex items-center gap-2 cursor-pointer text-xs truncate"
              style={{ color: currentAttachment ? 'var(--accent-emerald-text)' : 'var(--text-muted)' }}
            >
              <Paperclip className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {currentAttachment ? currentAttachment.name : 'Attach PNG, JPEG, WebP, or PDF'}
              </span>
            </label>
            <input
              id="tx-receipt"
              type="file"
              accept="image/png,image/jpeg,image/webp,application/pdf"
              onChange={handleFileChange}
              className="sr-only"
            />
            {currentAttachment && (
              <button
                type="button"
                onClick={() => {
                  setPendingAttachment(null)
                  setExistingAttachmentId(null)
                }}
                aria-label="Remove attachment"
                className="p-2 rounded-lg hover:bg-white/10"
                style={{ color: 'var(--accent-coral-text)' }}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div>
        <label htmlFor="tx-notes" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
          Notes
        </label>
        <textarea
          id="tx-notes"
          rows={2}
          maxLength={1000}
          placeholder="Optional details for future reference"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="mm-input resize-none"
        />
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 p-3 rounded-lg text-xs font-medium"
          style={{ backgroundColor: 'var(--accent-coral-soft)', color: 'var(--accent-coral-text)' }}
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div
        className="sticky bottom-0 -mx-5 -mb-4 px-5 py-3 flex items-center justify-end gap-2 border-t"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" type="submit" disabled={saving}>
          {saving ? 'Saving…' : mode === 'edit' ? 'Save changes' : 'Save transaction'}
        </Button>
      </div>
    </form>
  )
}
