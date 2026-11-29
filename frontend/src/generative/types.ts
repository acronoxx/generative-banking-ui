import type { AccountUICommand } from '../features/accounts/types'
import type { BankTransferUICommand } from '../features/transfers/types'
import type { BeneficiaryManagementUICommand } from '../features/beneficiaries/types'
import type { CardManagementUICommand } from '../features/cards/types'
import type { InsuranceManagementUICommand } from '../features/insurance/types'
import type { AdvisorUICommand } from '../features/advisor/types'

export type GenerativeUICommand = AccountUICommand | BankTransferUICommand | BeneficiaryManagementUICommand | CardManagementUICommand | InsuranceManagementUICommand | AdvisorUICommand
