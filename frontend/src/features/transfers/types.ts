import type { Account } from '../accounts/types'
import type { AccountsService } from '../accounts/types'

export type TransferType = 'instant' | 'standard' | 'scheduled'
export type TransferStep = 'form' | 'review' | 'confirmation' | 'result' | 'error'
export type TransferResultStatus = 'simulated-success' | 'scheduled' | 'failed' | 'cancelled'

export interface Beneficiary {
  id: string
  fullName: string
  bankName: string
  iban: string
  nickname?: string
  createdAt?: string
  bic?: string
  kind?: 'external' | 'internal'
  targetAccountId?: string
  isTemporary?: boolean
}

export interface TransferDraft {
  sourceAccountId: string
  beneficiaryId: string
  amountCents: number
  reason: string
  transferType: TransferType
  scheduledDate: string
}

export interface TransferRules {
  eligibleForExternalTransfers: boolean
  eligibleForInternalTransfers: boolean
  maximumTransferCents: number
  instantFeeCents: number
  standardFeeCents: number
  scheduledFeeCents: number
}

export interface TransferValidationResult {
  valid: boolean
  errors: string[]
  feeCents: number
  debitCents: number
  availableCents: number
  remainingBalanceCents: number
  maximumAmountCents: number
}

export interface ConfirmedTransferRequest {
  draft: TransferDraft
  operationId: string
  confirmationCode: string
}

export interface TransferResult {
  operationId: string
  reference: string
  status: TransferResultStatus
  sourceAccountId: string
  sourceAccountName: string
  destinationAccountId?: string
  destinationAccountName?: string
  destinationBalanceAfterCents?: number
  beneficiary: Beneficiary
  amountCents: number
  feeCents: number
  balanceAfterCents: number
  transferType: TransferType
  reason: string
  executionDate: string
  createdAt: string
  message: string
}

export interface TransfersService {
  getBeneficiaries(): Promise<Beneficiary[]>
  addBeneficiary(input: Pick<Beneficiary, 'fullName' | 'iban'>): Promise<Beneficiary>
  getTransferRules(sourceAccountId: string): Promise<TransferRules | null>
  validateTransfer(draft: TransferDraft): Promise<TransferValidationResult>
  verifyDemoCode(code: string): Promise<boolean>
  simulateTransfer(request: ConfirmedTransferRequest): Promise<TransferResult>
  cancelTransfer(draft: TransferDraft, operationId: string): Promise<TransferResult>
}

export interface BeneficiaryManagementService {
  getBeneficiaries(): Promise<Beneficiary[]>
  getBeneficiaryById(id: string): Promise<Beneficiary>
  addManagedBeneficiary(input: Omit<Beneficiary, 'id' | 'kind' | 'targetAccountId'>): Promise<Beneficiary>
  updateBeneficiary(id: string, input: Omit<Beneficiary, 'id' | 'kind' | 'targetAccountId'>): Promise<Beneficiary>
  deleteBeneficiary(id: string): Promise<void>
}

export interface BankTransferUICommand {
  type: 'bank-transfer'
  props?: {
    sourceAccountId?: string
    beneficiaryId?: string
    amount?: number
    reason?: string
    transferType?: TransferType
    scheduledDate?: string
  }
}

export interface BankTransferProps {
  sourceAccountId?: string
  beneficiaryId?: string
  amount?: number
  reason?: string
  transferType?: TransferType
  scheduledDate?: string
  onBack?: () => void
  onTransferComplete?: (result: TransferResult) => void
  accounts?: Account[]
  accountsService?: AccountsService
  service?: TransfersService
}
