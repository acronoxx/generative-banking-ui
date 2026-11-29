import type { TransferRules, TransferType } from '../types'
import type { BankTransferProps, TransferDraft } from '../types'

export function normalizeIban(value: string): string {
  return value.replace(/[\s\u00a0-]+/g, '').toUpperCase()
}

export function isValidIban(value: string): boolean {
  const iban = normalizeIban(value)
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(iban)) return false
  const countryLengths: Record<string, number> = {
    AD: 24, AT: 20, BE: 16, BG: 22, CH: 21, CY: 28, CZ: 24, DE: 22, DK: 18, EE: 20,
    ES: 24, FI: 18, FO: 18, FR: 27, GB: 22, GI: 23, GL: 18, GR: 27, HR: 21, HU: 28,
    IE: 22, IS: 26, IT: 27, LI: 21, LT: 20, LU: 20, LV: 21, MC: 27, MT: 31, NL: 18,
    NO: 15, PL: 28, PT: 25, RO: 24, SA: 24, SE: 24, SI: 19, SK: 24, SM: 27, TR: 26,
  }
  const expectedLength = countryLengths[iban.slice(0, 2)]
  if (!expectedLength || iban.length !== expectedLength) return false
  const rearranged = iban.slice(4) + iban.slice(0, 4)
  let remainder = 0
  for (const character of rearranged) {
    const expanded = character >= 'A' && character <= 'Z' ? String(character.charCodeAt(0) - 55) : character
    for (const digit of expanded) remainder = (remainder * 10 + Number(digit)) % 97
  }
  return remainder === 1
}

export function parseAmountToCents(input: string): number | null {
  const value = input.replace(/[\s\u00a0]/g, '').replace(',', '.')
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) return null
  const [euros, cents = ''] = value.split('.')
  const amount = Number(euros) * 100 + Number(cents.padEnd(2, '0'))
  return Number.isSafeInteger(amount) ? amount : null
}

export function amountCommandToCents(amount: number): number | null {
  if (!Number.isFinite(amount) || amount < 0) return null
  const rounded = Math.round(amount * 100)
  return Math.abs(amount * 100 - rounded) < 1e-7 && Number.isSafeInteger(rounded) ? rounded : null
}

export function createInitialTransferState(props: Pick<BankTransferProps, 'sourceAccountId' | 'beneficiaryId' | 'amount' | 'reason' | 'transferType' | 'scheduledDate'>): { draft: TransferDraft; amountInput: string } {
  const amountCents = props.amount === undefined ? null : amountCommandToCents(props.amount)
  return {
    draft: {
      sourceAccountId: props.sourceAccountId ?? '',
      beneficiaryId: props.beneficiaryId ?? '',
      amountCents: amountCents ?? 0,
      reason: props.reason ?? '',
      transferType: props.transferType ?? 'standard',
      scheduledDate: props.scheduledDate ?? '',
    },
    amountInput: amountCents === null ? '' : String(props.amount),
  }
}

export function shouldShowRemainingBalance(canEstimate: boolean, amountCents: number, amountIsOverLimit: boolean): boolean {
  return canEstimate && Number.isSafeInteger(amountCents) && amountCents > 0 && !amountIsOverLimit
}

export function localDateInputValue(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function tomorrowLocalDateInputValue(date = new Date()): string {
  const tomorrow = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  tomorrow.setDate(tomorrow.getDate() + 1)
  return localDateInputValue(tomorrow)
}

export function isValidFutureLocalDate(value: string, now = new Date()): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false
  const [, yearText, monthText, dayText] = match
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  const selected = new Date(year, month - 1, day)
  if (selected.getFullYear() !== year || selected.getMonth() !== month - 1 || selected.getDate() !== day) return false
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return selected.getTime() > today.getTime()
}

export function formatLocalDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return 'À définir'
  const [, year, month, day] = match
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' }).format(new Date(Number(year), Number(month) - 1, Number(day)))
}

export const transferTypeLabels: Record<TransferType, string> = {
  instant: 'Instantané', standard: 'Standard', scheduled: 'Programmé',
}

export const euroCents = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })
export const formatCents = (cents: number) => euroCents.format(cents / 100)

export function estimateTransferAmounts(availableCents: number, rules: TransferRules | null, type: TransferType, amountCents: number) {
  const feeCents = type === 'instant' ? rules?.instantFeeCents ?? 0 : type === 'scheduled' ? rules?.scheduledFeeCents ?? 0 : rules?.standardFeeCents ?? 0
  const safeAmountCents = Number.isSafeInteger(amountCents) && amountCents > 0 ? amountCents : 0
  const debitCents = safeAmountCents + feeCents
  const maximumAmountCents = Math.max(0, Math.min(rules?.maximumTransferCents ?? 0, availableCents - feeCents))
  return {
    feeCents,
    debitCents,
    maximumAmountCents,
    remainingBalanceCents: Math.max(0, availableCents - debitCents),
  }
}
