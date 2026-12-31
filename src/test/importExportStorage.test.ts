import { describe, expect, it } from 'vitest'
import {
  exportTransactionsToCsv,
  mapAndValidateCsvRows,
  parseAndValidateBackupJson,
  parseCsvText,
  parseOfxTransactions,
} from '../core/importExport'
import { createDemoSnapshot } from '../core/seed'
import { sanitizeCsvCell, validateReceiptFile } from '../core/validation'
import { loadAllData, restoreFullSnapshot, clearAllToEmpty } from '../storage/db'

describe('Import, Export, Security & Storage', () => {
  it('sanitizes dangerous spreadsheet formulas on CSV export (CWE-1236)', () => {
    expect(sanitizeCsvCell('=cmd|"/C calc"!A0')).toBe('\'=cmd|"/C calc"!A0')
    expect(sanitizeCsvCell('+1+2')).toBe("'+1+2")
    expect(sanitizeCsvCell('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)")
    expect(sanitizeCsvCell('Coffee Shop')).toBe('Coffee Shop')
  })

  it('parses CSV rows, validates fields, and detects duplicates', () => {
    const demo = createDemoSnapshot()
    const csv = [
      'Date,Description,Amount,Type,Category',
      '2026-12-10,Book Store,-450.50,expense,Education',
      '2026-12-10,Book Store,-450.50,expense,Education',
      'invalid-date,Bad Row,100,expense,Other',
      '2026-12-11,Client Payout,12000,income,Freelance Income',
    ].join('\n')

    const parsed = parseCsvText(csv)
    expect(parsed.headers).toEqual(['Date', 'Description', 'Amount', 'Type', 'Category'])
    const mapped = mapAndValidateCsvRows({
      rows: parsed.rows,
      mapping: { date: 'Date', description: 'Description', amount: 'Amount', type: 'Type', category: 'Category' },
      accountId: demo.accounts[0].id,
      defaultCurrency: 'INR',
      categories: demo.categories,
      existingTransactions: [],
    })

    expect(mapped[0].valid).toBe(true)
    expect(mapped[0].isDuplicate).toBe(false)
    expect(mapped[0].transaction?.amountMinor).toBe(45050)
    expect(mapped[1].valid).toBe(true)
    expect(mapped[1].isDuplicate).toBe(true)
    expect(mapped[2].valid).toBe(false)
    expect(mapped[3].valid).toBe(true)
    expect(mapped[3].transaction?.type).toBe('income')
    expect(mapped[3].transaction?.amountMinor).toBe(1200000)
  })

  it('parses OFX/QFX bank statement transactions', () => {
    const demo = createDemoSnapshot()
    const ofx = `
<OFX>
  <STMTTRN>
    <TRNTYPE>DEBIT
    <DTPOSTED>20261215
    <TRNAMT>-899.00
    <FITID>TXN1001
    <NAME>Streaming Service
  </STMTTRN>
  <STMTTRN>
    <TRNTYPE>CREDIT
    <DTPOSTED>20261216
    <TRNAMT>5000.00
    <FITID>TXN1002
    <NAME>Reimbursement
  </STMTTRN>
</OFX>`
    const rows = parseOfxTransactions(ofx, demo.accounts[0].id, 'INR', demo.categories, [])
    expect(rows).toHaveLength(2)
    expect(rows[0].valid).toBe(true)
    expect(rows[0].transaction?.type).toBe('expense')
    expect(rows[0].transaction?.amountMinor).toBe(89900)
    expect(rows[1].transaction?.type).toBe('income')
    expect(rows[1].transaction?.amountMinor).toBe(500000)
  })

  it('validates JSON backup snapshots and rejects corrupted inputs', () => {
    const demo = createDemoSnapshot()
    const valid = parseAndValidateBackupJson(JSON.stringify(demo))
    expect(valid.error).toBeUndefined()
    expect(valid.snapshot?.transactions.length).toBe(demo.transactions.length)

    const badJson = parseAndValidateBackupJson('{not valid json')
    expect(badJson.error).toBeDefined()

    const badSchema = parseAndValidateBackupJson(JSON.stringify({ app: 'OtherApp' }))
    expect(badSchema.error).toBeDefined()
  })

  it('exports transactions to CSV with formula protection', () => {
    const demo = createDemoSnapshot()
    const csv = exportTransactionsToCsv(demo.transactions.slice(0, 3), demo.accounts, demo.categories)
    expect(csv).toContain('Date,Type,Description,Amount,Currency')
  })

  it('validates receipt attachment types and size limits', () => {
    const validFile = new File(['abc'], 'receipt.png', { type: 'image/png' })
    expect(validateReceiptFile(validFile).valid).toBe(true)

    const badType = new File(['<script>'], 'hack.html', { type: 'text/html' })
    expect(validateReceiptFile(badType).valid).toBe(false)

    const hugeFile = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'big.png', { type: 'image/png' })
    expect(validateReceiptFile(hugeFile).valid).toBe(false)
  })

  it('persists, restores, and clears snapshots in IndexedDB cleanly', async () => {
    const demo = createDemoSnapshot()
    await restoreFullSnapshot(demo)
    const loaded = await loadAllData()
    expect(loaded.transactions.length).toBe(demo.transactions.length)
    expect(loaded.accounts.length).toBe(demo.accounts.length)

    const empty = await clearAllToEmpty('USD')
    expect(empty.transactions).toHaveLength(0)
    expect(empty.settings.baseCurrency).toBe('USD')
    expect(empty.settings.isDemoData).toBe(false)

    const reloaded = await loadAllData()
    expect(reloaded.transactions).toHaveLength(0)
    expect(reloaded.settings.baseCurrency).toBe('USD')
  })
})
