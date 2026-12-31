import { Database, Monitor, Moon, ShieldCheck, Sun, Trash2 } from 'lucide-react'
import { CURRENCY_LIST, type CurrencyCode } from '../core/money'
import type { ThemePreference } from '../core/types'
import { useMoneyMap } from '../storage/store'
import { Button } from '../components/ui/Button'
import { Badge, PageHeader } from '../components/ui/Primitives'

export function SettingsPage() {
  const {
    settings,
    accounts,
    transactions,
    budgets,
    savingsGoals,
    subscriptions,
    reminders,
    attachments,
    updateSettings,
    loadDemoData,
    clearAllData,
    notify,
  } = useMoneyMap()

  const themeOptions: { value: ThemePreference; label: string; icon: typeof Moon }[] = [
    { value: 'dark', label: 'Dark (default)', icon: Moon },
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'system', label: 'System', icon: Monitor },
  ]

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Settings & Privacy"
        subtitle="Preferences are saved locally in your browser IndexedDB."
      />

      {/* Appearance */}
      <section className="mm-card p-5 space-y-4">
        <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>Appearance</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {themeOptions.map((opt) => {
            const Icon = opt.icon
            const active = settings.theme === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => void updateSettings({ theme: opt.value })}
                className="flex items-center gap-3 p-3.5 rounded-xl border text-sm font-medium cursor-pointer transition-colors"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--accent-emerald-soft)',
                        borderColor: 'var(--accent-emerald)',
                        color: 'var(--accent-emerald-text)',
                      }
                    : {
                        backgroundColor: 'var(--bg-surface-elevated)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{opt.label}</span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Regional & Financial Preferences */}
      <section className="mm-card p-5 space-y-4">
        <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>Currency &amp; Targets</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-curr" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Primary display currency
            </label>
            <select
              id="set-curr"
              value={settings.baseCurrency}
              onChange={(e) => {
                void updateSettings({ baseCurrency: e.target.value as CurrencyCode })
                notify(`Base currency switched to ${e.target.value}.`)
              }}
              className="mm-input"
            >
              {CURRENCY_LIST.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.name} ({c.symbol})
                </option>
              ))}
            </select>
            <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
              Transactions in other currencies are never silently converted or summed into {settings.baseCurrency}.
            </p>
          </div>
          <div>
            <label htmlFor="set-target" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Savings rate target ({settings.savingsRateTarget}%)
            </label>
            <input
              id="set-target"
              type="range"
              min={0}
              max={80}
              value={settings.savingsRateTarget}
              onChange={(e) => void updateSettings({ savingsRateTarget: Number(e.target.value) })}
              className="w-full accent-emerald-500 mt-3"
            />
          </div>
        </div>
      </section>

      {/* Consent & Notifications */}
      <section className="mm-card p-5 space-y-3">
        <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>Notifications &amp; Consent</h2>
        <label className="flex items-start gap-3 cursor-pointer p-3 rounded-xl" style={{ backgroundColor: 'var(--bg-surface-elevated)' }}>
          <input
            type="checkbox"
            checked={settings.budgetAlertsEnabled}
            onChange={(e) => void updateSettings({ budgetAlertsEnabled: e.target.checked })}
            className="accent-emerald-500 w-4 h-4 mt-0.5"
          />
          <div>
            <div className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>In-app budget threshold alerts</div>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Show alerts when spending reaches your configured thresholds (e.g. 50%, 75%, 90%, 100%).</div>
          </div>
        </label>
        <label className="flex items-start gap-3 cursor-pointer p-3 rounded-xl" style={{ backgroundColor: 'var(--bg-surface-elevated)' }}>
          <input
            type="checkbox"
            checked={settings.subscriptionRemindersEnabled}
            onChange={(e) => void updateSettings({ subscriptionRemindersEnabled: e.target.checked })}
            className="accent-emerald-500 w-4 h-4 mt-0.5"
          />
          <div>
            <div className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>Subscription renewal reminders</div>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Highlight upcoming recurring charges in your dashboard insights and calendar.</div>
          </div>
        </label>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            void updateSettings({ dismissedInsightIds: [] })
            notify('Dismissed insights restored.')
          }}
        >
          Restore dismissed insights
        </Button>
      </section>

      {/* Local Data & Privacy */}
      <section className="mm-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <ShieldCheck className="w-4 h-4" style={{ color: 'var(--accent-emerald-text)' }} />
            Privacy &amp; Local Storage
          </h2>
          <Badge tone={settings.isDemoData ? 'blue' : 'emerald'}>
            {settings.isDemoData ? 'Demo Data' : 'Personal Data'}
          </Badge>
        </div>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          MoneyMap runs entirely in your browser using IndexedDB. There is no required account registration, no bank login scraping, no ad trackers, and no silent network uploads. Note that browser storage is tied to this device and browser profile — export JSON backups regularly from Import &amp; Export.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs">
          {[
            ['Accounts', accounts.length],
            ['Transactions', transactions.length],
            ['Budgets', budgets.length],
            ['Goals', savingsGoals.length],
            ['Subscriptions', subscriptions.length],
            ['Reminders', reminders.length],
            ['Receipts', attachments.length],
            ['Telemetry', 0],
          ].map(([label, count]) => (
            <div key={String(label)} className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--bg-surface-elevated)' }}>
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{label}</div>
              <div className="font-mono font-bold text-sm mt-0.5" style={{ color: 'var(--text-primary)' }}>{count}</div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <Button variant="secondary" size="sm" onClick={() => void loadDemoData()}>
            <Database className="w-3.5 h-3.5" />
            Load demo dataset
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              if (window.confirm('Permanently delete ALL local MoneyMap data from this browser? Consider downloading a JSON backup first.')) {
                void clearAllData()
              }
            }}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear all local data
          </Button>
        </div>
      </section>
    </div>
  )
}
