import type { Currency } from '../types/travel'

const LOCALES: Record<Currency, string> = {
  INR: 'en-IN',
  USD: 'en-US',
  EUR: 'de-DE',
  GBP: 'en-GB',
}

export function formatMoney(amount: number, currency: Currency = 'INR'): string {
  const safe = Number.isFinite(amount) ? amount : 0
  try {
    return new Intl.NumberFormat(LOCALES[currency] ?? 'en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
      minimumFractionDigits: 0,
    }).format(safe)
  } catch {
    return `${currency} ${Math.round(safe).toLocaleString('en-IN')}`
  }
}

export function formatRoundedEstimate(amount: number, currency: Currency, roundingUnit: number): string {
  const formatted = formatMoney(amount, currency)
  const unit = Number.isFinite(roundingUnit) && roundingUnit > 0 ? formatMoney(roundingUnit, currency) : ''
  return unit ? `about ${formatted} (rounded to the nearest ${unit})` : `about ${formatted}`
}

export function formatGeneratedAt(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'time not recorded'
  return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}
