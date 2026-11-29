import type { Beneficiary } from '../transfers/types'

export type ManagedBeneficiary = Beneficiary
export type BeneficiaryInput = Omit<Beneficiary, 'id' | 'kind' | 'targetAccountId'>
export type BeneficiaryView = 'overview' | 'details' | 'add' | 'edit'

export interface BeneficiaryManagementUICommand {
  type: 'beneficiary-management'
  props?: {
    initialBeneficiaryId?: string
  }
}

