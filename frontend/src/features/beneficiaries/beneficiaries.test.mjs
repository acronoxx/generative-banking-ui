import test from 'node:test'
import assert from 'node:assert/strict'
import { MockBeneficiariesService, MockTransfersService } from '../transfers/services/transfers.service.ts'
import { maskIban, normalizeSearch } from './utils.ts'
import { parseGenerativeUICommand } from '../../generative/validation.ts'

function validFrenchIban(bban = '12345678901234567890123') {
  const base = `${bban}FR00`
  let remainder = 0
  for (const character of base) {
    const expanded = /[A-Z]/.test(character) ? String(character.charCodeAt(0) - 55) : character
    for (const digit of expanded) remainder = (remainder * 10 + Number(digit)) % 97
  }
  return `FR${String(98 - remainder).padStart(2, '0')}${bban}`
}

test('shared beneficiary mock exposes the three transfer recipients with existing IDs', async () => {
  const service = new MockBeneficiariesService(new MockTransfersService({ delayMs: 0 }))
  const beneficiaries = await service.getBeneficiaries()
  assert.deepEqual(beneficiaries.map(({ id }) => id), ['paul', 'marie', 'sophie'])
  assert.equal(beneficiaries[0].nickname, 'Loyer & charges')
})

test('beneficiary search normalization ignores accents and IBAN masking only shows the suffix', () => {
  assert.equal(normalizeSearch('Crédit Agricole'), 'credit agricole')
  assert.equal(maskIban('FR7630006000011234567890189'), 'FR76 •••• •••• 0189')
})

test('GenUI accepts beneficiary management and its optional initial beneficiary, while rejecting unknown props', () => {
  assert.deepEqual(parseGenerativeUICommand({ type: 'beneficiary-management' }), { type: 'beneficiary-management' })
  assert.deepEqual(parseGenerativeUICommand({ type: 'beneficiary-management', props: { initialBeneficiaryId: 'paul' } }), {
    type: 'beneficiary-management', props: { initialBeneficiaryId: 'paul' },
  })
  assert.equal(parseGenerativeUICommand({ type: 'beneficiary-management', props: { unsupported: true } }), null)
  assert.equal(parseGenerativeUICommand({ type: 'beneficiary-management', props: { initialBeneficiaryId: 42 } }), null)
})

test('managed beneficiary create, update and delete are reflected by transfers source', async () => {
  const transfers = new MockTransfersService({ delayMs: 0 })
  const management = new MockBeneficiariesService(transfers)
  const iban = validFrenchIban()
  const created = await management.addManagedBeneficiary({ fullName: 'Alex Martin', bankName: 'BNP Paribas', iban, nickname: 'Famille' })
  assert.ok((await transfers.getBeneficiaries()).some(({ id }) => id === created.id))
  const updated = await management.updateBeneficiary(created.id, { ...created, fullName: 'Alex Dupont', bankName: 'Banque Populaire', iban, nickname: 'Maison' })
  assert.equal((await transfers.getBeneficiaries()).find(({ id }) => id === created.id).fullName, 'Alex Dupont')
  assert.equal(updated.nickname, 'Maison')
  await management.deleteBeneficiary(created.id)
  assert.equal((await transfers.getBeneficiaries()).some(({ id }) => id === created.id), false)
})

test('managed beneficiary mock rejects invalid and duplicate IBANs, and supports service errors', async () => {
  const transfers = new MockTransfersService({ delayMs: 0 })
  const service = new MockBeneficiariesService(transfers)
  const input = { fullName: 'Test', bankName: 'Banque Populaire', iban: validFrenchIban() }
  await assert.rejects(service.addManagedBeneficiary({ ...input, iban: 'FR123' }), /invalide/)
  await service.addManagedBeneficiary(input)
  await assert.rejects(service.addManagedBeneficiary(input), /déjà enregistré/)
  const failed = new MockBeneficiariesService(new MockTransfersService({ delayMs: 0, failBeneficiaryOperations: true }))
  await assert.rejects(failed.getBeneficiaries(), /temporairement indisponible/)
})
