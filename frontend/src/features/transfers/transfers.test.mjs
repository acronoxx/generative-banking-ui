import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MockAccountsService } from '../accounts/services/accounts.service.ts'
import { resetMockBankingStore, readMockAccounts, readMockTransactions } from '../accounts/data/mockBankingStore.ts'
import { MockTransfersService } from './services/transfers.service.ts'
import { amountCommandToCents, createInitialTransferState, isValidFutureLocalDate, isValidIban, localDateInputValue, normalizeIban, parseAmountToCents, shouldShowRemainingBalance, tomorrowLocalDateInputValue } from './utils/transferValidation.ts'
import { parseGenerativeUICommand } from '../../generative/validation.ts'

const createDraft = (overrides = {}) => ({
  sourceAccountId: 'courant', beneficiaryId: 'paul', amountCents: 12000,
  reason: 'Loyer', transferType: 'standard', scheduledDate: '', ...overrides,
})

test('the bank-transfer command starts with a genuinely empty form and neutral defaults', () => {
  const state = createInitialTransferState({})
  assert.deepEqual(state, {
    draft: { sourceAccountId: '', beneficiaryId: '', amountCents: 0, reason: '', transferType: 'standard', scheduledDate: '' },
    amountInput: '',
  })
})

test('partial GenUI prefill only sets properties actually provided', () => {
  const state = createInitialTransferState({ beneficiaryId: 'marie', amount: 200, reason: 'Cadeau' })
  assert.deepEqual(state, {
    draft: { sourceAccountId: '', beneficiaryId: 'marie', amountCents: 20000, reason: 'Cadeau', transferType: 'standard', scheduledDate: '' },
    amountInput: '200',
  })
})

test('full GenUI prefill maps each valid property without replacing it with defaults', () => {
  const state = createInitialTransferState({
    sourceAccountId: 'courant', beneficiaryId: 'paul', amount: 120.5,
    reason: 'Loyer', transferType: 'scheduled', scheduledDate: '2026-12-01',
  })
  assert.deepEqual(state, {
    draft: { sourceAccountId: 'courant', beneficiaryId: 'paul', amountCents: 12050, reason: 'Loyer', transferType: 'scheduled', scheduledDate: '2026-12-01' },
    amountInput: '120.5',
  })
})

test('the summary only estimates a remaining balance when account and amount are valid', () => {
  assert.equal(shouldShowRemainingBalance(false, 12000, false), false)
  assert.equal(shouldShowRemainingBalance(true, 0, false), false)
  assert.equal(shouldShowRemainingBalance(true, 12000, true), false)
  assert.equal(shouldShowRemainingBalance(true, 12000, false), true)
})

test('IBAN validation normalizes input and checks its checksum', () => {
  assert.equal(normalizeIban('fr14 2004 1010 0505 0001 3m02 606'), 'FR1420041010050500013M02606')
  assert.equal(isValidIban('FR14 2004 1010 0505 0001 3M02 606'), true)
  assert.equal(isValidIban('FR14 2004 1010 0505 0001 3M02 607'), false)
  assert.equal(isValidIban('not-an-iban'), false)
})

test('mock beneficiary creation is temporary and refuses duplicate IBANs', async () => {
  const service = new MockTransfersService({ delayMs: 0 }, new MockAccountsService({ delayMs: 0 }))
  const bban = '20041010050500013M02607'
  const rearranged = `${bban}FR00`
  let remainder = 0
  for (const character of rearranged) {
    const expanded = character >= 'A' && character <= 'Z' ? String(character.charCodeAt(0) - 55) : character
    for (const digit of expanded) remainder = (remainder * 10 + Number(digit)) % 97
  }
  const iban = `FR${String(98 - remainder).padStart(2, '0')}${bban}`
  const added = await service.addBeneficiary({ fullName: '  Alex   Test ', iban: ` ${iban.slice(0, 4)} ${iban.slice(4)} ` })
  assert.equal(added.fullName, 'Alex Test')
  assert.equal(added.isTemporary, true)
  assert.ok((await service.getBeneficiaries()).some((beneficiary) => beneficiary.id === added.id))
  await assert.rejects(service.addBeneficiary({ fullName: 'Duplicate', iban }), /existe déjà/)
})

