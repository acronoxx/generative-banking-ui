import { mockInsuranceContracts, mockInsuranceProducts } from '../data/insurance.mock.ts'
import { calculateMonthlyPriceCents, localDateInputValue, addDays } from '../utils/insuranceCalculations.ts'
import type { InsuranceCancellationRequest, InsuranceContract, InsuranceProduct, InsuranceService, InsuranceSubscriptionRequest, InsuranceUpdateRequest } from '../types.ts'

export interface MockInsuranceServiceOptions {
  delayMs?: number
  failSubscribe?: boolean
  failUpdate?: boolean
  failCancel?: boolean
}

const clone = <T,>(value: T): T => structuredClone(value)

export class MockInsuranceService implements InsuranceService {
  private contracts = clone(mockInsuranceContracts)
  private readonly options: MockInsuranceServiceOptions
  private readonly idempotentRequests = new Map<string, InsuranceContract>()
  private nextId = 1

  constructor(options: MockInsuranceServiceOptions = {}) { this.options = options }

  reset() {
    this.contracts = clone(mockInsuranceContracts)
    this.idempotentRequests.clear()
    this.nextId = 1
  }

  private async wait(operation: 'read' | 'subscribe' | 'update' | 'cancel' = 'read') {
    await new Promise<void>((resolve) => setTimeout(resolve, this.options.delayMs ?? 180))
    if ((operation === 'subscribe' && this.options.failSubscribe) || (operation === 'update' && this.options.failUpdate) || (operation === 'cancel' && this.options.failCancel)) {
      throw new Error('Le service est temporairement indisponible. Aucune modification n’a été enregistrée.')
    }
  }

  private normalizeExpiredCancellations() {
    const today = localDateInputValue()
    this.contracts = this.contracts.map((contract) => contract.status === 'cancellation-scheduled' && contract.endDate && contract.endDate < today ? { ...contract, status: 'terminated' } : contract)
  }

  async getProducts(): Promise<InsuranceProduct[]> {
    await this.wait()
    return clone(mockInsuranceProducts)
  }

  async getContracts(): Promise<InsuranceContract[]> {
    await this.wait()
    this.normalizeExpiredCancellations()
    return clone(this.contracts)
  }

  async getContractById(id: string): Promise<InsuranceContract> {
    await this.wait()
    this.normalizeExpiredCancellations()
    const contract = this.contracts.find((item) => item.id === id)
    if (!contract) throw new Error('Contrat introuvable.')
    return clone(contract)
  }

  async subscribe(request: InsuranceSubscriptionRequest): Promise<InsuranceContract> {
    await this.wait('subscribe')
    if (request.requestKey) {
      const previous = this.idempotentRequests.get(request.requestKey)
      if (previous) return clone(previous)
    }
    const product = mockInsuranceProducts.find((item) => item.id === request.productId)
    if (!product) throw new Error('Cette offre n’est pas disponible.')
    const monthlyPriceCents = calculateMonthlyPriceCents(product, request.formulaId, request.optionIds)
    if (monthlyPriceCents === null) throw new Error('La formule ou les options sélectionnées sont invalides.')
    const now = new Date()
    const reference = `${product.id.slice(0, 3).toUpperCase()}-${now.getFullYear()}-${String(this.nextId).padStart(3, '0')}`
    const contract: InsuranceContract = {
      id: `insurance-${now.getTime()}-${this.nextId++}`, reference, productId: product.id,
      formulaId: request.formulaId, optionIds: [...request.optionIds], monthlyPriceCents,
      status: 'active', effectiveDate: request.details.effectiveDate || request.details.startDate || localDateInputValue(),
      nextPaymentDate: addDays(localDateInputValue(), 30), details: clone(request.details),
    }
    this.contracts = [...this.contracts, contract]
    if (request.requestKey) this.idempotentRequests.set(request.requestKey, contract)
    return clone(contract)
  }

  async updateContract(id: string, request: InsuranceUpdateRequest): Promise<InsuranceContract> {
    await this.wait('update')
    const contract = this.contracts.find((item) => item.id === id)
    if (!contract) throw new Error('Contrat introuvable.')
    if (contract.status !== 'active') throw new Error('Seul un contrat actif peut être modifié.')
    const product = mockInsuranceProducts.find((item) => item.id === contract.productId)
    if (!product) throw new Error('L’offre associée au contrat est introuvable.')
    const monthlyPriceCents = calculateMonthlyPriceCents(product, request.formulaId, request.optionIds)
    if (monthlyPriceCents === null) throw new Error('La formule ou les options sélectionnées sont invalides.')
    const updated = { ...contract, formulaId: request.formulaId, optionIds: [...request.optionIds], monthlyPriceCents }
    this.contracts = this.contracts.map((item) => item.id === id ? updated : item)
    return clone(updated)
  }

  async cancelContract(id: string, request: InsuranceCancellationRequest): Promise<InsuranceContract> {
    await this.wait('cancel')
    const contract = this.contracts.find((item) => item.id === id)
    if (!contract) throw new Error('Contrat introuvable.')
    if (contract.status !== 'active') throw new Error('Ce contrat ne peut pas être résilié dans son état actuel.')
    if (!request.reason.trim()) throw new Error('Choisissez un motif pour continuer.')
    const updated: InsuranceContract = { ...contract, status: 'cancellation-scheduled', endDate: addDays(localDateInputValue(), 30), cancellationReason: request.reason, cancellationComment: request.comment?.trim() || undefined }
    this.contracts = this.contracts.map((item) => item.id === id ? updated : item)
    return clone(updated)
  }

  async reinstateContract(id: string): Promise<InsuranceContract> {
    await this.wait('cancel')
    const contract = this.contracts.find((item) => item.id === id)
    if (!contract) throw new Error('Contrat introuvable.')
    if (contract.status !== 'cancellation-scheduled') throw new Error('Aucune résiliation programmée à annuler.')
    const { endDate: _endDate, cancellationReason: _reason, cancellationComment: _comment, ...rest } = contract
    void _endDate
    void _reason
    void _comment
    const updated: InsuranceContract = { ...rest, status: 'active' }
    this.contracts = this.contracts.map((item) => item.id === id ? updated : item)
    return clone(updated)
  }
}

export const defaultInsuranceService: InsuranceService = new MockInsuranceService()
