import assert from 'node:assert/strict'
import { test } from 'node:test'
import React from 'react'
import { renderToString } from 'react-dom/server'
import { createServer } from 'vite'

test('profile renders the limits and options of each shared card without profile fixtures', async () => {
  const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
  try {
    const [{ BankingPreferences }, { initialMockCards }] = await Promise.all([
      server.ssrLoadModule('/src/features/profile/components/BankingPreferences.tsx'),
      server.ssrLoadModule('/src/features/cards/data/cards.mock.ts'),
    ])
    const html = renderToString(React.createElement(BankingPreferences, { cards: initialMockCards, loading: false, error: null, onRetry: () => {} }))
    const money = (value) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(value)
    for (const card of initialMockCards) {
      const section = html.split(`aria-labelledby="profile-card-${card.id}"`)[1].split('</article>')[0]
      assert.ok(section.includes(card.brand))
      assert.ok(section.includes(card.lastFour))
      assert.ok(section.includes(money(card.limits.payment)))
      assert.ok(section.includes(money(card.limits.cash)))
      assert.ok(section.includes(card.blocked ? 'Bloquée temporairement' : 'Active'))
      for (const [key, label] of [['contactless', 'Paiement sans contact NFC'], ['international', 'Paiements à l’étranger'], ['atm', 'Retraits DAB']]) {
        assert.match(section, new RegExp(`${label}[^]*?<dd[^>]*>${card.settings[key] ? 'Activé' : 'Désactivé'}</dd>`))
      }
    }
    assert.doesNotMatch(html, /Aucune carte associée|Aucun plafond|3D Secure/)
    assert.doesNotMatch(html, /<input|<select|<button/)
  } finally { await server.close() }
})

test('profile card summary distinguishes loading, error and confirmed empty data', async () => {
  const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
  try {
    const { BankingPreferences } = await server.ssrLoadModule('/src/features/profile/components/BankingPreferences.tsx')
    const render = (state) => renderToString(React.createElement(BankingPreferences, { cards: [], onRetry: () => {}, ...state }))
    const loading = render({ loading: true, error: null })
    assert.match(loading, /Chargement des cartes/)
    assert.doesNotMatch(loading, /Aucune carte associée|Aucun plafond/)
    const error = render({ loading: false, error: 'Lecture impossible' })
    assert.match(error, /role="alert"/)
    assert.match(error, /Réessayer/)
    assert.doesNotMatch(error, /Aucune carte associée|Aucun plafond/)
    assert.match(render({ loading: false, error: null }), /Aucune carte associée/)
  } finally { await server.close() }
})

test('cards overview renders both cards, their statuses and their scoped usage controls', async () => {
  const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
  try {
    const [{ CardsOverview }, { initialMockCards }] = await Promise.all([
      server.ssrLoadModule('/src/features/cards/components/CardsOverview.tsx'),
      server.ssrLoadModule('/src/features/cards/data/cards.mock.ts'),
    ])
    const html = renderToString(React.createElement(CardsOverview, {
      cards: initialMockCards, busyCardId: null,
      onManage: () => {}, onToggleBlock: () => {}, onSettingChange: () => {},
    }))
    assert.match(html, /Visa Premier/)
    assert.match(html, /Visa Classic/)
    assert.match(html, /Active/)
    assert.match(html, /Bloquée temporairement/)
    assert.match(html, /settings-card/)
    assert.match(html, /4829/)
    assert.match(html, /7351/)
  } finally { await server.close() }
})
