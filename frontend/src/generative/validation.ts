import type { GenerativeUICommand } from './types'
import type { AccountUICommand } from '../features/accounts/types'
import { mockAccounts } from '../features/accounts/data/accounts.mock.ts'
import { mockBeneficiaries } from '../features/transfers/data/transfers.mock.ts'
import { initialMockCards } from '../features/cards/data/cards.mock.ts'
import type { BankTransferUICommand, TransferType } from '../features/transfers/types'
import type { BeneficiaryManagementUICommand } from '../features/beneficiaries/types'
import type { CardManagementUICommand } from '../features/cards/types'
import type { InsuranceManagementUICommand, InsuranceInitialView } from '../features/insurance/types'
import type { AdvisorInitialView, AdvisorUICommand } from '../features/advisor/types'
import { amountCommandToCents, isValidFutureLocalDate } from '../features/transfers/utils/transferValidation.ts'

export function parseAccountUICommand(value: unknown): AccountUICommand | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const candidate = value as Record<string, unknown>
  if (candidate.type !== 'account-consultation') return null
  if (candidate.props === undefined) return { type: 'account-consultation' }
  if (!candidate.props || typeof candidate.props !== 'object' || Array.isArray(candidate.props)) return null

  const props = candidate.props as Record<string, unknown>
  const allowedKeys = new Set(['initialAccountId', 'initialView'])
  if (Object.keys(props).some((key) => !allowedKeys.has(key))) return null
  if (props.initialAccountId !== undefined && (typeof props.initialAccountId !== 'string' || props.initialAccountId.length > 80)) return null
  if (props.initialView !== undefined && props.initialView !== 'overview' && props.initialView !== 'details') return null

  return {
    type: 'account-consultation',
    props: {
      ...(typeof props.initialAccountId === 'string' ? { initialAccountId: props.initialAccountId } : {}),
      ...(props.initialView === 'overview' || props.initialView === 'details' ? { initialView: props.initialView } : {}),
    },
  }
}

const accountIds = new Set(mockAccounts.map((account) => account.id))
const beneficiaryIds = new Set([
  ...mockBeneficiaries.map((beneficiary) => beneficiary.id),
  ...mockAccounts.map((account) => `internal-${account.id}`),
])
const transferTypes = new Set<TransferType>(['instant', 'standard', 'scheduled'])

export function parseBankTransferUICommand(value: unknown): BankTransferUICommand | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const candidate = value as Record<string, unknown>
  if (candidate.type !== 'bank-transfer') return null
  if (candidate.props === undefined) return { type: 'bank-transfer' }
  if (!candidate.props || typeof candidate.props !== 'object' || Array.isArray(candidate.props)) return null
  const props = candidate.props as Record<string, unknown>
  const allowed = new Set(['sourceAccountId', 'beneficiaryId', 'amount', 'reason', 'transferType', 'scheduledDate'])
  if (Object.keys(props).some((key) => !allowed.has(key))) return null
  if (props.sourceAccountId !== undefined && (typeof props.sourceAccountId !== 'string' || !accountIds.has(props.sourceAccountId))) return null
  if (props.beneficiaryId !== undefined && (typeof props.beneficiaryId !== 'string' || !beneficiaryIds.has(props.beneficiaryId))) return null
  if (props.amount !== undefined && (typeof props.amount !== 'number' || amountCommandToCents(props.amount) === null)) return null
  if (props.reason !== undefined && (typeof props.reason !== 'string' || props.reason.length > 140)) return null
  if (props.transferType !== undefined && (typeof props.transferType !== 'string' || !transferTypes.has(props.transferType as TransferType))) return null
  if (props.scheduledDate !== undefined && typeof props.scheduledDate !== 'string') return null
  const type = props.transferType as TransferType | undefined
  if (type === 'scheduled' && props.scheduledDate !== undefined && !isValidFutureLocalDate(props.scheduledDate)) return null
  if (type !== 'scheduled' && props.scheduledDate) return null

  return {
    type: 'bank-transfer',
    props: {
      ...(typeof props.sourceAccountId === 'string' ? { sourceAccountId: props.sourceAccountId } : {}),
      ...(typeof props.beneficiaryId === 'string' ? { beneficiaryId: props.beneficiaryId } : {}),
      ...(typeof props.amount === 'number' ? { amount: props.amount } : {}),
      ...(typeof props.reason === 'string' ? { reason: props.reason } : {}),
      ...(type && transferTypes.has(type) ? { transferType: type } : {}),
      ...(typeof props.scheduledDate === 'string' ? { scheduledDate: props.scheduledDate } : {}),
    },
  }
}