test('amount parsing uses integer cents and rejects invalid precision and sign', () => {
  assert.equal(parseAmountToCents('120,05'), 12005)
  assert.equal(parseAmountToCents('1 000.5'), 100050)
  assert.equal(parseAmountToCents('1,005'), null)
  assert.equal(parseAmountToCents('-1'), null)
  assert.equal(amountCommandToCents(12.34), 1234)
  assert.equal(amountCommandToCents(12.345), null)
})

test('scheduled dates are parsed as local calendar dates and must be in the future', () => {
  const today = new Date(2026, 10, 22, 18)
  assert.equal(isValidFutureLocalDate('2026-11-23', today), true)
  assert.equal(isValidFutureLocalDate('2026-11-22', today), false)
  assert.equal(isValidFutureLocalDate('2026-02-30', today), false)
  assert.equal(localDateInputValue(today), '2026-11-22')
  assert.equal(tomorrowLocalDateInputValue(today), '2026-11-23')
})

test('GenUI transfer commands accept valid prefill and reject unknown IDs, values, and dates', () => {
  const valid = parseGenerativeUICommand({
    type: 'bank-transfer', props: { sourceAccountId: 'courant', beneficiaryId: 'paul', amount: 120, reason: 'Loyer', transferType: 'instant' },
  })
  assert.equal(valid?.type, 'bank-transfer')
  assert.equal(parseGenerativeUICommand({ type: 'bank-transfer', props: { sourceAccountId: 'account-from-agent' } }), null)
  assert.equal(parseGenerativeUICommand({ type: 'bank-transfer', props: { beneficiaryId: 'unknown' } }), null)
  assert.equal(parseGenerativeUICommand({ type: 'bank-transfer', props: { transferType: 'unknown' } }), null)
  assert.equal(parseGenerativeUICommand({ type: 'bank-transfer', props: { transferType: 'scheduled', scheduledDate: '2000-01-01' } }), null)
  assert.equal(parseGenerativeUICommand({ type: 'bank-transfer', props: { transferType: 'scheduled' } })?.type, 'bank-transfer')
})

test('mock validation rejects Livret A and over-balance transfers', async () => {
  resetMockBankingStore()
  const service = new MockTransfersService({ delayMs: 0 }, new MockAccountsService({ delayMs: 0 }))
  const livret = await service.validateTransfer(createDraft({ sourceAccountId: 'livret-a' }))
  assert.equal(livret.valid, false)
  assert.ok(livret.errors.some((error) => error.includes('éligible')))
  const overBalance = await service.validateTransfer(createDraft({ amountCents: 245100, transferType: 'instant' }))
  assert.equal(overBalance.valid, false)
  assert.ok(overBalance.errors.some((error) => error.includes('solde')))
})

test('incomplete drafts return understandable required-field errors instead of advancing', async () => {
  const service = new MockTransfersService({ delayMs: 0 }, new MockAccountsService({ delayMs: 0 }))
  const validation = await service.validateTransfer(createDraft({ sourceAccountId: '', beneficiaryId: '', amountCents: 0 }))
  assert.equal(validation.valid, false)
  assert.ok(validation.errors.some((error) => error.includes('compte débiteur')))
  assert.ok(validation.errors.some((error) => error.includes('bénéficiaire')))
  assert.ok(validation.errors.some((error) => error.includes('supérieur à zéro')))
})

