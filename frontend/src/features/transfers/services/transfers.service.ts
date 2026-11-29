import { applyMockAccountDelta, resetMockBankingStore } from '../../accounts/data/mockBankingStore.ts'
import { defaultAccountsService } from '../../accounts/services/accounts.service.ts'
import { mockBeneficiaries, mockTransferRulesByAccount, mockTransferSettings } from '../data/transfers.mock.ts'
import type { AccountsService, Transaction } from '../../accounts/types'
import type { Beneficiary, BeneficiaryManagementService, ConfirmedTransferRequest, TransferDraft, TransferResult, TransferRules, TransferValidationResult, TransfersService } from '../types'
import { estimateTransferAmounts, isValidFutureLocalDate, isValidIban, normalizeIban } from '../utils/transferValidation.ts'

export interface MockTransfersServiceOptions {
  delayMs?: number
  confirmationCode?: string
  failValidation?: boolean
  failExecution?: boolean
  failBeneficiaryOperations?: boolean
}

const wait = (delayMs: number) => new Promise<void>((resolve) => setTimeout(resolve, delayMs))
const cents = (amount: number) => Math.round(amount * 100)

export class MockTransfersService implements TransfersService {
  private beneficiaries = structuredClone(mockBeneficiaries)
  private readonly operations = new Map<string, TransferResult>()
  private readonly inFlightOperations = new Map<string, Promise<TransferResult>>()
  private executionQueue: Promise<void> = Promise.resolve()
  private readonly options: MockTransfersServiceOptions
  private readonly accountsService: AccountsService

  constructor(options: MockTransfersServiceOptions = {}, accountsService: AccountsService = defaultAccountsService) {
    this.options = options
    this.accountsService = accountsService
  }

  reset(): void {
    this.beneficiaries = structuredClone(mockBeneficiaries)
    this.operations.clear()
    this.inFlightOperations.clear()
    resetMockBankingStore()
  }

  private delay() {
    return wait(this.options.delayMs ?? mockTransferSettings.delayMs)
  }

  async getBeneficiaries(): Promise<Beneficiary[]> {
    await this.delay()
    this.failBeneficiaryRequest()
    const accounts = await this.accountsService.getAccounts()
    const internalBeneficiaries: Beneficiary[] = accounts.map((account) => ({
      id: `internal-${account.id}`,
      fullName: account.name,
      bankName: 'Compte SoprIA',
      iban: account.maskedIban,
      kind: 'internal',
      targetAccountId: account.id,
    }))
    return structuredClone([...this.beneficiaries, ...internalBeneficiaries])
  }

  async addBeneficiary(input: Pick<Beneficiary, 'fullName' | 'iban'>): Promise<Beneficiary> {
    await this.delay()
    const fullName = input.fullName.trim().replace(/\s+/g, ' ')
    const iban = normalizeIban(input.iban)
    if (!fullName) throw new Error('Le nom du bénéficiaire est obligatoire.')
    if (!isValidIban(iban)) throw new Error('L’IBAN saisi est invalide.')
    if (this.beneficiaries.some((item) => item.iban === iban)) throw new Error('Ce bénéficiaire existe déjà dans les données de démonstration.')
    const beneficiary: Beneficiary = {
      id: `temp-${crypto.randomUUID()}`,
      fullName,
      bankName: 'Bénéficiaire ajouté pour la démonstration',
      iban,
      isTemporary: true,
    }
    this.beneficiaries = [...this.beneficiaries, beneficiary]
    return structuredClone(beneficiary)
  }

  async getBeneficiaryById(id: string): Promise<Beneficiary> {
    await this.delay()
    this.failBeneficiaryRequest()
    const beneficiary = this.beneficiaries.find((item) => item.id === id)
    if (!beneficiary) throw new Error('Ce bénéficiaire est introuvable.')
    return structuredClone(beneficiary)
  }

  async addManagedBeneficiary(input: Omit<Beneficiary, 'id' | 'kind' | 'targetAccountId'>): Promise<Beneficiary> {
    await this.delay()
    this.failBeneficiaryRequest()
    const fullName = input.fullName.trim().replace(/\s+/g, ' ')
    const iban = normalizeIban(input.iban)
    this.validateBeneficiary(fullName, input.bankName, iban)
    const beneficiary: Beneficiary = { ...input, id: `temp-${crypto.randomUUID()}`, fullName, bankName: input.bankName.trim(), iban, nickname: input.nickname?.trim() || undefined, kind: 'external', isTemporary: true }
    this.beneficiaries = [...this.beneficiaries, beneficiary]
    return structuredClone(beneficiary)
  }

