export type InsuranceCategory = 'home' | 'travel' | 'banking' | 'daily-life'
export type InsuranceContractStatus = 'active' | 'cancellation-scheduled' | 'terminated'
export type InsuranceView = 'dashboard' | 'catalog' | 'product' | 'subscription' | 'contract' | 'modification' | 'cancellation'
export type InsuranceInitialView = 'catalog' | 'contracts'
export interface InsuranceManagementUICommand {
  type: 'insurance-management'
  props?: { initialView?: InsuranceInitialView }
}
export type SubscriptionStep = 1 | 2 | 3 | 4

export interface InsuranceFormula {
  id: string
  name: string
  monthlyPriceCents: number
  summary: string
  guarantees: string[]
}

export interface InsuranceOption {
  id: string
  name: string
  description: string
  monthlyPriceCents: number
}

export interface InsuranceField {
  id: string
  label: string
  type: 'text' | 'date' | 'number' | 'select'
  required?: boolean
  placeholder?: string
  options?: string[]
}

export interface InsuranceProduct {
  id: string
  name: string
  category: InsuranceCategory
  icon: 'home' | 'travel' | 'banking' | 'life'
  description: string
  features: string[]
  guarantees: string[]
  exclusions: string[]
  deductibles: string[]
  formulas: InsuranceFormula[]
  options: InsuranceOption[]
  fields: InsuranceField[]
}

export interface InsuranceContract {
  id: string
  reference: string
  productId: string
  formulaId: string
  optionIds: string[]
  monthlyPriceCents: number
  status: InsuranceContractStatus
  effectiveDate: string
  nextPaymentDate: string
  endDate?: string
  details: Record<string, string>
  cancellationReason?: string
  cancellationComment?: string
}

export interface InsuranceSubscriptionRequest {
  productId: string
  formulaId: string
  optionIds: string[]
  details: Record<string, string>
  requestKey?: string
}

export interface InsuranceUpdateRequest {
  formulaId: string
  optionIds: string[]
}

export interface InsuranceCancellationRequest {
  reason: string
  comment?: string
}

export interface InsuranceService {
  getProducts(): Promise<InsuranceProduct[]>
  getContracts(): Promise<InsuranceContract[]>
  getContractById(id: string): Promise<InsuranceContract>
  subscribe(request: InsuranceSubscriptionRequest): Promise<InsuranceContract>
  updateContract(id: string, request: InsuranceUpdateRequest): Promise<InsuranceContract>
  cancelContract(id: string, request: InsuranceCancellationRequest): Promise<InsuranceContract>
  reinstateContract(id: string): Promise<InsuranceContract>
}
