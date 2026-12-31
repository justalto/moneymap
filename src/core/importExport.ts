import Papa from 'papaparse'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { parseFlexibleDate } from './dates'
import {
  formatMoney,
  isSupportedCurrency,
  minorToDecimalString,
  parseMoneyToMinor,
  type CurrencyCode,
} from './money'
import type {
  Account,
  Budget,
  Category,
  MoneyMapDatabaseSnapshot,
  SavingsGoal,
  Transaction,
  TransactionType,
} from './types'
import { backupSnapshotSchema, createId, sanitizeCsvCell } from './validation'

export interface CsvColumnMapping {
  date: string
  description: string
  amount: string
  type?: string
  category?: string
  notes?: string
  tags?: string
  currency?: string
}

export interface ParsedCsvRow {
  rowIndex: number
  raw: Record<string, string>
  valid: boolean
  isDuplicate: boolean
  errors: string[]
  transaction?: Transaction
}

export function parseCsvText(csvText: string): { headers: string[]; rows: Record<string, string>[] } {
  const result = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  })
  const headers = result.meta.fields ?? []
  return { headers, rows: result.data }
}

/**
 * Generates a deterministic fingerprint for duplicate transaction detection.
 */
export function transactionFingerprint(
  date: string,
  amountMinor: number,
  description: string,
  type: string,
): string {
  return `${date}|${amountMinor}|${type}|${description.trim().toLowerCase().replace(/\s+/g, ' ')}`
}

export function mapAndValidateCsvRows(params: {
  rows: Record<string, string>[]
  mapping: CsvColumnMapping
  accountId: string
  defaultCurrency: CurrencyCode
  categories: readonly Category[]
  existingTransactions: readonly Transaction[]
}): ParsedCsvRow[] {
  const { rows, mapping, accountId, defaultCurrency, categories, existingTransactions } = params
  const existingFingerprints = new Set(
    existingTransactions.map((t) =>
      transactionFingerprint(t.date, t.amountMinor, t.description, t.type),
    ),
  )
  const seenInBatch = new Set<string>()
  const catByName = new Map(categories.map((c) => [c.name.toLowerCase(), c.id]))
  const defaultExpenseCat = categories.find((c) => c.kind === 'expense')?.id ?? categories[0]?.id ?? 'cat_other'
  const defaultIncomeCat = categories.find((c) => c.kind === 'income')?.id ?? defaultExpenseCat
  const now = new Date().toISOString()

  return rows.map((raw, idx) => {
    const errors: string[] = []

    const rawDate = raw[mapping.date] ?? ''
    const isoDate = parseFlexibleDate(rawDate)
    if (!isoDate) errors.push(`Invalid date "${rawDate}"`)

    const description = (raw[mapping.description] ?? '').trim()
    if (!description) errors.push('Missing description')

    const rawCurrency = mapping.currency ? (raw[mapping.currency] ?? '').trim().toUpperCase() : ''
    const currency: CurrencyCode = isSupportedCurrency(rawCurrency) ? rawCurrency : defaultCurrency

    const rawAmount = raw[mapping.amount] ?? ''
    const signedMinor = parseMoneyToMinor(rawAmount, currency, {
      allowNegative: true,
      allowZero: false,
    })
    if (signedMinor === null) errors.push(`Invalid amount "${rawAmount}"`)

    let txType: TransactionType = 'expense'
    const rawType = mapping.type ? (raw[mapping.type] ?? '').trim().toLowerCase() : ''
    if (rawType.includes('income') || rawType.includes('credit') || rawType.includes('salary')) {
      txType = 'income'
    } else if (rawType.includes('refund')) {
      txType = 'refund'
    } else if (rawType.includes('transfer')) {
      txType = 'transfer'
    } else if (rawType.includes('adjust')) {
      txType = 'adjustment'
    } else if (rawType.includes('expense') || rawType.includes('debit')) {
      txType = 'expense'
    } else if (signedMinor !== null) {
      txType = signedMinor >= 0 ? 'income' : 'expense'
    }

    const amountMinor =
      signedMinor === null
        ? 0
        : txType === 'adjustment'
          ? signedMinor
          : Math.abs(signedMinor)

    const rawCat = mapping.category ? (raw[mapping.category] ?? '').trim().toLowerCase() : ''
    const categoryId =
      catByName.get(rawCat) ?? (txType === 'income' ? defaultIncomeCat : defaultExpenseCat)

    const notes = mapping.notes ? (raw[mapping.notes] ?? '').trim() : ''
    const rawTags = mapping.tags ? (raw[mapping.tags] ?? '').trim() : ''
    const tags = rawTags
      ? rawTags
          .split(/[;|,]/)
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 8)
      : []

    if (errors.length > 0 || !isoDate) {
      return { rowIndex: idx + 1, raw, valid: false, isDuplicate: false, errors }
    }

    const fp = transactionFingerprint(isoDate, amountMinor, description, txType)
    const isDuplicate = existingFingerprints.has(fp) || seenInBatch.has(fp)
    seenInBatch.add(fp)

    const transaction: Transaction = {
      id: createId('tx'),
      type: txType,
      amountMinor,
      currency,
      date: isoDate,
      description,
      categoryId,
      accountId,
      notes,
      tags,
      status: txType === 'income' ? 'received' : undefined,
      externalRef: fp,
      createdAt: now,
      updatedAt: now,
    }

    return { rowIndex: idx + 1, raw, valid: true, isDuplicate, errors: [], transaction }
  })
}

