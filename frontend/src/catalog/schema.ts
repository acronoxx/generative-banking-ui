// Helpers shared by the components of the A2UI catalog.

import { DataBindingSchema } from '@copilotkit/a2ui-renderer'
import type { CatalogDefinitions, ComponentRenderer } from '@copilotkit/a2ui-renderer'
// The A2UI renderer relies on the zod 3 API (the project uses zod 4, which ships it as "zod/v3")
import { z } from 'zod/v3'

export { z }

// zod/v3 and the renderer's zod 3 are two distinct copies for TypeScript (identical at
// runtime): the schemas are cast to the expected type, and the props are typed by hand.
export const props = (shape: Record<string, unknown>) =>
  z.object(shape as z.ZodRawShape) as unknown as CatalogDefinitions[string]['props']

// One component of the catalog: its definition (sent to the model, which reads the
// descriptions to know what to fill in) and its React rendering (drawn by the page).
export type CatalogEntry = {
  definition: CatalogDefinitions[string]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- each component types its own props
  render: ComponentRenderer<any>
}

// The renderer replaces {"path": "/..."} by the value of the data model only for properties
// whose schema is a union containing DataBindingSchema (@a2ui/web_core, generic-binder.js).
// The agent fills the data model with the real tool results (agents/agent_01/ui.py), so the
// model points to the figures instead of copying them.
const binding = DataBindingSchema as unknown as z.ZodTypeAny

// A value given directly, or bound to the data model with {"path": "/tool_result_N/..."}
export const bindable = (schema: z.ZodTypeAny) => z.union([schema, binding])

// An amount: number, or numeric text (the backend may send its Decimal values as text)
export const amountValue = z.union([z.number(), z.string()])
export const amount = bindable(amountValue)

// Codes of the database (backend/seed_database.py) -> labels for the customer.
// An unknown code is shown as is. The categories of the database are already in French.
const ACCOUNT_TYPES: Record<string, string> = {
  current: 'Compte courant',
  savings: 'Compte épargne',
  joint: 'Compte joint',
}
const PRODUCT_TYPES: Record<string, string> = {
  current_account: 'Compte courant',
  savings: 'Épargne',
  card: 'Carte',
  package: 'Offre groupée',
  insurance: 'Assurance',
  business_account: 'Compte professionnel',
}
export const accountTypeLabel = (code: string) => ACCOUNT_TYPES[code] ?? code
export const productTypeLabel = (code: string) => PRODUCT_TYPES[code] ?? code

const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })

// Amount in euros, French format: 1250.4 or "1250.40" -> « 1 250,40 € ».
// A value that is not a number (missing field, wrong data) gives « — », never « NaN € ».
export function formatEuros(value: number | string | null | undefined) {
  const amount = Number(value)
  return value === null || value === undefined || value === '' || !Number.isFinite(amount) ? '—' : euros.format(amount)
}

// ISO date or date-time -> « 10/11/2026 » (text that is not a date is returned as is)
export function formatDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('fr-FR')
}

// ISO date-time -> « jeudi 19/11 à 10h00 »
export function formatSlot(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const day = date.toLocaleDateString('fr-FR', { weekday: 'long', day: '2-digit', month: '2-digit' })
  const hour = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h')
  return `${day} à ${hour}`
}
