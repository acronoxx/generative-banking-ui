import type { ComponentType } from 'react'
import { AccountConsultation } from '../features/accounts'
import type { AccountConsultationProps } from '../features/accounts/types'
import { BankTransfer } from '../features/transfers'
import type { BankTransferProps } from '../features/transfers/types'
import { BeneficiaryManagement } from '../features/beneficiaries'
import type { BeneficiaryManagementProps } from '../features/beneficiaries/BeneficiaryManagement'
import { CardManagement } from '../features/cards'
import type { CardManagementProps } from '../features/cards'
import { InsuranceManagement } from '../features/insurance'
import type { InsuranceManagementProps } from '../features/insurance'
import { AdvisorManagement } from '../features/advisor'
import type { AdvisorManagementProps } from '../features/advisor'

export const componentRegistry = {
  'account-consultation': AccountConsultation,
  'bank-transfer': BankTransfer,
  'beneficiary-management': BeneficiaryManagement,
  'card-management': CardManagement,
  'insurance-management': InsuranceManagement,
  'advisor-management': AdvisorManagement,
} satisfies {
  'account-consultation': ComponentType<AccountConsultationProps>
  'bank-transfer': ComponentType<BankTransferProps>
  'beneficiary-management': ComponentType<BeneficiaryManagementProps>
  'card-management': ComponentType<CardManagementProps>
  'insurance-management': ComponentType<InsuranceManagementProps>
  'advisor-management': ComponentType<AdvisorManagementProps>
}

export type RegisteredComponentName = keyof typeof componentRegistry
