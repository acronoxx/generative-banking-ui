import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mockInsuranceContracts, mockInsuranceProducts } from './data/insurance.mock.ts'
import { MockInsuranceService } from './services/insurance.service.ts'
import { calculateInsuranceKpis, calculateMonthlyPriceCents, filterInsuranceProducts, localDateInputValue } from './utils/insuranceCalculations.ts'
import { validateInsuranceDetails } from './utils/insuranceValidation.ts'

test('insurance dashboard seeds two active contracts at exactly €48.30 per month', () => {
  assert.deepEqual(calculateInsuranceKpis(mockInsuranceContracts), { activeCount: 2, monthlyTotalCents: 4830 })
  assert.equal(mockInsuranceContracts.filter((item) => item.status === 'cancellation-scheduled').length, 1)
})

test('product filtering combines category and search query', () => {
  const results = filterInsuranceProducts(mockInsuranceProducts, 'travel', 'bagages')
  assert.deepEqual(results.map((item) => item.id), ['travel'])
  assert.deepEqual(filterInsuranceProducts(mockInsuranceProducts, 'all', 'mobilite').map((item) => item.id), ['travel'])
  assert.equal(filterInsuranceProducts(mockInsuranceProducts, 'banking', 'voyage').length, 0)
  assert.equal(filterInsuranceProducts(mockInsuranceProducts, 'all', 'aucune offre').length, 0)
})

test('formula and options use integer cents for the live quote', () => {
  const travel = mockInsuranceProducts.find((item) => item.id === 'travel')
  assert.ok(travel)
  assert.equal(calculateMonthlyPriceCents(travel, 'comfort', ['baggage', 'sports']), 2040)
  assert.equal(calculateMonthlyPriceCents(travel, 'unknown', []), null)
  assert.equal(calculateMonthlyPriceCents(travel, 'comfort', ['unknown']), null)
})

test('dynamic insurance forms reject missing details, past dates and invalid trip ranges', () => {
  const travel = mockInsuranceProducts.find((item) => item.id === 'travel')
  assert.ok(travel)
  const today = localDateInputValue()
  const tomorrow = new Date(`${today}T12:00:00`)
  tomorrow.setDate(tomorrow.getDate() + 1)
  const dayAfter = new Date(tomorrow)
  dayAfter.setDate(dayAfter.getDate() + 1)
  const toLocal = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  assert.ok(validateInsuranceDetails(travel, {}, today).destination)
  assert.equal(validateInsuranceDetails(travel, { destination: 'Europe', startDate: today, endDate: toLocal(tomorrow), insuredCount: '1', debitAccountId: 'courant' }, today).startDate, undefined)
  const errors = validateInsuranceDetails(travel, { destination: 'Europe', startDate: toLocal(dayAfter), endDate: toLocal(tomorrow), insuredCount: '1', debitAccountId: 'courant' }, today)
  assert.match(errors.endDate, /postérieure/)
  assert.match(validateInsuranceDetails(travel, { destination: 'Europe', startDate: '2026-02-30', endDate: '2026-03-01', insuredCount: '0', debitAccountId: 'wrong' }, today).insuredCount, /nombre entier/)
})

test('mock insurance service subscribes once, updates, schedules and restores a cancellation', async () => {
  const service = new MockInsuranceService({ delayMs: 0 })
  const request = { productId: 'travel', formulaId: 'comfort', optionIds: ['baggage'], details: { destination: 'Europe', debitAccountId: 'courant' }, requestKey: 'single-submit' }
  const first = await service.subscribe(request)
  const duplicate = await service.subscribe(request)
  assert.equal(first.id, duplicate.id)
  assert.equal((await service.getContracts()).filter((item) => item.id === first.id).length, 1)
  assert.equal(first.monthlyPriceCents, 1740)
  const updated = await service.updateContract(first.id, { formulaId: 'premium', optionIds: ['sports'] })
  assert.equal(updated.monthlyPriceCents, 2590)
  const scheduled = await service.cancelContract(first.id, { reason: 'Changement d’assureur', comment: 'Commentaire fictif' })
  assert.equal(scheduled.status, 'cancellation-scheduled')
  assert.equal(scheduled.cancellationReason, 'Changement d’assureur')
  assert.ok(scheduled.endDate)
  const restored = await service.reinstateContract(first.id)
  assert.equal(restored.status, 'active')
  assert.equal(restored.cancellationReason, undefined)
})

test('failed update leaves its contract unchanged, while a failed cancellation reports an error', async () => {
  const service = new MockInsuranceService({ delayMs: 0, failUpdate: true, failCancel: true })
  await assert.rejects(service.updateContract('contract-home-001', { formulaId: 'premium', optionIds: [] }), /temporairement indisponible/)
  assert.equal((await service.getContractById('contract-home-001')).monthlyPriceCents, 2240)
  await assert.rejects(service.cancelContract('contract-home-001', { reason: 'Autre' }), /temporairement indisponible/)
  assert.equal((await service.getContractById('contract-home-001')).status, 'active')
})

test('failed subscription does not create a partial contract', async () => {
  const service = new MockInsuranceService({ delayMs: 0, failSubscribe: true })
  const before = await service.getContracts()
  await assert.rejects(service.subscribe({ productId: 'home', formulaId: 'comfort', optionIds: [], details: {}, requestKey: 'retryable' }), /temporairement indisponible/)
  assert.equal((await service.getContracts()).length, before.length)
})
