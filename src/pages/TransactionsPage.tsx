import { useMemo, useState } from 'react'
import {
  ArrowUpDown,
  Copy,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { formatShortDate } from '../core/dates'
import { formatMoney } from '../core/money'
import type { Transaction, TransactionType } from '../core/types'
import { useMoneyMap } from '../storage/store'
import { Button } from '../components/ui/Button'
import { Dialog } from '../components/ui/Dialog'
import { Badge, EmptyState, PageHeader } from '../components/ui/Primitives'

type SortField = 'date' | 'amount' | 'description'

export function TransactionsPage({
  onAdd,
  onEdit,
  onDuplicate,
}: {
  onAdd: () => void
  onEdit: (tx: Transaction) => void
  onDuplicate: (tx: Transaction) => void
}) {
  const { transactions, accounts, categories, removeTransaction, getAttachment, notify } = useMoneyMap()
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<TransactionType | 'all'>('all')
  const [accountFilter, setAccountFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [sortField, setSortField] = useState<SortField>('date')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [previewAttachmentId, setPreviewAttachmentId] = useState<string | null>(null)

  const accMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts])
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return transactions
      .filter((tx) => {
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false
        if (accountFilter !== 'all' && tx.accountId !== accountFilter && tx.toAccountId !== accountFilter) return false
        if (categoryFilter !== 'all' && tx.categoryId !== categoryFilter) return false
        if (q) {
          const hay = [
            tx.description,
            tx.merchant ?? '',
            tx.notes,
            tx.tags.join(' '),
            catMap.get(tx.categoryId)?.name ?? '',
            accMap.get(tx.accountId)?.name ?? '',
          ]
            .join(' ')
            .toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
      .sort((a, b) => {
        const cmp =
          sortField === 'date'
            ? a.date.localeCompare(b.date)
            : sortField === 'amount'
              ? a.amountMinor - b.amountMinor
              : a.description.localeCompare(b.description)
        return sortDir === 'asc' ? cmp : -cmp
      })
  }, [transactions, search, typeFilter, accountFilter, categoryFilter, sortField, sortDir, catMap, accMap])

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortField(field)
      setSortDir(field === 'description' ? 'asc' : 'desc')
    }
  }

  const handleDelete = async (tx: Transaction) => {
    if (!window.confirm(`Delete "${tx.description}" (${formatMoney(tx.amountMinor, tx.currency)})? Balances and reports will recalculate immediately.`)) {
      return
    }
    await removeTransaction(tx.id)
    notify('Transaction deleted. Balances updated.')
  }

  const previewAtt = getAttachment(previewAttachmentId)

  const typeTone = (type: TransactionType) => {
    switch (type) {
      case 'income':
      case 'refund':
        return 'emerald'
      case 'expense':
        return 'coral'
      case 'transfer':
        return 'blue'
      default:
        return 'violet'
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Transactions"
        subtitle={`${filtered.length} matching of ${transactions.length} total local entries.`}
        actions={
          <Button variant="primary" onClick={onAdd}>
            <Plus className="w-4 h-4" />
            Add transaction
          </Button>
        }
      />

      {/* Filter toolbar */}
      <div className="mm-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
          <input
            type="search"
            aria-label="Search transactions"
            placeholder="Search description, merchant, tag, note…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="mm-input pl-9"
          />
        </div>
        <select aria-label="Filter by type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as TransactionType | 'all')} className="mm-input">
          <option value="all">All types</option>
          <option value="income">Income</option>
          <option value="expense">Expense</option>
          <option value="transfer">Transfer</option>
          <option value="refund">Refund</option>
          <option value="adjustment">Adjustment</option>
        </select>
        <select aria-label="Filter by account" value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)} className="mm-input">
          <option value="all">All accounts</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </select>
        <select aria-label="Filter by category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="mm-input">
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="w-5 h-5" />}
          title="No transactions match your filters"
          description="Try broadening your search or add a new transaction to your ledger."
          action={<Button variant="primary" onClick={onAdd}>Add transaction</Button>}
        />
      ) : (
        <div className="mm-card p-1">
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="transactions-table-caption"
            className="mm-table-wrapper max-h-[65vh]"
          >
            <table className="mm-table mm-table-stack">
              <caption id="transactions-table-caption" className="visually-hidden">
                Transaction ledger
              </caption>
              <thead>
                <tr>
                  <th>
                    <button type="button" onClick={() => toggleSort('date')} className="inline-flex items-center gap-1 cursor-pointer">
                      Date <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th>
                    <button type="button" onClick={() => toggleSort('description')} className="inline-flex items-center gap-1 cursor-pointer">
                      Description <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th>Category</th>
                  <th>Account</th>
                  <th>Type</th>
                  <th style={{ textAlign: 'right' }}>
                    <button type="button" onClick={() => toggleSort('amount')} className="inline-flex items-center gap-1 cursor-pointer ml-auto">
                      Amount <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((tx) => {
                  const cat = catMap.get(tx.categoryId)
                  const acc = accMap.get(tx.accountId)
                  const toAcc = tx.toAccountId ? accMap.get(tx.toAccountId) : undefined
                  const isInflow = tx.type === 'income' || tx.type === 'refund'
                  const isOutflow = tx.type === 'expense'
                  return (
                    <tr key={tx.id}>
                      <th scope="row" className="font-mono text-xs whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                        {formatShortDate(tx.date)}
                      </th>
                      <td data-label="Description">
                        <div className="min-w-0">
                          <div className="font-medium flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                            <span className="truncate max-w-[240px]">{tx.description}</span>
                            {tx.attachmentId && (
                              <button
                                type="button"
                                onClick={() => setPreviewAttachmentId(tx.attachmentId!)}
                                aria-label="View receipt attachment"
                                className="p-0.5 rounded hover:bg-white/10 cursor-pointer"
                                style={{ color: 'var(--accent-blue-text)' }}
                              >
                                <Paperclip className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                            {tx.merchant && <span>{tx.merchant}</span>}
                            {tx.status === 'expected' && <Badge tone="amber">Expected</Badge>}
                            {tx.tags.slice(0, 3).map((tag) => (
                              <span key={tag} className="px-1.5 py-0 rounded text-[10px]" style={{ backgroundColor: 'var(--bg-surface-elevated)' }}>
                                #{tag}
                              </span>
                            ))}
                          </div>
                        </div>
                      </td>
                      <td data-label="Category">
                        <span className="inline-flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: cat?.color ?? '#64748b' }} />
                          {cat?.name ?? 'Other'}
                        </span>
                      </td>
                      <td data-label="Account" className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {tx.type === 'transfer' && toAcc
                          ? `${acc?.name ?? '?'} → ${toAcc.name}`
                          : (acc?.name ?? 'Unknown')}
                      </td>
                      <td data-label="Type">
                        <Badge tone={typeTone(tx.type)}>
                          {tx.type.charAt(0).toUpperCase() + tx.type.slice(1)}
                        </Badge>
                      </td>
                      <td
                        data-label="Amount"
                        className="font-mono font-semibold tabular-nums whitespace-nowrap"
                        style={{
                          textAlign: 'right',
                          color: isInflow
                            ? 'var(--accent-emerald-text)'
                            : isOutflow
                              ? 'var(--accent-coral-text)'
                              : 'var(--text-primary)',
                        }}
                      >
                        {isInflow ? '+' : isOutflow ? '−' : ''}
                        {formatMoney(tx.amountMinor, tx.currency)}
                      </td>
                      <td data-label="Actions">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onEdit(tx)}
                            aria-label={`Edit ${tx.description}`}
                            className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDuplicate(tx)}
                            aria-label={`Duplicate ${tx.description}`}
                            className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(tx)}
                            aria-label={`Delete ${tx.description}`}
                            className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                            style={{ color: 'var(--accent-coral-text)' }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Dialog
        open={Boolean(previewAtt)}
        onClose={() => setPreviewAttachmentId(null)}
        title={previewAtt?.name ?? 'Receipt'}
        description="Stored locally inside your browser IndexedDB."
      >
        {previewAtt && (
          previewAtt.mimeType === 'application/pdf' ? (
            <iframe src={previewAtt.dataUrl} title={previewAtt.name} className="w-full h-[60vh] rounded-lg" />
          ) : (
            <img src={previewAtt.dataUrl} alt={previewAtt.name} className="max-w-full rounded-lg mx-auto" />
          )
        )}
      </Dialog>
    </div>
  )
}