  async updateBeneficiary(id: string, input: Omit<Beneficiary, 'id' | 'kind' | 'targetAccountId'>): Promise<Beneficiary> {
    await this.delay()
    this.failBeneficiaryRequest()
    const current = this.beneficiaries.find((item) => item.id === id)
    if (!current) throw new Error('Ce bénéficiaire est introuvable.')
    const fullName = input.fullName.trim().replace(/\s+/g, ' ')
    const iban = normalizeIban(input.iban)
    this.validateBeneficiary(fullName, input.bankName, iban, id)
    const beneficiary: Beneficiary = { ...current, ...input, id, fullName, bankName: input.bankName.trim(), iban, nickname: input.nickname?.trim() || undefined }
    this.beneficiaries = this.beneficiaries.map((item) => item.id === id ? beneficiary : item)
    return structuredClone(beneficiary)
  }

  async deleteBeneficiary(id: string): Promise<void> {
    await this.delay()
    this.failBeneficiaryRequest()
    if (!this.beneficiaries.some((item) => item.id === id)) throw new Error('Ce bénéficiaire est introuvable.')
    this.beneficiaries = this.beneficiaries.filter((item) => item.id !== id)
  }

  private validateBeneficiary(fullName: string, bankName: string, iban: string, excludeId?: string) {
    if (!fullName) throw new Error('Le nom du bénéficiaire est obligatoire.')
    if (!bankName.trim()) throw new Error('Sélectionnez un établissement bancaire.')
    if (!isValidIban(iban)) throw new Error('L’IBAN saisi est invalide.')
    if (this.beneficiaries.some((item) => item.id !== excludeId && normalizeIban(item.iban) === iban)) throw new Error('Cet IBAN est déjà enregistré.')
  }

  private failBeneficiaryRequest() {
    if (this.options.failBeneficiaryOperations) throw new Error('Le service des bénéficiaires est temporairement indisponible.')
  }

  async getTransferRules(sourceAccountId: string): Promise<TransferRules | null> {
    await this.delay()
    const rules = mockTransferRulesByAccount[sourceAccountId]
    return rules ? structuredClone(rules) : null
  }

  async validateTransfer(draft: TransferDraft): Promise<TransferValidationResult> {
    await this.delay()
    const [account, beneficiaries] = await Promise.all([
      this.accountsService.getAccountById(draft.sourceAccountId),
      this.getBeneficiaries(),
    ])
    const beneficiary = beneficiaries.find((item) => item.id === draft.beneficiaryId)
    const isInternal = beneficiary?.kind === 'internal'
    const targetAccount = isInternal && beneficiary.targetAccountId
      ? await this.accountsService.getAccountById(beneficiary.targetAccountId)
      : null
    const rules = mockTransferRulesByAccount[draft.sourceAccountId]
    const availableCents = account ? cents(account.balance) : 0
    const safeAmountCents = Number.isSafeInteger(draft.amountCents) && draft.amountCents > 0 ? draft.amountCents : 0
    const estimate = estimateTransferAmounts(availableCents, rules ?? null, draft.transferType, draft.amountCents)
    const errors: string[] = []

    if (!account) errors.push('Le compte débiteur sélectionné est introuvable.')
    if (!rules) errors.push('Aucune règle de virement mockée ne correspond à ce compte.')
    else if (isInternal && !rules.eligibleForInternalTransfers) errors.push('Ce compte n’est pas éligible aux virements internes dans cette démonstration.')
    else if (!isInternal && !rules.eligibleForExternalTransfers) errors.push('Ce compte n’est pas éligible aux virements externes dans cette démonstration.')
    if (!beneficiary) errors.push('Sélectionnez un bénéficiaire valide.')
    if (isInternal && beneficiary?.targetAccountId === draft.sourceAccountId) errors.push('Le compte source et le compte destinataire doivent être différents.')
    if (isInternal && !targetAccount) errors.push('Le compte destinataire interne est introuvable.')
    if (!Number.isSafeInteger(draft.amountCents) || draft.amountCents <= 0) errors.push('Le montant doit être supérieur à zéro et comporter au plus deux décimales.')
    if (safeAmountCents > (rules?.maximumTransferCents ?? 0)) errors.push(`Le plafond simulé est de ${(rules?.maximumTransferCents ?? 0) / 100} €.`)
    if (account && estimate.debitCents > availableCents) errors.push('Le montant et les frais simulés dépassent le solde disponible.')
    if (draft.reason.length > 140) errors.push('Le motif ne peut pas dépasser 140 caractères.')
    if (draft.transferType === 'scheduled' && !isValidFutureLocalDate(draft.scheduledDate)) errors.push('Choisissez une date future valide pour programmer le virement.')
    if (draft.transferType !== 'scheduled' && draft.scheduledDate) errors.push('Une date programmée est uniquement autorisée pour un virement programmé.')
    if (this.options.failValidation) errors.push('La validation simulée est temporairement indisponible.')

    return {
      valid: errors.length === 0,
      errors,
      feeCents: estimate.feeCents,
      debitCents: estimate.debitCents,
      availableCents,
      remainingBalanceCents: estimate.remainingBalanceCents,
      maximumAmountCents: estimate.maximumAmountCents,
    }
  }

