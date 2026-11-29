import assert from 'node:assert/strict'
import { test } from 'node:test'
import { filterTransactions, formatCurrency, getConsolidatedBalance } from './utils/accountFormatters.ts'
import { mockAccounts } from './data/accounts.mock.ts'
import { parseAccountUICommand } from '../../generative/validation.ts'
import { MockAccountsService } from './services/accounts.service.ts'

test('the sample accounts total €16,521.15 without a hard-coded overview value', () => {
  const total = getConsolidatedBalance(mockAccounts.map((account) => account.balance))
  assert.equal(total, 16521.15)
  assert.match(formatCurrency(total), /16\s?521,15\s?€/)
})

test('transaction filters use transaction type and the current calendar month', () => {
  const transactions = [
    { id: 'in', accountId: 'a', label: 'Salaire', amount: 100, date: '2026-11-03T12:00:00.000Z', category: 'Revenus', type: 'income', status: 'completed' },
    { id: 'out', accountId: 'a', label: 'Courses', amount: -30, date: '2026-11-10T12:00:00.000Z', category: 'Alimentation', type: 'expense', status: 'completed' },
    { id: 'old', accountId: 'a', label: 'Facture', amount: -10, date: '2026-10-10T12:00:00.000Z', category: 'Logement', type: 'expense', status: 'completed' },
  ]
  const now = new Date('2026-11-22T12:00:00.000Z')
  assert.deepEqual(filterTransactions(transactions, 'income', now).map(({ id }) => id), ['in'])
  assert.deepEqual(filterTransactions(transactions, 'expense', now).map(({ id }) => id), ['out', 'old'])
  assert.deepEqual(filterTransactions(transactions, 'this-month', now).map(({ id }) => id), ['out', 'in'])
})

test('the GenUI boundary accepts only the registered component and known props', () => {
  assert.deepEqual(parseAccountUICommand({ type: 'account-consultation', props: { initialAccountId: 'livret-a', initialView: 'details' } }), {
    type: 'account-consultation', props: { initialAccountId: 'livret-a', initialView: 'details' },
  })
  assert.equal(parseAccountUICommand({ type: 'account-consultation', props: { initialView: 'raw-html' } }), null)
  assert.equal(parseAccountUICommand({ type: 'unknown-widget', props: {} }), null)
  assert.equal(parseAccountUICommand({ type: 'account-consultation', props: { dangerouslySetInnerHTML: '<script />' } }), null)
})

test('the mock service supports delayed demo data, empty transactions, and recoverable errors', async () => {
  const service = new MockAccountsService({ delayMs: 1 })
  assert.equal((await service.getAccounts()).length, 3)
  assert.equal((await service.getAccountById('courant'))?.name, 'Compte Courant')
  assert.equal((await service.getAccountById('livret-a'))?.name, 'Livret A')

  const emptyService = new MockAccountsService({ delayMs: 1, emptyTransactions: true })
  assert.deepEqual(await emptyService.getTransactions('compte-courant'), [])

  const failingService = new MockAccountsService({ delayMs: 1, failTransactions: true })
  await assert.rejects(failingService.getTransactions('compte-courant'), /opérations ne sont pas disponibles/)
})
