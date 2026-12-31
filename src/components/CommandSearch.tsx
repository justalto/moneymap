import { useMemo, useState } from 'react'
import { ArrowRight, Receipt, Search, Target, Wallet, Repeat, PiggyBank } from 'lucide-react'
import { formatMoney } from '../core/money'
import type { NavPage } from '../core/types'
import { useMoneyMap } from '../storage/store'
import { Dialog } from './ui/Dialog'

interface NavItem {
  id: NavPage
  label: string
  keywords: string
}

const ALL_PAGES: NavItem[] = [
  { id: 'dashboard', label: 'Overview Dashboard', keywords: 'home summary charts kpi cashflow' },
  { id: 'transactions', label: 'Transactions', keywords: 'ledger history search filter' },
  { id: 'income', label: 'Income', keywords: 'salary freelance earnings revenue' },
  { id: 'expenses', label: 'Expenses', keywords: 'spending costs merchants receipts' },
  { id: 'budgets', label: 'Budgets', keywords: 'limits utilization overspending alerts' },
  { id: 'categories', label: 'Categories', keywords: 'subcategories tags custom groups' },
  { id: 'accounts', label: 'Accounts & Wallets', keywords: 'cash bank card wallet transfer' },
  { id: 'savings', label: 'Savings Goals', keywords: 'emergency fund targets contributions' },
  { id: 'subscriptions', label: 'Subscriptions', keywords: 'recurring bills netflix spotify' },
  { id: 'calendar', label: 'Financial Calendar', keywords: 'schedule reminders due dates' },
  { id: 'reports', label: 'Reports & Analytics', keywords: 'volatility trends comparison' },
  { id: 'forecast', label: 'Financial Forecast', keywords: 'projections estimates scenario' },
  { id: 'import-export', label: 'Import & Export', keywords: 'csv json ofx qfx pdf backup restore' },
  { id: 'settings', label: 'Settings', keywords: 'theme dark light currency privacy demo' },
]

export function CommandSearch({
  open,
  onClose,
  onNavigate,
}: {
  open: boolean
  onClose: () => void
  onNavigate: (page: NavPage) => void
}) {
  const { transactions, accounts, budgets, savingsGoals, subscriptions } = useMoneyMap()
  const [query, setQuery] = useState('')

  const handleClose = () => {
    setQuery('')
    onClose()
  }

  const q = query.trim().toLowerCase()

  const results = useMemo(() => {
    const pages = ALL_PAGES.filter(
      (p) => !q || p.label.toLowerCase().includes(q) || p.keywords.includes(q),
    ).slice(0, q ? 6 : 8)

    if (!q) {
      return { pages, txs: [], accs: [], bgts: [], goals: [], subs: [] }
    }

    const txs = transactions
      .filter(
        (t) =>
          t.description.toLowerCase().includes(q) ||
          (t.merchant ?? '').toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.toLowerCase().includes(q)),
      )
      .slice(0, 5)
    const accs = accounts.filter((a) => a.name.toLowerCase().includes(q)).slice(0, 3)
    const bgts = budgets.filter((b) => b.name.toLowerCase().includes(q)).slice(0, 3)
    const goals = savingsGoals.filter((g) => g.name.toLowerCase().includes(q)).slice(0, 3)
    const subs = subscriptions
      .filter((s) => s.name.toLowerCase().includes(q) || s.provider.toLowerCase().includes(q))
      .slice(0, 3)

    return { pages, txs, accs, bgts, goals, subs }
  }, [q, transactions, accounts, budgets, savingsGoals, subscriptions])

  const go = (page: NavPage) => {
    onNavigate(page)
    handleClose()
  }

  return (
    <Dialog open={open} onClose={handleClose} title="Global Search" description="Jump to any page or search your local financial records.">
      <div className="space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
          <input
            type="search"
            autoFocus
            placeholder="Search transactions, accounts, budgets, goals, pages..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="mm-input pl-9"
          />
        </div>

        <div className="space-y-4 max-h-[55dvh] overflow-y-auto pr-1">
          {results.pages.length > 0 && (
            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-muted)' }}>
                Navigation
              </h3>
              <div className="space-y-1">
                {results.pages.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => go(p.id)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm hover:bg-white/8 transition-colors cursor-pointer text-left"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    <span>{p.label}</span>
                    <ArrowRight className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
                  </button>
                ))}
              </div>
            </section>
          )}

          {results.txs.length > 0 && (
            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-muted)' }}>
                Transactions
              </h3>
              <div className="space-y-1">
                {results.txs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => go('transactions')}
                    className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-sm hover:bg-white/8 cursor-pointer text-left"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Receipt className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                      <span className="truncate" style={{ color: 'var(--text-primary)' }}>{t.description}</span>
                      <span className="text-xs shrink-0" style={{ color: 'var(--text-muted)' }}>{t.date}</span>
                    </span>
                    <span className="font-mono text-xs tabular-nums shrink-0" style={{ color: t.type === 'income' ? 'var(--accent-emerald-text)' : 'var(--text-secondary)' }}>
                      {formatMoney(t.amountMinor, t.currency)}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {results.accs.length > 0 && (
            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-muted)' }}>
                Accounts
              </h3>
              {results.accs.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => go('accounts')}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-white/8 cursor-pointer text-left"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <Wallet className="w-4 h-4" style={{ color: 'var(--accent-blue-text)' }} />
                  <span>{a.name}</span>
                </button>
              ))}
            </section>
          )}

          {results.bgts.length > 0 && (
            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-muted)' }}>
                Budgets
              </h3>
              {results.bgts.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => go('budgets')}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-white/8 cursor-pointer text-left"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <PiggyBank className="w-4 h-4" style={{ color: 'var(--accent-amber-text)' }} />
                  <span>{b.name}</span>
                </button>
              ))}
            </section>
          )}

          {results.goals.length > 0 && (
            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-muted)' }}>
                Savings Goals
              </h3>
              {results.goals.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => go('savings')}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-white/8 cursor-pointer text-left"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <Target className="w-4 h-4" style={{ color: 'var(--accent-emerald-text)' }} />
                  <span>{g.name}</span>
                </button>
              ))}
            </section>
          )}

          {results.subs.length > 0 && (
            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-muted)' }}>
                Subscriptions
              </h3>
              {results.subs.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => go('subscriptions')}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-white/8 cursor-pointer text-left"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <Repeat className="w-4 h-4" style={{ color: 'var(--accent-violet-text)' }} />
                  <span>{s.name}</span>
                </button>
              ))}
            </section>
          )}

          {q &&
            results.pages.length === 0 &&
            results.txs.length === 0 &&
            results.accs.length === 0 &&
            results.bgts.length === 0 &&
            results.goals.length === 0 &&
            results.subs.length === 0 && (
              <p className="text-sm text-center py-6" style={{ color: 'var(--text-muted)' }}>
                No matching pages or local records for “{query}”.
              </p>
            )}
        </div>
      </div>
    </Dialog>
  )
}
