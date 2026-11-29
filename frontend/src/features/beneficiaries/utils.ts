import { isValidIban, normalizeIban } from '../transfers/utils/transferValidation.ts'

export { normalizeIban }

export function normalizeSearch(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('fr-FR').trim()
}

export function formatIban(value: string) {
  return normalizeIban(value).replace(/(.{4})/g, '$1 ').trim()
}

export function validateIban(value: string) {
  return isValidIban(normalizeIban(value))
}

export function maskIban(value: string) {
  const normalized = normalizeIban(value)
  return normalized.length > 8 ? `${normalized.slice(0, 4)} •••• •••• ${normalized.slice(-4)}` : '••••'
}

export function initials(name: string) {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toLocaleUpperCase('fr-FR')
}

