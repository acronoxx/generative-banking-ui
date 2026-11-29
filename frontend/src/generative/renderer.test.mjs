import assert from 'node:assert/strict'
import { test } from 'node:test'
import React from 'react'
import { renderToString } from 'react-dom/server'
import { createServer } from 'vite'

test('production GenUI hides simulated transactional modules', async () => {
  const server = await createServer({ configFile: './vite.config.ts', define: { 'import.meta.env.DEV': false }, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
  try {
    const { GenerativeRenderer } = await server.ssrLoadModule('/src/generative/GenerativeRenderer.tsx')
    for (const type of ['bank-transfer', 'beneficiary-management', 'card-management', 'insurance-management', 'advisor-management']) {
      assert.equal(renderToString(React.createElement(GenerativeRenderer, { command: { type } })), '')
    }
    assert.match(renderToString(React.createElement(GenerativeRenderer, { command: { type: 'account-consultation' } })), /Chargement/)
  } finally { await server.close() }
})

test('account consultation hides action buttons when no action handler is connected', async () => {
  const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
  try {
    const [{ AccountsOverview }, { mockAccounts }] = await Promise.all([
      server.ssrLoadModule('/src/features/accounts/components/AccountsOverview.tsx'),
      server.ssrLoadModule('/src/features/accounts/data/accounts.mock.ts'),
    ])
    const markup = renderToString(React.createElement(AccountsOverview, { accounts: mockAccounts, onSelect: () => {} }))
    assert.doesNotMatch(markup, /Effectuer un virement|Prendre rendez-vous|Actions rapides/)
    assert.match(markup, /Compte Courant/)
  } finally { await server.close() }
})

test('GenerativeRenderer renders BeneficiaryManagement for its registered command', async () => {
  const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
  try {
    const { GenerativeRenderer } = await server.ssrLoadModule('/src/generative/GenerativeRenderer.tsx')
    const markup = renderToString(React.createElement(GenerativeRenderer, { command: { type: 'beneficiary-management' } }))
    assert.match(markup, /Chargement des bénéficiaires/)
  } finally {
    await server.close()
  }
})

test('GenerativeRenderer renders CardManagement for its registered command', async () => {
  const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
  try {
    const { GenerativeRenderer } = await server.ssrLoadModule('/src/generative/GenerativeRenderer.tsx')
    const markup = renderToString(React.createElement(GenerativeRenderer, { command: { type: 'card-management' } }))
    assert.match(markup, /Chargement des cartes de démonstration/)
    assert.equal(renderToString(React.createElement(GenerativeRenderer, { command: { type: 'unsupported' } })), '')
  } finally {
    await server.close()
  }
})

test('GenerativeRenderer renders InsuranceManagement and validates its supported initial views', async () => {
  const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
  try {
    const { GenerativeRenderer, parseGenerativeUICommand } = await server.ssrLoadModule('/src/generative/GenerativeRenderer.tsx')
    for (const command of [
      { type: 'insurance-management' },
      { type: 'insurance-management', props: { initialView: 'catalog' } },
      { type: 'insurance-management', props: { initialView: 'contracts' } },
    ]) {
      assert.ok(parseGenerativeUICommand(command))
      assert.match(renderToString(React.createElement(GenerativeRenderer, { command })), /Chargement de vos assurances/)
    }
    for (const command of [
      { type: 'insurance-management', props: { initialView: 'dashboard' } },
      { type: 'insurance-management', props: { initialView: 'catalog', unexpected: true } },
      { type: 'insurance-management', props: [] },
      { type: 'insurance-management', unexpected: true },
    ]) assert.equal(parseGenerativeUICommand(command), null)
    assert.equal(renderToString(React.createElement(GenerativeRenderer, { command: { type: 'insurance-management', props: { initialView: 'dashboard' } } })), '')
  } finally {
    await server.close()
  }
})

test('GenerativeRenderer routes AdvisorManagement commands through the shared registry', async () => {
  const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
  try {
    const { GenerativeRenderer, parseGenerativeUICommand } = await server.ssrLoadModule('/src/generative/GenerativeRenderer.tsx')
    for (const command of [
      { type: 'advisor-management' },
      { type: 'advisor-management', props: { initialView: 'overview' } },
      { type: 'advisor-management', props: { initialView: 'booking' } },
      { type: 'advisor-management', props: { initialView: 'messages' } },
      { type: 'advisor-management', props: { initialView: 'contact' } },
      { type: 'advisor-management', props: { initialView: 'appointments' } },
    ]) {
      assert.ok(parseGenerativeUICommand(command))
      assert.match(renderToString(React.createElement(GenerativeRenderer, { command })), /Chargement de votre espace conseiller/)
    }
    for (const command of [
      { type: 'advisor-management', props: { initialView: 'invalid' } },
      { type: 'advisor-management', props: { unexpected: true } },
      { type: 'advisor-management', unexpected: true },
      { type: 'advisor-management', props: [] },
    ]) assert.equal(parseGenerativeUICommand(command), null)
  } finally { await server.close() }
})
