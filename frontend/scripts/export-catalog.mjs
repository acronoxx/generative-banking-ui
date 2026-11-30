// Writes the A2UI catalog of the page (src/catalog/) as CopilotKit sends it to the agent,
// into agents/agent_01/tests/page_catalog.json (used by the tests of ui.py).
// Run again after changing a component of the catalog. From frontend/:
//     node scripts/export-catalog.mjs
// Vite loads the catalog (TypeScript, React, CSS modules) without starting a server.

import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const OUTPUT = new URL('../../agents/agent_01/tests/page_catalog.json', import.meta.url)

const server = await createServer({ logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' })
try {
  const { catalog } = await server.ssrLoadModule('/src/catalog/index.ts')
  const { extractCatalogComponentSchemas } = await server.ssrLoadModule('@copilotkit/a2ui-renderer')
  writeFileSync(OUTPUT, JSON.stringify(extractCatalogComponentSchemas(catalog), null, 1) + '\n')
  console.log(`Catalog written to ${fileURLToPath(OUTPUT)}`)
} finally {
  await server.close()
}
