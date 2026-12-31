import { z } from 'zod'
import { isValidISODate } from './dates'
import { CURRENCIES, type CurrencyCode } from './money'

const currencyKeys = Object.keys(CURRENCIES) as [CurrencyCode, ...CurrencyCode[]]

export const isoDateSchema = z
  .string()
  .refine(isValidISODate, { message: 'Enter a valid date in YYYY-MM-DD format.' })

export const currencySchema = z.enum(currencyKeys)

export const accountSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, 'Account name is required.').max(80),
  type: z.enum(['cash', 'savings', 'current', 'credit_card', 'digital_wallet', 'other']),
  currency: currencySchema,
  openingBalanceMinor: z.number().int().safe(),
  notes: z.string().max(500).default(''),
  color: z.string().min(4).max(20),
  archived: z.boolean().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const transactionSchema = z
  .object({
    id: z.string().min(1),
    type: z.enum(['income', 'expense', 'transfer', 'refund', 'adjustment']),
    amountMinor: z.number().int().safe(),
    currency: currencySchema,
    date: isoDateSchema,
    description: z.string().trim().min(1, 'Description is required.').max(140),
    categoryId: z.string().min(1, 'Category is required.'),
    accountId: z.string().min(1, 'Account is required.'),
    toAccountId: z.string().nullable().optional(),
    merchant: z.string().max(80).optional(),
    notes: z.string().max(1000).default(''),
    tags: z.array(z.string().trim().min(1).max(32)).max(12).default([]),
    status: z.enum(['received', 'expected']).optional(),
    isRecurring: z.boolean().optional(),
    isFixed: z.boolean().optional(),
    attachmentId: z.string().nullable().optional(),
    externalRef: z.string().nullable().optional(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .superRefine((tx, ctx) => {
    if (tx.type !== 'adjustment' && tx.amountMinor <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['amountMinor'],
        message: 'Amount must be greater than zero.',
      })
    }
    if (tx.type === 'adjustment' && tx.amountMinor === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['amountMinor'],
        message: 'Adjustment amount cannot be zero.',
      })
    }
    if (tx.type === 'transfer') {
      if (!tx.toAccountId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['toAccountId'],
          message: 'Select a destination account for the transfer.',
        })
      } else if (tx.toAccountId === tx.accountId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['toAccountId'],
          message: 'Destination account must be different from source account.',
        })
      }
    }
  })

export const categorySchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, 'Category name is required.').max(60),
  kind: z.enum(['income', 'expense', 'both']),
  color: z.string().min(4).max(20),
  icon: z.string().min(1).max(40),
  parentId: z.string().nullable().optional(),
  isDefault: z.boolean().optional(),
  isFixed: z.boolean().optional(),
  monthlyLimitMinor: z.number().int().nonnegative().nullable().optional(),
  createdAt: z.string(),
})

export const budgetSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, 'Budget name is required.').max(80),
  period: z.enum(['weekly', 'monthly', 'annual', 'custom']),
  categoryId: z.string().nullable(),
  limitMinor: z.number().int().positive('Budget limit must be greater than zero.'),
  currency: currencySchema,
  startDate: isoDateSchema.optional(),
  endDate: isoDateSchema.optional(),
  alertThresholds: z.array(z.number().min(1).max(200)).min(1).max(8),
  notes: z.string().max(500).default(''),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const savingsGoalSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, 'Goal name is required.').max(80),
  targetMinor: z.number().int().positive('Target amount must be greater than zero.'),
  currentMinor: z.number().int().nonnegative('Current amount cannot be negative.'),
  targetDate: isoDateSchema,
  currency: currencySchema,
  description: z.string().max(500).default(''),
  color: z.string().min(4).max(20),
  contributions: z.array(
    z.object({
      id: z.string().min(1),
      amountMinor: z.number().int().positive(),
      date: isoDateSchema,
      note: z.string().max(200),
    }),
  ),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const subscriptionSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, 'Subscription name is required.').max(80),
  provider: z.string().trim().min(1, 'Provider is required.').max(80),
  costMinor: z.number().int().positive('Cost must be greater than zero.'),
  frequency: z.enum(['weekly', 'monthly', 'quarterly', 'annual']),
  nextPaymentDate: isoDateSchema,
  currency: currencySchema,
  accountId: z.string().min(1),
  categoryId: z.string().min(1),
  status: z.enum(['active', 'cancelled']),
  reminderEnabled: z.boolean(),
  notes: z.string().max(500).default(''),
  history: z.array(
    z.object({
      date: isoDateSchema,
      amountMinor: z.number().int().nonnegative(),
      note: z.string().max(200),
    }),
  ),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const reminderSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1, 'Reminder title is required.').max(100),
  type: z.enum([
    'expected_income',
    'bill',
    'subscription',
    'budget_review',
    'savings_milestone',
    'custom',
  ]),
  date: isoDateSchema,
  amountMinor: z.number().int().nonnegative().nullable().optional(),
  currency: currencySchema,
  recurring: z.enum(['none', 'monthly', 'annual']),
  completed: z.boolean(),
  notes: z.string().max(500).default(''),
  createdAt: z.string(),
})

export const userSettingsSchema = z.object({
  id: z.literal('default'),
  baseCurrency: currencySchema,
  theme: z.enum(['dark', 'light', 'system']),
  budgetAlertsEnabled: z.boolean(),
  subscriptionRemindersEnabled: z.boolean(),
  savingsRateTarget: z.number().min(0).max(95),
  isDemoData: z.boolean(),
  dismissedInsightIds: z.array(z.string()),
  schemaVersion: z.number().int().positive(),
  updatedAt: z.string(),
})

export const attachmentSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(160),
  mimeType: z.string().min(1),
  sizeBytes: z.number().int().positive().max(2 * 1024 * 1024),
  dataUrl: z.string().startsWith('data:'),
  createdAt: z.string(),
})

export const backupSnapshotSchema = z.object({
  version: z.number().int().positive(),
  exportedAt: z.string(),
  app: z.literal('MoneyMap'),
  accounts: z.array(accountSchema),
  categories: z.array(categorySchema),
  transactions: z.array(transactionSchema),
  budgets: z.array(budgetSchema),
  savingsGoals: z.array(savingsGoalSchema),
  subscriptions: z.array(subscriptionSchema),
  reminders: z.array(reminderSchema),
  attachments: z.array(attachmentSchema).default([]),
  settings: userSettingsSchema,
})

export const ALLOWED_RECEIPT_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
] as const

export const MAX_RECEIPT_SIZE_BYTES = 2 * 1024 * 1024 // 2 MB

export function validateReceiptFile(file: File): { valid: boolean; error?: string } {
  if (!ALLOWED_RECEIPT_TYPES.includes(file.type as (typeof ALLOWED_RECEIPT_TYPES)[number])) {
    return {
      valid: false,
      error: 'Only PNG, JPEG, WebP images and PDF files are accepted as receipts.',
    }
  }
  if (file.size <= 0) {
    return { valid: false, error: 'Selected file appears to be empty.' }
  }
  if (file.size > MAX_RECEIPT_SIZE_BYTES) {
    return {
      valid: false,
      error: 'Receipt file exceeds the 2 MB local storage limit.',
    }
  }
  return { valid: true }
}

/**
 * Strips potentially dangerous leading formula characters when exporting CSV
 * to mitigate spreadsheet formula injection (CWE-1236).
 */
export function sanitizeCsvCell(value: string): string {
  const s = value ?? ''
  if (/^[=+\-@\t\r]/.test(s)) {
    return `'${s}`
  }
  return s
}

export function createId(prefix = 'mm'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}
