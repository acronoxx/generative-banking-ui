import type { InsuranceContract, InsuranceProduct } from '../types'
import type { InsuranceCategory } from '../types'

export function calculateMonthlyPriceCents(product: InsuranceProduct, formulaId: string, optionIds: string[]) {
  const formula = product.formulas.find((item) => item.id === formulaId)
  if (!formula) return null
  if (optionIds.some((id) => !product.options.some((option) => option.id === id))) return null
  return formula.monthlyPriceCents + product.options.filter((option) => optionIds.includes(option.id)).reduce((total, option) => total + option.monthlyPriceCents, 0)
}

export function calculateInsuranceKpis(contracts: InsuranceContract[]) {
  const activeContracts = contracts.filter((contract) => contract.status === 'active')
  return {
    activeCount: activeContracts.length,
    monthlyTotalCents: activeContracts.reduce((total, contract) => total + contract.monthlyPriceCents, 0),
  }
}

export function filterInsuranceProducts(products: InsuranceProduct[], category: 'all' | InsuranceCategory, query: string) {
  const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('fr-FR')
  const normalized = normalize(query.trim())
  return products.filter((item) => (category === 'all' || item.category === category) && (!normalized || normalize(`${item.name} ${item.description} ${item.features.join(' ')}`).includes(normalized)))
}

export function formatEuro(cents: number) {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 }).format(cents / 100)
}

export function localDateInputValue(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function addDays(dateValue: string, days: number) {
  const [year, month, day] = dateValue.split('-').map(Number)
  const date = new Date(year, month - 1, day, 12)
  date.setDate(date.getDate() + days)
  return localDateInputValue(date)
}

export function formatLocalDate(value: string) {
  if (!value) return '—'
  const [year, month, day] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('fr-FR').format(new Date(year, month - 1, day, 12))
}
