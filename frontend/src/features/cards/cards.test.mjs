import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MockCardsService } from './services/cards.service.ts'
import { parseGenerativeUICommand } from '../../generative/validation.ts'
import { getCardsStore } from './data/cards.store.ts'

test('profile and management share one snapshot and publish successful mutations', async () => {
  const service = new MockCardsService({ delayMs: 0 })
  const profile = getCardsStore(service)
  const management = getCardsStore(service)
  assert.equal(profile, management)
  let updates = 0
  const unsubscribe = profile.subscribe(() => { updates += 1 })
  try {
    await profile.reload()
    await management.updateLimits('visa-premier', { payment: 3100, cash: 950 })
    assert.deepEqual(profile.getSnapshot().cards[0].limits, { payment: 3100, cash: 950 })
    await management.updateSettings('visa-premier', { contactless: false, international: false, atm: false })
    assert.deepEqual(profile.getSnapshot().cards[0].settings, { contactless: false, international: false, atm: false })
    await management.setBlocked('visa-premier', true)
    assert.equal(profile.getSnapshot().cards[0].blocked, true)
    await management.setBlocked('visa-premier', false)
    assert.equal(profile.getSnapshot().cards[0].blocked, false)
    assert.ok(updates > 4)
    assert.equal(profile.getSnapshot(), management.getSnapshot())
  } finally { unsubscribe() }
})

test('direct mock service mutations notify the shared store and remounts retain its data', async () => {
  const service = new MockCardsService({ delayMs: 0 })
  const store = getCardsStore(service)
  const unsubscribe = store.subscribe(() => {})
  await store.reload()
  await service.setCardBlocked('visa-premier', true)
  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.equal(store.getSnapshot().cards[0].blocked, true)
  unsubscribe()
  const reconnect = store.subscribe(() => {})
  try {
    assert.equal(store.getSnapshot().cards.length, 2)
    assert.equal(store.getSnapshot().cards[0].blocked, true)
    await store.reload()
    assert.equal(store.getSnapshot().cards[0].blocked, true)
  } finally { reconnect() }
})

test('shared card store distinguishes service errors from a successful empty list and supports retry', async () => {
  let fail = true
  const service = { getCards: async () => { if (fail) throw new Error('Lecture impossible'); return [] } }
  const store = getCardsStore(service)
  assert.equal(store.getSnapshot().loading, true)
  await store.reload()
  assert.equal(store.getSnapshot().error, 'Lecture impossible')
  assert.equal(store.getSnapshot().loading, false)
  fail = false
  await store.reload()
  assert.deepEqual(store.getSnapshot(), { cards: [], loading: false, error: null })
})

test('an older delayed read cannot overwrite a newer shared snapshot', async () => {
  const resolvers = []
  const service = { getCards: () => new Promise((resolve) => resolvers.push(resolve)) }
  const store = getCardsStore(service)
  const oldRead = store.reload()
  const newRead = store.reload()
  resolvers[1]([{ id: 'new' }])
  await newRead
  resolvers[0]([{ id: 'old' }])
  await oldRead
  assert.equal(store.getSnapshot().cards[0].id, 'new')
})

test('a failed card mutation preserves the shared snapshot', async () => {
  const service = new MockCardsService({ delayMs: 0, failMutations: true })
  const store = getCardsStore(service)
  await store.reload()
  const before = store.getSnapshot()
  await assert.rejects(store.setBlocked('visa-premier', true), /temporairement indisponible/)
  assert.equal(store.getSnapshot(), before)
})

test('GenUI accepts card-management without props and rejects unsupported card props', () => {
  assert.deepEqual(parseGenerativeUICommand({ type: 'card-management' }), { type: 'card-management' })
  assert.deepEqual(parseGenerativeUICommand({ type: 'card-management', props: {} }), { type: 'card-management' })
  const command = { type: 'card-management', props: { initialCardId: 'visa-premier', initialView: 'limits' } }
  assert.deepEqual(parseGenerativeUICommand(command), command)
  for (const props of [{ initialCardId: 'unknown' }, { initialView: 'raw-html' }, { onConfirm: 'execute' }, []]) {
    assert.equal(parseGenerativeUICommand({ type: 'card-management', props }), null)
  }
  assert.equal(parseGenerativeUICommand({ type: 'card-management', unexpected: true }), null)
})

test('card mock starts with two correctly identified cards and masked states', async () => {
  const service = new MockCardsService({ delayMs: 0 })
  const cards = await service.getCards()
  assert.equal(cards.length, 2)
  assert.deepEqual(cards.map(({ brand, lastFour, blocked }) => [brand, lastFour, blocked]), [
    ['Visa Premier', '4829', false], ['Visa Classic', '7351', true],
  ])
})

test('card lock, settings, limits and detail reads share one mock store', async () => {
  const service = new MockCardsService({ delayMs: 0 })
  const locked = await service.setCardBlocked('visa-premier', true)
  assert.equal(locked.blocked, true)
  const unlocked = await service.setCardBlocked('visa-premier', false)
  assert.equal(unlocked.blocked, false)
  const limits = await service.updateCardLimits('visa-premier', { payment: 3000, cash: 900 })
  assert.deepEqual(limits.limits, { payment: 3000, cash: 900 })
  const settings = await service.updateCardSettings('visa-premier', { contactless: false, international: true, atm: false })
  assert.deepEqual(settings.settings, { contactless: false, international: true, atm: false })
  assert.deepEqual(await service.getCardById('visa-premier'), settings)
})

test('mock rejects out-of-range limits and changes to blocked cards', async () => {
  const service = new MockCardsService({ delayMs: 0 })
  await assert.rejects(service.updateCardLimits('visa-premier', { payment: 499, cash: 500 }), /limites de démonstration/)
  await assert.rejects(service.updateCardLimits('visa-classic', { payment: 1500, cash: 500 }), /carte bloquée/)
  await assert.rejects(service.updateCardSettings('visa-classic', { contactless: false, international: true, atm: false }), /carte bloquée/)
})

test('failed mock mutation does not alter in-memory card state', async () => {
  const service = new MockCardsService({ delayMs: 0, failMutations: true })
  await assert.rejects(service.setCardBlocked('visa-premier', true), /temporairement indisponible/)
  assert.equal((await service.getCardById('visa-premier')).blocked, false)
})

test('sensitive demo verification accepts the test code and locks after three failures', async () => {
  const service = new MockCardsService({ delayMs: 0, lockoutMs: 60_000 })
  assert.equal(await service.verifySecurityCode('000000'), false)
  assert.equal(await service.verifySecurityCode('000000'), false)
  assert.equal(await service.verifySecurityCode('000000'), false)
  await assert.rejects(service.verifySecurityCode('123456'), /suspendue temporairement/)
  service.reset()
  assert.equal(await service.verifySecurityCode('123456'), true)
})