/**
 * Lightweight, reliable OFX / QFX SGML & XML parser for bank statement imports.
 */
export function parseOfxTransactions(
  ofxContent: string,
  accountId: string,
  defaultCurrency: CurrencyCode,
  categories: readonly Category[],
  existingTransactions: readonly Transaction[],
): ParsedCsvRow[] {
  const blocks = ofxContent.split(/<STMTTRN>/i).slice(1)
  const existingFingerprints = new Set(
    existingTransactions.map((t) =>
      transactionFingerprint(t.date, t.amountMinor, t.description, t.type),
    ),
  )
  const existingRefs = new Set(existingTransactions.map((t) => t.externalRef).filter(Boolean))
  const defaultExpenseCat = categories.find((c) => c.kind === 'expense')?.id ?? categories[0]?.id ?? 'cat_other'
  const defaultIncomeCat = categories.find((c) => c.kind === 'income')?.id ?? defaultExpenseCat
  const now = new Date().toISOString()

  const extractTag = (block: string, tag: string): string => {
    const match = new RegExp(`<${tag}>([^<\\r\\n]+)`, 'i').exec(block)
    return match ? match[1].trim() : ''
  }

  return blocks.map((block, idx) => {
    const cleanBlock = block.split(/<\/STMTTRN>/i)[0] ?? block
    const dtRaw = extractTag(cleanBlock, 'DTPOSTED')
    const amtRaw = extractTag(cleanBlock, 'TRNAMT')
    const name = extractTag(cleanBlock, 'NAME') || extractTag(cleanBlock, 'MEMO') || 'OFX Transaction'
    const memo = extractTag(cleanBlock, 'MEMO')
    const fitid = extractTag(cleanBlock, 'FITID')

    const errors: string[] = []
    let isoDate: string | null = null
    if (/^\d{8}/.test(dtRaw)) {
      isoDate = `${dtRaw.slice(0, 4)}-${dtRaw.slice(4, 6)}-${dtRaw.slice(6, 8)}`
    }
    if (!isoDate) errors.push(`Invalid OFX date "${dtRaw}"`)

    const signedMinor = parseMoneyToMinor(amtRaw, defaultCurrency, {
      allowNegative: true,
      allowZero: false,
    })
    if (signedMinor === null) errors.push(`Invalid OFX amount "${amtRaw}"`)

    if (errors.length > 0 || !isoDate || signedMinor === null) {
      return {
        rowIndex: idx + 1,
        raw: { date: dtRaw, amount: amtRaw, name, fitid },
        valid: false,
        isDuplicate: false,
        errors,
      }
    }

    const type: TransactionType = signedMinor >= 0 ? 'income' : 'expense'
    const amountMinor = Math.abs(signedMinor)
    const fp = transactionFingerprint(isoDate, amountMinor, name, type)
    const isDuplicate =
      (fitid ? existingRefs.has(`ofx:${fitid}`) : false) || existingFingerprints.has(fp)

    return {
      rowIndex: idx + 1,
      raw: { date: isoDate, amount: amtRaw, name, fitid },
      valid: true,
      isDuplicate,
      errors: [],
      transaction: {
        id: createId('tx'),
        type,
        amountMinor,
        currency: defaultCurrency,
        date: isoDate,
        description: name,
        categoryId: type === 'income' ? defaultIncomeCat : defaultExpenseCat,
        accountId,
        notes: memo && memo !== name ? memo : '',
        tags: ['ofx-import'],
        status: type === 'income' ? 'received' : undefined,
        externalRef: fitid ? `ofx:${fitid}` : fp,
        createdAt: now,
        updatedAt: now,
      },
    }
  })
}

