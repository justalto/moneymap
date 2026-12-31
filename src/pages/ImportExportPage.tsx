import React, { useState } from 'react'
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, RotateCcw, Upload } from 'lucide-react'
import {
  downloadTextFile,
  exportFinancialReportPdf,
  exportTransactionsToCsv,
  mapAndValidateCsvRows,
  parseAndValidateBackupJson,
  parseCsvText,
  parseOfxTransactions,
  type CsvColumnMapping,
  type ParsedCsvRow,
} from '../core/importExport'
import { computePeriodSummary } from '../core/calculations'
import { getPresetDateRange } from '../core/dates'
import { formatMoney } from '../core/money'
import { useMoneyMap } from '../storage/store'
import { Button } from '../components/ui/Button'
import { Badge, PageHeader } from '../components/ui/Primitives'

export function ImportExportPage() {
  const {
    accounts,
    categories,
    transactions,
    budgets,
    savingsGoals,
    settings,
    importTransactions,
    exportSnapshot,
    restoreSnapshot,
    notify,
  } = useMoneyMap()

  const [csvHeaders, setCsvHeaders] = useState<string[]>([])
  const [csvRows, setCsvRows] = useState<Record<string, string>[]>([])
  const [mapping, setMapping] = useState<CsvColumnMapping>({ date: '', description: '', amount: '' })
  const [targetAccountId, setTargetAccountId] = useState(accounts[0]?.id ?? '')
  const [previewRows, setPreviewRows] = useState<ParsedCsvRow[] | null>(null)
  const [skipDuplicates, setSkipDuplicates] = useState(true)
  const [importKind, setImportKind] = useState<'csv' | 'ofx'>('csv')
  const [statusError, setStatusError] = useState<string | null>(null)

  const guessColumn = (headers: string[], candidates: string[]) =>
    headers.find((h) => candidates.some((c) => h.toLowerCase().includes(c))) ?? ''

  const handleCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setStatusError(null)
    setPreviewRows(null)
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : ''
      const parsed = parseCsvText(text)
      if (parsed.headers.length === 0 || parsed.rows.length === 0) {
        setStatusError('No readable CSV headers or rows found in that file.')
        return
      }
      setImportKind('csv')
      setCsvHeaders(parsed.headers)
      setCsvRows(parsed.rows)
      setMapping({
        date: guessColumn(parsed.headers, ['date', 'time', 'posted']),
        description: guessColumn(parsed.headers, ['desc', 'narration', 'memo', 'title', 'payee', 'name']),
        amount: guessColumn(parsed.headers, ['amount', 'value', 'total', 'debit']),
        type: guessColumn(parsed.headers, ['type', 'kind', 'cr/dr']),
        category: guessColumn(parsed.headers, ['category', 'group']),
        notes: guessColumn(parsed.headers, ['note', 'comment']),
        tags: guessColumn(parsed.headers, ['tag']),
        currency: guessColumn(parsed.headers, ['currency', 'ccy']),
      })
    }
    reader.readAsText(file)
  }

  const handleOfxFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setStatusError(null)
    const file = e.target.files?.[0]
    if (!file) return
    const accId = targetAccountId || accounts[0]?.id
    if (!accId) {
      setStatusError('Create at least one account before importing OFX/QFX files.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : ''
      const parsed = parseOfxTransactions(text, accId, settings.baseCurrency, categories, transactions)
      if (parsed.length === 0) {
        setStatusError('No <STMTTRN> transactions detected in that OFX/QFX file.')
        return
      }
      setImportKind('ofx')
      setCsvHeaders([])
      setPreviewRows(parsed)
    }
    reader.readAsText(file)
  }

  const handleRunPreview = () => {
    setStatusError(null)
    const accId = targetAccountId || accounts[0]?.id
    if (!accId) {
      setStatusError('Select a target account first.')
      return
    }
    if (!mapping.date || !mapping.description || !mapping.amount) {
      setStatusError('Map Date, Description, and Amount columns before previewing.')
      return
    }
    const validated = mapAndValidateCsvRows({
      rows: csvRows,
      mapping,
      accountId: accId,
      defaultCurrency: settings.baseCurrency,
      categories,
      existingTransactions: transactions,
    })
    setPreviewRows(validated)
  }

  const handleConfirmImport = async () => {
    if (!previewRows) return
    const toImport = previewRows
      .filter((r) => r.valid && r.transaction && (!skipDuplicates || !r.isDuplicate))
      .map((r) => r.transaction!)
    if (toImport.length === 0) {
      notify('No new valid rows left to import.', 'info')
      return
    }
    await importTransactions(toImport)
    notify(`Imported ${toImport.length} transaction(s) successfully.`)
    setPreviewRows(null)
    setCsvHeaders([])
    setCsvRows([])
  }

  const handleRestoreJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    setStatusError(null)
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = async () => {
      const text = typeof reader.result === 'string' ? reader.result : ''
      const { snapshot, error } = parseAndValidateBackupJson(text)
      if (error || !snapshot) {
        setStatusError(error ?? 'Invalid backup file.')
        return
      }
      if (!window.confirm(`Restore backup from ${snapshot.exportedAt.slice(0, 10)} (${snapshot.transactions.length} transactions)? This replaces current local data.`)) {
        return
      }
      await restoreSnapshot(snapshot)
      notify('Backup restored cleanly.')
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const handleExportCsv = () => {
    const csv = exportTransactionsToCsv(transactions, accounts, categories)
    downloadTextFile(csv, `moneymap-transactions-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8')
    notify('Transactions exported as CSV.')
  }

  const handleExportJson = () => {
    const snap = exportSnapshot()
    downloadTextFile(JSON.stringify(snap, null, 2), `moneymap-backup-${new Date().toISOString().slice(0, 10)}.json`, 'application/json')
    notify('Full MoneyMap JSON backup downloaded.')
  }

  const handleExportPdf = () => {
    const range = getPresetDateRange('last_6_months')
    const sum = computePeriodSummary(transactions, range, settings.baseCurrency)
    exportFinancialReportPdf({
      title: '6-Month Financial Summary',
      periodLabel: range.label,
      currency: settings.baseCurrency,
      incomeMinor: sum.totalIncomeMinor,
      expensesMinor: sum.totalExpensesMinor,
      netCashFlowMinor: sum.netCashFlowMinor,
      savingsRate: sum.savingsRate,
      transactions: transactions.filter((t) => t.date >= range.start && t.date <= range.end),
      categories,
      accounts,
      budgets,
      savingsGoals,
    })
    notify('PDF report downloaded.')
  }

  const validCount = previewRows?.filter((r) => r.valid).length ?? 0
  const dupCount = previewRows?.filter((r) => r.valid && r.isDuplicate).length ?? 0
  const invalidCount = previewRows?.filter((r) => !r.valid).length ?? 0

  return (
    <div className="space-y-6">
      <PageHeader
        title="Import & Export"
        subtitle="Bring bank statements in via CSV or OFX/QFX, and keep full portable backups in JSON, CSV, or PDF."
      />

      {statusError && (
        <div role="alert" className="px-4 py-3 rounded-xl text-xs font-medium flex items-center gap-2" style={{ backgroundColor: 'var(--accent-coral-soft)', color: 'var(--accent-coral-text)' }}>
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{statusError}</span>
        </div>
      )}

      {/* Export Section */}
      <section className="mm-card p-5 space-y-4">
        <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>Export &amp; Backups</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl border space-y-3" style={{ backgroundColor: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
            <div className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Transactions (CSV)</div>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Spreadsheet-safe export with formula-injection protection.</p>
            <Button size="sm" onClick={handleExportCsv}>
              <Download className="w-3.5 h-3.5" /> Download CSV
            </Button>
          </div>
          <div className="p-4 rounded-xl border space-y-3" style={{ backgroundColor: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
            <div className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Full Backup (JSON)</div>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Includes accounts, categories, transactions, budgets, goals, subscriptions, and reminders.</p>
            <Button size="sm" variant="primary" onClick={handleExportJson}>
              <Download className="w-3.5 h-3.5" /> Download backup
            </Button>
          </div>
          <div className="p-4 rounded-xl border space-y-3" style={{ backgroundColor: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
            <div className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Summary Report (PDF)</div>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>6-month printable summary generated completely client-side.</p>
            <Button size="sm" onClick={handleExportPdf}>
              <Download className="w-3.5 h-3.5" /> Export PDF
            </Button>
          </div>
        </div>
      </section>

      {/* Import Section */}
      <section className="mm-card p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>Import Statements or Restore Backup</h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>All parsing runs locally in your browser. Nothing is uploaded.</p>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="imp-acc" className="text-xs" style={{ color: 'var(--text-secondary)' }}>Target account:</label>
            <select id="imp-acc" value={targetAccountId} onChange={(e) => setTargetAccountId(e.target.value)} className="mm-input py-1.5 text-xs w-auto">
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="p-4 rounded-xl border border-dashed flex flex-col items-center justify-center text-center gap-2 cursor-pointer hover:bg-white/5" style={{ borderColor: 'var(--border-strong)' }}>
            <FileSpreadsheet className="w-6 h-6" style={{ color: 'var(--accent-emerald-text)' }} />
            <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>Import CSV file</span>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Map columns &amp; preview before saving</span>
            <input type="file" accept=".csv,text/csv" onChange={handleCsvFile} className="sr-only" />
          </label>
          <label className="p-4 rounded-xl border border-dashed flex flex-col items-center justify-center text-center gap-2 cursor-pointer hover:bg-white/5" style={{ borderColor: 'var(--border-strong)' }}>
            <Upload className="w-6 h-6" style={{ color: 'var(--accent-blue-text)' }} />
            <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>Import OFX / QFX</span>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Standard bank statement XML/SGML</span>
            <input type="file" accept=".ofx,.qfx" onChange={handleOfxFile} className="sr-only" />
          </label>
          <label className="p-4 rounded-xl border border-dashed flex flex-col items-center justify-center text-center gap-2 cursor-pointer hover:bg-white/5" style={{ borderColor: 'var(--border-strong)' }}>
            <RotateCcw className="w-6 h-6" style={{ color: 'var(--accent-violet-text)' }} />
            <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>Restore JSON Backup</span>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Schema-validated full restore</span>
            <input type="file" accept=".json,application/json" onChange={handleRestoreJson} className="sr-only" />
          </label>
        </div>

        {/* CSV Column Mapper */}
        {csvHeaders.length > 0 && importKind === 'csv' && (
          <div className="p-4 rounded-xl border space-y-4" style={{ backgroundColor: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
            <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
              Map CSV Columns ({csvRows.length} rows detected)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {(['date', 'description', 'amount', 'type', 'category', 'notes', 'tags', 'currency'] as const).map((field) => (
                <div key={field}>
                  <label htmlFor={`map-${field}`} className="block text-xs font-medium mb-1 capitalize" style={{ color: 'var(--text-secondary)' }}>
                    {field}{['date', 'description', 'amount'].includes(field) ? ' *' : ''}
                  </label>
                  <select
                    id={`map-${field}`}
                    value={mapping[field] ?? ''}
                    onChange={(e) => setMapping((prev) => ({ ...prev, [field]: e.target.value }))}
                    className="mm-input py-1.5 text-xs"
                  >
                    <option value="">— Skip —</option>
                    {csvHeaders.map((h) => <option key={h} value={h}>{h}</option>)}
                  </select>
                </div>
              ))}
            </div>
            <div className="flex justify-end">
              <Button variant="primary" size="sm" onClick={handleRunPreview}>Validate &amp; preview rows</Button>
            </div>
          </div>
        )}

        {/* Validation Preview */}
        {previewRows && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="emerald"><CheckCircle2 className="w-3 h-3" /> {validCount} valid</Badge>
                {dupCount > 0 && <Badge tone="amber">{dupCount} duplicate(s) detected</Badge>}
                {invalidCount > 0 && <Badge tone="coral">{invalidCount} invalid</Badge>}
              </div>
              <label className="inline-flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                <input type="checkbox" checked={skipDuplicates} onChange={(e) => setSkipDuplicates(e.target.checked)} className="accent-emerald-500 w-4 h-4" />
                Skip duplicates automatically
              </label>
            </div>

            <div className="mm-table-wrapper max-h-72 border rounded-xl" style={{ borderColor: 'var(--border-subtle)' }}>
              <table className="mm-table text-xs">
                <thead>
                  <tr>
                    <th>Row</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th>Description</th>
                    <th>Type</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {previewRows.slice(0, 40).map((r) => (
                    <tr key={r.rowIndex}>
                      <td className="font-mono">{r.rowIndex}</td>
                      <td>
                        {!r.valid ? (
                          <Badge tone="coral">{r.errors[0]}</Badge>
                        ) : r.isDuplicate ? (
                          <Badge tone="amber">Duplicate</Badge>
                        ) : (
                          <Badge tone="emerald">Ready</Badge>
                        )}
                      </td>
                      <td className="font-mono">{r.transaction?.date ?? '—'}</td>
                      <td>{r.transaction?.description ?? '—'}</td>
                      <td className="capitalize">{r.transaction?.type ?? '—'}</td>
                      <td className="font-mono" style={{ textAlign: 'right' }}>
                        {r.transaction ? formatMoney(r.transaction.amountMinor, r.transaction.currency) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setPreviewRows(null)}>Cancel</Button>
              <Button variant="primary" onClick={() => void handleConfirmImport()}>
                Confirm &amp; import {previewRows.filter((r) => r.valid && (!skipDuplicates || !r.isDuplicate)).length} row(s)
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