test('explicit simulated confirmation updates the shared account store once', async () => {
  resetMockBankingStore()
  const accountsService = new MockAccountsService({ delayMs: 0 })
  const service = new MockTransfersService({ delayMs: 0 }, accountsService)
  const before = readMockAccounts().find((account) => account.id === 'courant')
  assert.equal(await service.verifyDemoCode('246810'), true)
  assert.equal(await service.verifyDemoCode('111111'), false)

  const request = { draft: createDraft(), operationId: 'operation-test-001' }
  const confirmedRequest = { ...request, confirmationCode: '246810' }
  const [first, second] = await Promise.all([service.simulateTransfer(confirmedRequest), service.simulateTransfer(confirmedRequest)])
  assert.equal(first.status, 'simulated-success')
  assert.equal(second.reference, first.reference)
  assert.equal(first.balanceAfterCents, Math.round((before?.balance ?? 0) * 100) - 12000)
  assert.equal((await accountsService.getAccountById('courant'))?.balance, 2330.75)
  assert.equal(readMockTransactions('courant')[0]?.label, 'Virement vers Paul Martin')
  await assert.rejects(service.simulateTransfer({ ...request, operationId: 'wrong-code-001', confirmationCode: '000000' }), /Code de démonstration incorrect/)
  assert.equal((await accountsService.getAccountById('courant'))?.balance, 2330.75)
})

test('scheduled transfer result remains pending and does not debit the account', async () => {
  resetMockBankingStore()
  const accountsService = new MockAccountsService({ delayMs: 0 })
  const service = new MockTransfersService({ delayMs: 0 }, accountsService)
  const result = await service.simulateTransfer({
    draft: createDraft({ transferType: 'scheduled', scheduledDate: tomorrowLocalDateInputValue() }),
    operationId: 'scheduled-test-001',
    confirmationCode: '246810',
  })
  assert.equal(result.status, 'scheduled')
  assert.match(result.message, /Aucun solde n’a été débité/)
  assert.equal((await accountsService.getAccountById('courant'))?.balance, 2450.75)
  assert.equal(readMockTransactions('courant')[0]?.status, 'pending')
})

test('internal transfers debit the source and credit the selected account in the shared store', async () => {
  resetMockBankingStore()
  const accountsService = new MockAccountsService({ delayMs: 0 })
  const service = new MockTransfersService({ delayMs: 0 }, accountsService)
  const result = await service.simulateTransfer({
    draft: createDraft({ beneficiaryId: 'internal-epargne', amountCents: 25000 }),
    operationId: 'internal-transfer-001',
    confirmationCode: '246810',
  })
  assert.equal(result.status, 'simulated-success')
  assert.equal(result.destinationAccountName, 'Compte Épargne')
  assert.equal((await accountsService.getAccountById('courant'))?.balance, 2200.75)
  assert.equal((await accountsService.getAccountById('epargne'))?.balance, 9000)
  assert.equal(readMockTransactions('epargne')[0]?.type, 'income')
})

test('mock execution failures are explicit and do not change account balances', async () => {
  resetMockBankingStore()
  const service = new MockTransfersService({ delayMs: 0, failExecution: true }, new MockAccountsService({ delayMs: 0 }))
  const result = await service.simulateTransfer({ draft: createDraft(), operationId: 'failure-test-001', confirmationCode: '246810' })
  assert.equal(result.status, 'failed')
  assert.equal(readMockAccounts().find((account) => account.id === 'courant')?.balance, 2450.75)
})

test('concurrent transfers from one account cannot overdraw the shared mock balance', async () => {
  resetMockBankingStore()
  const service = new MockTransfersService({ delayMs: 0 }, new MockAccountsService({ delayMs: 0 }))
  const [first, second] = await Promise.all([
    service.simulateTransfer({ draft: createDraft({ amountCents: 200000 }), operationId: 'parallel-one-001', confirmationCode: '246810' }),
    service.simulateTransfer({ draft: createDraft({ amountCents: 200000 }), operationId: 'parallel-two-002', confirmationCode: '246810' }),
  ])
  assert.equal(first.status, 'simulated-success')
  assert.equal(second.status, 'failed')
  assert.equal(readMockAccounts().find((account) => account.id === 'courant')?.balance, 450.75)
})