export function exportTransactionsToCsv(
  transactions: readonly Transaction[],
  accounts: readonly Account[],
  categories: readonly Category[],
): string {
  const accMap = new Map(accounts.map((a) => [a.id, a.name]))
  const catMap = new Map(categories.map((c) => [c.id, c.name]))

  const data = transactions.map((tx) => ({
    Date: tx.date,
    Type: tx.type,
    Description: sanitizeCsvCell(tx.description),
    Amount: minorToDecimalString(tx.amountMinor, tx.currency),
    Currency: tx.currency,
    Category: sanitizeCsvCell(catMap.get(tx.categoryId) ?? ''),
    Account: sanitizeCsvCell(accMap.get(tx.accountId) ?? ''),
    ToAccount: tx.toAccountId ? sanitizeCsvCell(accMap.get(tx.toAccountId) ?? '') : '',
    Merchant: sanitizeCsvCell(tx.merchant ?? ''),
    Tags: sanitizeCsvCell(tx.tags.join('; ')),
    Notes: sanitizeCsvCell(tx.notes),
  }))

  return Papa.unparse(data)
}

export function parseAndValidateBackupJson(jsonText: string): {
  snapshot?: MoneyMapDatabaseSnapshot
  error?: string
} {
  let raw: unknown
  try {
    raw = JSON.parse(jsonText)
  } catch {
    return { error: 'The selected file is not valid JSON.' }
  }
  const parsed = backupSnapshotSchema.safeParse(raw)
  if (!parsed.success) {
    const first = parsed.error.issues[0]
    return {
      error: `Invalid MoneyMap backup structure: ${first?.path.join('.') || 'root'} — ${first?.message}`,
    }
  }
  return { snapshot: parsed.data }
}

export function downloadTextFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function exportFinancialReportPdf(params: {
  title: string
  periodLabel: string
  currency: CurrencyCode
  incomeMinor: number
  expensesMinor: number
  netCashFlowMinor: number
  savingsRate: number | null
  transactions: readonly Transaction[]
  categories: readonly Category[]
  accounts: readonly Account[]
  budgets: readonly Budget[]
  savingsGoals: readonly SavingsGoal[]
}): void {
  const {
    title,
    periodLabel,
    currency,
    incomeMinor,
    expensesMinor,
    netCashFlowMinor,
    savingsRate,
    transactions,
    categories,
    accounts,
  } = params

  const doc = new jsPDF()
  const catMap = new Map(categories.map((c) => [c.id, c.name]))
  const accMap = new Map(accounts.map((a) => [a.id, a.name]))

  doc.setFontSize(18)
  doc.setTextColor(15, 23, 42)
  doc.text(`MoneyMap — ${title}`, 14, 20)

  doc.setFontSize(10)
  doc.setTextColor(71, 85, 105)
  doc.text(`Period: ${periodLabel}  |  Base Currency: ${currency}  |  Generated locally on ${new Date().toLocaleDateString()}`, 14, 27)

  autoTable(doc, {
    startY: 34,
    head: [['Metric', 'Calculated Value', 'Note']],
    body: [
      ['Total Income', formatMoney(incomeMinor, currency), 'Received income; transfers excluded'],
      ['Total Expenses', formatMoney(expensesMinor, currency), 'Net of refunds; transfers excluded'],
      ['Net Cash Flow', formatMoney(netCashFlowMinor, currency), 'Income minus Expenses'],
      ['Savings Rate', savingsRate !== null ? `${savingsRate}%` : 'N/A (zero income)', '(Income - Expenses) / Income x 100'],
    ],
    theme: 'grid',
    headStyles: { fillColor: [15, 22, 41] },
  })

  const sortedTx = [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 60)
  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 76

  autoTable(doc, {
    startY: finalY + 10,
    head: [['Date', 'Description', 'Type', 'Category', 'Account', 'Amount']],
    body: sortedTx.map((tx) => [
      tx.date,
      tx.description,
      tx.type,
      catMap.get(tx.categoryId) ?? '—',
      accMap.get(tx.accountId) ?? '—',
      formatMoney(tx.amountMinor, tx.currency),
    ]),
    styles: { fontSize: 8 },
    headStyles: { fillColor: [16, 185, 129] },
  })

  doc.save(`moneymap-report-${new Date().toISOString().slice(0, 10)}.pdf`)
}
