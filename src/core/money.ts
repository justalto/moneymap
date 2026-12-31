/**
 * Exact minor-unit monetary arithmetic for MoneyMap.
 *
 * All monetary amounts are stored as safe integers in the currency's smallest
 * unit (e.g., paise for INR, cents for USD/EUR, yen for JPY). Floating-point
 * arithmetic is never used for financial calculations or totals.
 */

export type CurrencyCode =
  | 'INR'
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'JPY'
  | 'AUD'
  | 'CAD'
  | 'SGD'
  | 'AED'
  | 'CHF'

export interface CurrencyMeta {
  code: CurrencyCode
  symbol: string
  name: string
  locale: string
  decimals: number
}

export const CURRENCIES: Record<CurrencyCode, CurrencyMeta> = {
  INR: { code: 'INR', symbol: '₹', name: 'Indian Rupee', locale: 'en-IN', decimals: 2 },
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', locale: 'en-US', decimals: 2 },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', locale: 'de-DE', decimals: 2 },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound', locale: 'en-GB', decimals: 2 },
  JPY: { code: 'JPY', symbol: '¥', name: 'Japanese Yen', locale: 'ja-JP', decimals: 0 },
  AUD: { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', locale: 'en-AU', decimals: 2 },
  CAD: { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', locale: 'en-CA', decimals: 2 },
  SGD: { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', locale: 'en-SG', decimals: 2 },
  AED: { code: 'AED', symbol: 'AED', name: 'UAE Dirham', locale: 'en-AE', decimals: 2 },
  CHF: { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc', locale: 'de-CH', decimals: 2 },
}

export const CURRENCY_LIST: CurrencyMeta[] = Object.values(CURRENCIES)

export function getCurrencyFactor(currency: CurrencyCode): number {
  const decimals = CURRENCIES[currency]?.decimals ?? 2
  return 10 ** decimals
}

export function isSupportedCurrency(code: string): code is CurrencyCode {
  return Object.prototype.hasOwnProperty.call(CURRENCIES, code)
}

/**
 * Parses a decimal string (e.g. "1234.56", "1,25,000.50", "500") into exact
 * integer minor units without floating-point multiplication errors.
 * Returns null if invalid.
 */
export function parseMoneyToMinor(
  raw: string,
  currency: CurrencyCode,
  options: { allowNegative?: boolean; allowZero?: boolean } = {},
): number | null {
  const { allowNegative = false, allowZero = false } = options
  const decimals = CURRENCIES[currency]?.decimals ?? 2

  const cleaned = raw.trim().replace(/[,\s_]/g, '')
  if (!cleaned) return null

  const match = /^([+-])?(\d+)(?:\.(\d+))?$/.exec(cleaned)
  if (!match) return null

  const sign = match[1] === '-' ? -1 : 1
  if (sign < 0 && !allowNegative) return null

  const intPart = match[2]
  const fracPartRaw = match[3] ?? ''

  if (fracPartRaw.length > decimals) {
    // Allow trailing zeros beyond precision (e.g. "10.500" -> 1050)
    const extra = fracPartRaw.slice(decimals)
    if (!/^0+$/.test(extra)) return null
  }

  const fracPart = fracPartRaw.slice(0, decimals).padEnd(decimals, '0')
  const combined = BigInt(intPart + fracPart) * BigInt(sign)

  if (combined > BigInt(Number.MAX_SAFE_INTEGER) || combined < BigInt(Number.MIN_SAFE_INTEGER)) {
    return null
  }

  const value = Number(combined)
  if (!allowZero && value === 0) return null
  return value
}

/**
 * Converts integer minor units to an exact decimal string suitable for inputs & CSV export.
 */
export function minorToDecimalString(minor: number, currency: CurrencyCode): string {
  assertSafeInteger(minor)
  const decimals = CURRENCIES[currency]?.decimals ?? 2
  const sign = minor < 0 ? '-' : ''
  const abs = Math.abs(minor)
  if (decimals === 0) return `${sign}${abs}`
  const factor = 10 ** decimals
  const whole = Math.floor(abs / factor)
  const frac = String(abs % factor).padStart(decimals, '0')
  return `${sign}${whole}.${frac}`
}

/**
 * Converts minor units to a plain number ONLY for charting/axis display.
 * Do not use this return value for financial calculations.
 */
export function minorToDisplayNumber(minor: number, currency: CurrencyCode): number {
  return minor / getCurrencyFactor(currency)
}

export function assertSafeInteger(value: number): void {
  if (!Number.isSafeInteger(value)) {
    throw new Error(`Expected safe integer minor unit amount, received: ${value}`)
  }
}

export function sumMinor(values: readonly number[]): number {
  let total = 0n
  for (const v of values) {
    assertSafeInteger(v)
    total += BigInt(v)
  }
  if (total > BigInt(Number.MAX_SAFE_INTEGER) || total < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new Error('Monetary sum overflowed safe integer range')
  }
  return Number(total)
}

export function addMinor(a: number, b: number): number {
  assertSafeInteger(a)
  assertSafeInteger(b)
  return Number(BigInt(a) + BigInt(b))
}

export function subMinor(a: number, b: number): number {
  assertSafeInteger(a)
  assertSafeInteger(b)
  return Number(BigInt(a) - BigInt(b))
}

/**
 * Multiplies an integer minor-unit amount by a rational ratio (num / den)
 * with round-half-away-from-zero using BigInt arithmetic.
 */
export function multiplyMinorRatio(minor: number, numerator: number, denominator: number): number {
  assertSafeInteger(minor)
  if (denominator === 0) throw new Error('Division by zero in monetary calculation')
  const n = BigInt(numerator)
  const d = BigInt(denominator)
  const prod = BigInt(minor) * n
  const sign = (prod < 0n) !== (d < 0n) ? -1n : 1n
  const absProd = prod < 0n ? -prod : prod
  const absDen = d < 0n ? -d : d
  const rounded = (absProd + absDen / 2n) / absDen
  return Number(sign * rounded)
}

/**
 * Computes percentage (numerator / denominator * 100) rounded to 1 decimal place.
 * Returns null when denominator is zero (never returns NaN or Infinity).
 */
export function safePercent(numerator: number, denominator: number, precision = 1): number | null {
  if (denominator === 0) return null
  const raw = (numerator / denominator) * 100
  if (!Number.isFinite(raw)) return null
  const factor = 10 ** precision
  return Math.round(raw * factor) / factor
}

/**
 * Formats integer minor units using the currency's native locale grouping
 * (e.g. INR uses en-IN lakh/crore grouping: ₹1,25,000.00).
 */
export function formatMoney(
  minor: number,
  currency: CurrencyCode,
  options: { showSign?: boolean; compact?: boolean; hideDecimalsIfWhole?: boolean } = {},
): string {
  const meta = CURRENCIES[currency] ?? CURRENCIES.INR
  const { showSign = false, compact = false, hideDecimalsIfWhole = false } = options
  const decimals = meta.decimals
  const factor = 10 ** decimals
  const isWhole = minor % factor === 0

  const formatter = new Intl.NumberFormat(meta.locale, {
    style: 'currency',
    currency: meta.code,
    minimumFractionDigits: compact || (hideDecimalsIfWhole && isWhole) ? 0 : decimals,
    maximumFractionDigits: compact ? 1 : decimals,
    notation: compact ? 'compact' : 'standard',
    signDisplay: showSign ? 'exceptZero' : 'auto',
  })

  return formatter.format(minor / factor)
}

/**
 * Formats a compact currency string for chart Y-axes (e.g. ₹45k, ₹1.2L, $12k).
 */
export function formatMoneyAxis(minor: number, currency: CurrencyCode): string {
  const meta = CURRENCIES[currency] ?? CURRENCIES.INR
  const major = minor / getCurrencyFactor(currency)
  const abs = Math.abs(major)
  const sign = major < 0 ? '-' : ''

  if (currency === 'INR') {
    if (abs >= 1_00_00_000) return `${sign}₹${(abs / 1_00_00_000).toFixed(1)}Cr`
    if (abs >= 1_00_000) return `${sign}₹${(abs / 1_00_000).toFixed(1)}L`
    if (abs >= 1_000) return `${sign}₹${(abs / 1_000).toFixed(0)}k`
    return `${sign}₹${Math.round(abs)}`
  }

  return new Intl.NumberFormat(meta.locale, {
    style: 'currency',
    currency: meta.code,
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(major)
}
