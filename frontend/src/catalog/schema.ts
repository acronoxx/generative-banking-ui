// Helpers shared by the components of the A2UI catalog.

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

const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })

// Amount in euros, French format: 1250.4 -> « 1 250,40 € »
export const formatEuros = (amount: number) => euros.format(amount)
