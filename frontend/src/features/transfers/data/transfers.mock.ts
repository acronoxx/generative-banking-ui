import type { Beneficiary, TransferRules } from '../types'

export const mockBeneficiaries: Beneficiary[] = [
  { id: 'paul', fullName: 'Paul Martin', bankName: 'Banque Populaire', iban: 'FR1420041010050500013M02606', nickname: 'Loyer & charges' },
  { id: 'marie', fullName: 'Marie Dupont', bankName: 'BNP Paribas', iban: 'FR7630006000011234567890189', nickname: 'Colocation & courses' },
  { id: 'sophie', fullName: 'Sophie Bernard', bankName: 'Crédit Agricole', iban: 'FR7630004000031234567890143', nickname: 'Cousins & Famille' },
]

export const mockTransferRulesByAccount: Record<string, TransferRules> = {
  courant: { eligibleForExternalTransfers: true, eligibleForInternalTransfers: true, maximumTransferCents: 500_000, instantFeeCents: 50, standardFeeCents: 0, scheduledFeeCents: 0 },
  epargne: { eligibleForExternalTransfers: true, eligibleForInternalTransfers: true, maximumTransferCents: 200_000, instantFeeCents: 50, standardFeeCents: 0, scheduledFeeCents: 0 },
  'livret-a': { eligibleForExternalTransfers: false, eligibleForInternalTransfers: true, maximumTransferCents: 100_000, instantFeeCents: 0, standardFeeCents: 0, scheduledFeeCents: 0 },
}

export const mockTransferSettings = {
  confirmationCode: '246810',
  delayMs: 300,
}