  async verifyDemoCode(code: string): Promise<boolean> {
    await this.delay()
    return code === (this.options.confirmationCode ?? mockTransferSettings.confirmationCode)
  }

  async simulateTransfer(request: ConfirmedTransferRequest): Promise<TransferResult> {
    if (request.confirmationCode !== (this.options.confirmationCode ?? mockTransferSettings.confirmationCode)) {
      throw new Error('Code de démonstration incorrect. Aucun virement n’a été simulé.')
    }
    const existing = this.operations.get(request.operationId)
    if (existing) return structuredClone(existing)
    const pending = this.inFlightOperations.get(request.operationId)
    if (pending) return structuredClone(await pending)
    const operation = this.executionQueue.then(() => this.executeTransfer(request))
    this.executionQueue = operation.then(() => undefined, () => undefined)
    this.inFlightOperations.set(request.operationId, operation)
    try {
      return structuredClone(await operation)
    } finally {
      this.inFlightOperations.delete(request.operationId)
    }
  }

  private async executeTransfer(request: ConfirmedTransferRequest): Promise<TransferResult> {
    await this.delay()

    const validation = await this.validateTransfer(request.draft)
    const sourceAccount = await this.accountsService.getAccountById(request.draft.sourceAccountId)
    const beneficiary = (await this.getBeneficiaries()).find((item) => item.id === request.draft.beneficiaryId)
    const isInternal = beneficiary?.kind === 'internal'
    const targetAccount = isInternal && beneficiary.targetAccountId ? await this.accountsService.getAccountById(beneficiary.targetAccountId) : null
    const failed = this.options.failExecution || !validation.valid || !sourceAccount || !beneficiary || (isInternal && !targetAccount)
    const isScheduled = request.draft.transferType === 'scheduled'
    const status = failed ? 'failed' : isScheduled ? 'scheduled' : 'simulated-success'
    const createdAt = new Date().toISOString()
    let balanceAfterCents = sourceAccount ? cents(sourceAccount.balance) : 0

    if (!failed && sourceAccount && beneficiary) {
      const transaction: Transaction = {
        id: `transfer-${request.operationId}`,
        accountId: sourceAccount.id,
        label: `Virement ${isScheduled ? 'programmé pour' : 'vers'} ${beneficiary.fullName}`,
        amount: (isScheduled ? -request.draft.amountCents : -validation.debitCents) / 100,
        date: isScheduled ? new Date(`${request.draft.scheduledDate}T12:00:00`).toISOString() : createdAt,
        category: 'Virement',
        type: 'expense',
        status: isScheduled ? 'pending' : 'completed',
      }
      if (isScheduled) {
        applyMockAccountDelta(sourceAccount.id, 0, transaction)
        if (isInternal && targetAccount) applyMockAccountDelta(targetAccount.id, 0, {
          ...transaction,
          id: `transfer-in-${request.operationId}`,
          accountId: targetAccount.id,
          label: `Virement programmé reçu de ${sourceAccount.name}`,
          amount: request.draft.amountCents / 100,
          type: 'income',
        })
      } else {
        const updated = applyMockAccountDelta(sourceAccount.id, -validation.debitCents, transaction)
        balanceAfterCents = updated ? cents(updated.balance) : balanceAfterCents
        if (isInternal && targetAccount) applyMockAccountDelta(targetAccount.id, request.draft.amountCents, {
          ...transaction,
          id: `transfer-in-${request.operationId}`,
          accountId: targetAccount.id,
          label: `Virement reçu de ${sourceAccount.name}`,
          amount: request.draft.amountCents / 100,
          type: 'income',
        })
      }
    }

    const result: TransferResult = {
      operationId: request.operationId,
      reference: `DEMO-${request.operationId.slice(0, 8).toUpperCase()}`,
      status,
      sourceAccountId: sourceAccount?.id ?? request.draft.sourceAccountId,
      sourceAccountName: sourceAccount?.name ?? 'Compte indisponible',
      ...(isInternal && targetAccount ? { destinationAccountId: targetAccount.id, destinationAccountName: targetAccount.name, destinationBalanceAfterCents: cents(targetAccount.balance) + (failed || isScheduled ? 0 : request.draft.amountCents) } : {}),
      beneficiary: structuredClone(beneficiary ?? { id: request.draft.beneficiaryId, fullName: 'Bénéficiaire inconnu', bankName: '', iban: '' }),
      amountCents: request.draft.amountCents,
      feeCents: validation.feeCents,
      balanceAfterCents,
      transferType: request.draft.transferType,
      reason: request.draft.reason,
      executionDate: isScheduled ? request.draft.scheduledDate : createdAt,
      createdAt,
      message: failed ? 'Le service mock n’a pas pu valider le virement. Aucun solde n’a été débité.'
        : isScheduled ? 'Le virement a été enregistré comme programmé dans les données de démonstration. Aucun solde n’a été débité.'
          : 'Virement simulé avec succès. Aucun transfert bancaire réel n’a été effectué.',
    }
    this.operations.set(request.operationId, result)
    return structuredClone(result)
  }

