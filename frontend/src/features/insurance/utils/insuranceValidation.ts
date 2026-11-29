import type { InsuranceProduct } from '../types'
import { localDateInputValue } from './insuranceCalculations.ts'

export type InsuranceFormErrors = Record<string, string>

function parseLocalDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12)
  return date.getFullYear() === Number(match[1]) && date.getMonth() === Number(match[2]) - 1 && date.getDate() === Number(match[3]) ? date : null
}

export function validateInsuranceDetails(product: InsuranceProduct, details: Record<string, string>, today = localDateInputValue()): InsuranceFormErrors {
  const errors: InsuranceFormErrors = {}
  for (const field of product.fields) {
    const value = (details[field.id] ?? '').trim()
    if (field.required && !value) errors[field.id] = 'Ce champ est obligatoire.'
    if (!value) continue
    if (field.type === 'number') {
      const number = Number(value)
      if (!Number.isInteger(number) || number < 1 || number > 2000) errors[field.id] = 'Saisissez un nombre entier valide.'
    }
    if (field.type === 'date') {
      const date = parseLocalDate(value)
      if (!date) errors[field.id] = 'Saisissez une date valide.'
      else if ((field.id === 'effectiveDate' || field.id === 'startDate') && value < today) errors[field.id] = 'La date ne peut pas être passée.'
    }
    if (field.id === 'debitAccountId' && value !== 'courant') errors[field.id] = 'Choisissez un compte de prélèvement éligible.'
    if (field.type === 'select' && field.id !== 'debitAccountId' && field.options && !field.options.includes(value)) errors[field.id] = 'Choisissez une valeur proposée.'
  }
  if (product.id === 'travel') {
    const start = details.startDate ?? ''
    const end = details.endDate ?? ''
    if (start && end && (!parseLocalDate(end) || end <= start)) errors.endDate = 'La date de fin doit être postérieure à la date de début.'
  }
  return errors
}