export function parseBeneficiaryManagementUICommand(value: unknown): BeneficiaryManagementUICommand | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const candidate = value as Record<string, unknown>
  if (candidate.type !== 'beneficiary-management') return null
  if (candidate.props === undefined) return { type: 'beneficiary-management' }
  if (!candidate.props || typeof candidate.props !== 'object' || Array.isArray(candidate.props)) return null
  const props = candidate.props as Record<string, unknown>
  if (Object.keys(props).some((key) => key !== 'initialBeneficiaryId')) return null
  if (props.initialBeneficiaryId !== undefined && (typeof props.initialBeneficiaryId !== 'string' || props.initialBeneficiaryId.length > 80)) return null
  return {
    type: 'beneficiary-management',
    props: typeof props.initialBeneficiaryId === 'string' ? { initialBeneficiaryId: props.initialBeneficiaryId } : {},
  }
}

export function parseCardManagementUICommand(value: unknown): CardManagementUICommand | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const candidate = value as Record<string, unknown>
  if (candidate.type !== 'card-management') return null
  if (Object.keys(candidate).some((key) => key !== 'type' && key !== 'props')) return null
  if (candidate.props === undefined) return { type: 'card-management' }
  if (!candidate.props || typeof candidate.props !== 'object' || Array.isArray(candidate.props)) return null
  const props = candidate.props as Record<string, unknown>
  if (Object.keys(props).some((key) => key !== 'initialCardId' && key !== 'initialView')) return null
  if (props.initialCardId !== undefined && !initialMockCards.some((card) => card.id === props.initialCardId)) return null
  if (props.initialView !== undefined && !['overview', 'details', 'limits', 'block'].includes(props.initialView as string)) return null
  const initialCardId = props.initialCardId as string | undefined
  const initialView = props.initialView as NonNullable<CardManagementUICommand['props']>['initialView']
  return { type: 'card-management', ...(initialCardId || initialView ? { props: {
    ...(initialCardId ? { initialCardId } : {}), ...(initialView ? { initialView } : {}),
  } } : {}) }
}

export function parseInsuranceManagementUICommand(value: unknown): InsuranceManagementUICommand | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const candidate = value as Record<string, unknown>
  if (candidate.type !== 'insurance-management') return null
  if (Object.keys(candidate).some((key) => key !== 'type' && key !== 'props')) return null
  if (candidate.props === undefined) return { type: 'insurance-management' }
  if (!candidate.props || typeof candidate.props !== 'object' || Array.isArray(candidate.props)) return null
  const props = candidate.props as Record<string, unknown>
  if (Object.keys(props).some((key) => key !== 'initialView')) return null
  if (props.initialView !== undefined && props.initialView !== 'catalog' && props.initialView !== 'contracts') return null
  const initialView = props.initialView as InsuranceInitialView | undefined
  return { type: 'insurance-management', ...(initialView ? { props: { initialView } } : {}) }
}

const advisorInitialViews = new Set<AdvisorInitialView>(['overview', 'booking', 'messages', 'contact', 'appointments'])

export function parseAdvisorManagementUICommand(value: unknown): AdvisorUICommand | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const candidate = value as Record<string, unknown>
  if (candidate.type !== 'advisor-management' || Object.keys(candidate).some((key) => key !== 'type' && key !== 'props')) return null
  if (candidate.props === undefined) return { type: 'advisor-management' }
  if (!candidate.props || typeof candidate.props !== 'object' || Array.isArray(candidate.props)) return null
  const props = candidate.props as Record<string, unknown>
  if (Object.keys(props).some((key) => key !== 'initialView')) return null
  if (props.initialView !== undefined && (typeof props.initialView !== 'string' || !advisorInitialViews.has(props.initialView as AdvisorInitialView))) return null
  const initialView = props.initialView as AdvisorInitialView | undefined
  return { type: 'advisor-management', ...(initialView ? { props: { initialView } } : {}) }
}

export function parseGenerativeUICommand(value: unknown): GenerativeUICommand | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const type = (value as Record<string, unknown>).type
  if (type === 'bank-transfer') return parseBankTransferUICommand(value)
  if (type === 'beneficiary-management') return parseBeneficiaryManagementUICommand(value)
  if (type === 'card-management') return parseCardManagementUICommand(value)
  if (type === 'insurance-management') return parseInsuranceManagementUICommand(value)
  if (type === 'advisor-management') return parseAdvisorManagementUICommand(value)
  return parseAccountUICommand(value)
}