  async cancelTransfer(draft: TransferDraft, operationId: string): Promise<TransferResult> {
    const existing = this.operations.get(operationId)
    if (existing) return structuredClone(existing)
    await this.delay()
    const account = await this.accountsService.getAccountById(draft.sourceAccountId)
    const beneficiary = (await this.getBeneficiaries()).find((item) => item.id === draft.beneficiaryId)
    const createdAt = new Date().toISOString()
    const result: TransferResult = {
      operationId,
      reference: `DEMO-${operationId.slice(0, 8).toUpperCase()}`,
      status: 'cancelled',
      sourceAccountId: account?.id ?? draft.sourceAccountId,
      sourceAccountName: account?.name ?? 'Compte indisponible',
      beneficiary: structuredClone(beneficiary ?? { id: draft.beneficiaryId, fullName: 'Bénéficiaire non sélectionné', bankName: '', iban: '' }),
      amountCents: draft.amountCents,
      feeCents: 0,
      balanceAfterCents: account ? cents(account.balance) : 0,
      transferType: draft.transferType,
      reason: draft.reason,
      executionDate: draft.scheduledDate || createdAt,
      createdAt,
      message: 'Virement annulé dans la démonstration. Aucun solde n’a été débité.',
    }
    this.operations.set(operationId, result)
    return structuredClone(result)
  }
}

export const defaultTransfersService: TransfersService = new MockTransfersService()

export class MockBeneficiariesService implements BeneficiaryManagementService {
  private readonly transfersService: MockTransfersService

  constructor(transfersService: MockTransfersService = defaultTransfersService as MockTransfersService) {
    this.transfersService = transfersService
  }

  getBeneficiaries() { return this.transfersService.getBeneficiaries().then((items) => items.filter((item) => item.kind !== 'internal')) }
  getBeneficiaryById(id: string) { return this.transfersService.getBeneficiaryById(id) }
  addManagedBeneficiary(input: Omit<Beneficiary, 'id' | 'kind' | 'targetAccountId'>) { return this.transfersService.addManagedBeneficiary(input) }
  updateBeneficiary(id: string, input: Omit<Beneficiary, 'id' | 'kind' | 'targetAccountId'>) { return this.transfersService.updateBeneficiary(id, input) }
  deleteBeneficiary(id: string) { return this.transfersService.deleteBeneficiary(id) }
}

export const defaultBeneficiariesService: BeneficiaryManagementService = new MockBeneficiariesService()

export function resetMockTransfersService(service: TransfersService): void {
  if (service instanceof MockTransfersService) service.reset()
}
