import React, { useEffect, useState } from 'react'
import {
  ArrowLeftRight,
  BarChart3,
  CalendarDays,
  ChevronRight,
  FolderKanban,
  Info,
  LayoutDashboard,
  Menu,
  Moon,
  PieChart,
  PiggyBank,
  Plus,
  Receipt,
  Repeat,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Target,
  TrendingDown,
  TrendingUp,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react'
import type { NavPage } from '../core/types'
import { useMoneyMap } from '../storage/store'
import { BrandLogo } from './BrandLogo'
import { Button } from './ui/Button'

interface NavGroup {
  label: string
  items: { id: NavPage; label: string; icon: typeof LayoutDashboard }[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
      { id: 'transactions', label: 'Transactions', icon: Receipt },
      { id: 'income', label: 'Income', icon: TrendingUp },
      { id: 'expenses', label: 'Expenses', icon: TrendingDown },
    ],
  },
  {
    label: 'Planning',
    items: [
      { id: 'budgets', label: 'Budgets', icon: PieChart },
      { id: 'categories', label: 'Categories', icon: FolderKanban },
      { id: 'accounts', label: 'Accounts & Wallets', icon: Wallet },
      { id: 'savings', label: 'Savings Goals', icon: Target },
      { id: 'subscriptions', label: 'Subscriptions', icon: Repeat },
      { id: 'calendar', label: 'Financial Calendar', icon: CalendarDays },
    ],
  },
  {
    label: 'Insights & Tools',
    items: [
      { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
      { id: 'forecast', label: 'Financial Forecast', icon: Sparkles },
      { id: 'import-export', label: 'Import & Export', icon: ArrowLeftRight },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
]

const MOBILE_TABS: { id: NavPage; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'transactions', label: 'Ledger', icon: Receipt },
  { id: 'budgets', label: 'Budgets', icon: PiggyBank },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
]

export function Layout({
  activePage,
  onNavigate,
  onOpenSearch,
  onOpenAddTransaction,
  children,
}: {
  activePage: NavPage
  onNavigate: (page: NavPage) => void
  onOpenSearch: () => void
  onOpenAddTransaction: () => void
  children: React.ReactNode
}) {
  const { settings, updateSettings, clearAllData, toasts, dismissToast } = useMoneyMap()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        onOpenSearch()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onOpenSearch])

  const isDarkRendered =
    settings.theme === 'dark' ||
    (settings.theme === 'system' &&
      typeof window !== 'undefined' &&
      !window.matchMedia('(prefers-color-scheme: light)').matches)

  const toggleTheme = () => {
    const next = isDarkRendered ? 'light' : 'dark'
    void updateSettings({ theme: next })
  }

  const handleNav = (page: NavPage) => {
    onNavigate(page)
    setMobileMenuOpen(false)
  }

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="flex items-center gap-2.5 cursor-pointer text-left"
        >
          <BrandLogo size={32} />
          <div>
            <div className="font-bold text-base leading-none tracking-tight" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>
              MoneyMap
            </div>
            <div className="text-[11px] mt-1 leading-none" style={{ color: 'var(--text-muted)' }}>
              Privacy-first finance
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg hover:bg-white/10"
          style={{ color: 'var(--text-secondary)' }}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div
              className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon
                const active = activePage === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer text-left"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--accent-emerald-soft)',
                            color: 'var(--accent-emerald-text)',
                          }
                        : { color: 'var(--text-secondary)' }
                    }
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {active && <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        <div
          className="rounded-xl p-3 flex items-start gap-2.5 text-xs"
          style={{ backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--text-muted)' }}
        >
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-emerald-text)' }} />
          <div>
            <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>
              100% Local Storage
            </div>
            <div className="mt-0.5 leading-snug">
              Your data stays in IndexedDB on this device. No account or uploads.
            </div>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-dvh flex" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:font-semibold"
        style={{ backgroundColor: 'var(--accent-emerald)', color: '#04120c' }}
      >
        Skip to main content
      </a>

      {/* Desktop persistent sidebar */}
      <aside
        className="hidden lg:block w-64 shrink-0 sticky top-0 h-dvh border-r no-print"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        {sidebarContent}
      </aside>

      {/* Mobile slide-out drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside
            className="relative w-72 max-w-[85vw] h-full border-r shadow-2xl"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header
          className="sticky top-0 z-30 h-16 px-4 sm:px-6 flex items-center justify-between gap-3 border-b backdrop-blur-md no-print"
          style={{
            backgroundColor: 'color-mix(in oklab, var(--bg-surface) 88%, transparent)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg hover:bg-white/10"
              style={{ color: 'var(--text-primary)' }}
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={onOpenSearch}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm transition-colors cursor-pointer w-44 sm:w-72"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-muted)',
              }}
            >
              <Search className="w-4 h-4 shrink-0" />
              <span className="truncate flex-1 text-left">Search MoneyMap…</span>
              <kbd className="hidden sm:inline text-[10px] px-1.5 py-0.5 rounded border" style={{ borderColor: 'var(--border-strong)' }}>
                ⌘K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold font-mono"
              style={{ backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--text-secondary)', border: '1px solid var(--border-subtle)' }}
            >
              {settings.baseCurrency}
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDarkRendered ? 'Switch to light theme' : 'Switch to dark theme'}
              title={isDarkRendered ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg border transition-colors cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {isDarkRendered ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Button variant="primary" size="sm" onClick={onOpenAddTransaction}>
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Add transaction</span>
            </Button>
          </div>
        </header>

        {/* Demo data transparency banner */}
        {settings.isDemoData && (
          <div
            className="px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs border-b no-print"
            style={{
              backgroundColor: 'var(--accent-blue-soft)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--accent-blue-text)',
            }}
          >
            <span className="flex items-center gap-2">
              <Info className="w-3.5 h-3.5 shrink-0" />
              <span>
                <strong>Demo data active:</strong> Showing sample records stored locally so you can explore real calculations.
              </span>
            </span>
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Clear sample demo data and start with a blank workspace?')) {
                  void clearAllData()
                }
              }}
              className="font-semibold underline cursor-pointer hover:opacity-80"
            >
              Clear &amp; start fresh
            </button>
          </div>
        )}

        {/* Main view content */}
        <main id="main-content" className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile bottom tab navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed bottom-0 inset-x-0 z-30 lg:hidden border-t grid grid-cols-5 h-16 no-print"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {MOBILE_TABS.slice(0, 2).map((tab) => {
          const Icon = tab.icon
          const active = activePage === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleNav(tab.id)}
              className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer"
              style={{ color: active ? 'var(--accent-emerald-text)' : 'var(--text-muted)' }}
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
            </button>
          )
        })}

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={onOpenAddTransaction}
            aria-label="Add transaction"
            className="w-11 h-11 rounded-2xl flex items-center justify-center shadow-lg cursor-pointer"
            style={{ backgroundColor: 'var(--accent-emerald)', color: '#04120c' }}
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>

        {MOBILE_TABS.slice(2, 4).map((tab) => {
          const Icon = tab.icon
          const active = activePage === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleNav(tab.id)}
              className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer"
              style={{ color: active ? 'var(--accent-emerald-text)' : 'var(--text-muted)' }}
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </nav>

      {/* Polite toast live region */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-20 lg:bottom-5 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none no-print"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm font-medium shadow-xl"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor:
                t.tone === 'error'
                  ? 'var(--accent-coral)'
                  : t.tone === 'info'
                    ? 'var(--accent-blue)'
                    : 'var(--accent-emerald)',
              color: 'var(--text-primary)',
            }}
          >
            <span>{t.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
