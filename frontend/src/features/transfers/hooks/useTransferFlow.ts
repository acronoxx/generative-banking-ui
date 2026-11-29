import { useEffect, useMemo, useRef, useState } from 'react'
import { defaultAccountsService } from '../../accounts/services/accounts.service'
import type { Account, AccountsService } from '../../accounts/types'
import { defaultTransfersService } from '../services/transfers.service'
import type { BankTransferProps, Beneficiary, TransferDraft, TransferResult, TransferRules, TransferStep, TransferValidationResult, TransfersService } from '../types'
import { createInitialTransferState, estimateTransferAmounts, isValidFutureLocalDate, parseAmountToCents } from '../utils/transferValidation'

export function useTransferFlow({
  initialProps,
  providedAccounts,
  accountsService = defaultAccountsService,
  service = defaultTransfersService,
  onTransferComplete,
}: {
  initialProps: BankTransferProps
  providedAccounts?: Account[]
  accountsService?: AccountsService
  service?: TransfersService
  onTransferComplete?: (result: TransferResult) => void
}) {
  const [initialState] = useState(() => createInitialTransferState(initialProps))
  const [draft, setDraft] = useState<TransferDraft>(initialState.draft)
  const [amountInput, setAmountInput] = useState(initialState.amountInput)
  const [accounts, setAccounts] = useState<Account[]>(providedAccounts ?? [])
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([])
  const [accountsLoading, setAccountsLoading] = useState(!providedAccounts)
  const [beneficiariesLoading, setBeneficiariesLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loadRetry, setLoadRetry] = useState(0)
  const [step, setStep] = useState<TransferStep>('form')
  const [validation, setValidation] = useState<TransferValidationResult | null>(null)
  const [fieldErrors, setFieldErrors] = useState<string[]>([])
  const [flowError, setFlowError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [result, setResult] = useState<TransferResult | null>(null)
  const [operationId, setOperationId] = useState(() => crypto.randomUUID())
  const [accountRules, setAccountRules] = useState<Record<string, TransferRules | null>>({})
  const [rulesLoading, setRulesLoading] = useState(false)
  const submittingRef = useRef(false)

  useEffect(() => {
    let alive = true
    queueMicrotask(() => { if (alive) setRulesLoading(true) })
    Promise.all(accounts.map(async (account) => [account.id, await service.getTransferRules(account.id)] as const)).then((entries) => {
      if (alive) setAccountRules(Object.fromEntries(entries))
    }).catch(() => {
      if (alive) setAccountRules({})
    }).finally(() => { if (alive) setRulesLoading(false) })
    return () => { alive = false }
  }, [accounts, service])

  useEffect(() => {
    let alive = true
    queueMicrotask(() => {
      if (!alive) return
      if (providedAccounts) { setAccounts(providedAccounts); setAccountsLoading(false) }
      else setAccountsLoading(true)
    })
    if (providedAccounts) return () => { alive = false }
    accountsService.getAccounts().then((items) => { if (alive) setAccounts(items) }).catch((error: unknown) => {
      if (alive) setLoadError(error instanceof Error ? error.message : 'Impossible de charger les comptes.')
    }).finally(() => { if (alive) setAccountsLoading(false) })
    return () => { alive = false }
  }, [providedAccounts, accountsService, loadRetry])

  useEffect(() => {
    let alive = true
    queueMicrotask(() => { if (alive) setBeneficiariesLoading(true) })
    service.getBeneficiaries().then((items) => { if (alive) setBeneficiaries(items) }).catch((error: unknown) => {
      if (alive) setLoadError(error instanceof Error ? error.message : 'Impossible de charger les bénéficiaires.')
    }).finally(() => { if (alive) setBeneficiariesLoading(false) })
    return () => { alive = false }
  }, [service, loadRetry])

  useEffect(() => {
    if (accountsLoading || beneficiariesLoading) return
    let active = true
    queueMicrotask(() => {
      if (!active) return
      const errors: string[] = []
      if (draft.sourceAccountId && !accounts.some((account) => account.id === draft.sourceAccountId)) {
        errors.push('Le compte demandé par la commande GenUI est inconnu.')
        setDraft((current) => ({ ...current, sourceAccountId: '' }))
      }
      if (draft.beneficiaryId && !beneficiaries.some((beneficiary) => beneficiary.id === draft.beneficiaryId)) {
        errors.push('Le bénéficiaire demandé par la commande GenUI est inconnu.')
        setDraft((current) => ({ ...current, beneficiaryId: '' }))
      }
      const selectedBeneficiary = beneficiaries.find((beneficiary) => beneficiary.id === draft.beneficiaryId)
      if (selectedBeneficiary?.kind === 'internal' && selectedBeneficiary.targetAccountId === draft.sourceAccountId) {
        errors.push('Le compte source et le compte destinataire doivent être différents.')
        setDraft((current) => ({ ...current, beneficiaryId: '' }))
      }
      if (errors.length) setFieldErrors(errors)
    })
    return () => { active = false }
  }, [accountsLoading, beneficiariesLoading, accounts, beneficiaries, draft.sourceAccountId, draft.beneficiaryId])

  const sourceAccount = useMemo(() => accounts.find((account) => account.id === draft.sourceAccountId) ?? null, [accounts, draft.sourceAccountId])
  const beneficiary = useMemo(() => beneficiaries.find((item) => item.id === draft.beneficiaryId) ?? null, [beneficiaries, draft.beneficiaryId])
  const rules = draft.sourceAccountId ? accountRules[draft.sourceAccountId] ?? null : null
  const availableCents = sourceAccount ? Math.round(sourceAccount.balance * 100) : 0
  const eligibleForCurrentBeneficiary = beneficiary?.kind === 'internal'
    ? rules?.eligibleForInternalTransfers === true
    : beneficiary ? rules?.eligibleForExternalTransfers === true
      : rules?.eligibleForExternalTransfers === true || rules?.eligibleForInternalTransfers === true
  const applicableRules = eligibleForCurrentBeneficiary ? rules : null
  const amountEstimate = estimateTransferAmounts(availableCents, applicableRules, draft.transferType, draft.amountCents)
  const { feeCents, maximumAmountCents } = amountEstimate
  const estimatedRemainingCents = amountEstimate.remainingBalanceCents
  const amountIsOverLimit = Boolean(sourceAccount && rules && ((Boolean(beneficiary) && !eligibleForCurrentBeneficiary) || draft.amountCents > maximumAmountCents))
  const canEstimateRemainingBalance = Boolean(sourceAccount && rules && eligibleForCurrentBeneficiary)
  const scheduledDateValid = draft.transferType !== 'scheduled' || isValidFutureLocalDate(draft.scheduledDate)
  const isLoading = accountsLoading || beneficiariesLoading || rulesLoading

  const changeDraft = <K extends keyof TransferDraft>(key: K, value: TransferDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }))
    setFieldErrors([])
    setValidation(null)
  }

  const setAmount = (value: string) => {
    setAmountInput(value)
    changeDraft('amountCents', parseAmountToCents(value) ?? 0)
  }

  const setTransferType = (transferType: TransferDraft['transferType']) => {
    setDraft((current) => ({ ...current, transferType, scheduledDate: transferType === 'scheduled' ? current.scheduledDate : '' }))
    setValidation(null)
    setFieldErrors([])
  }

  const addQuickAmount = (cents: number) => {
    const next = Math.min(maximumAmountCents, draft.amountCents + cents)
    setAmountInput((next / 100).toFixed(2).replace('.', ','))
    changeDraft('amountCents', next)
  }

  const setMaximumAmount = () => {
    setAmountInput((maximumAmountCents / 100).toFixed(2).replace('.', ','))
    changeDraft('amountCents', maximumAmountCents)
  }

  const addBeneficiary = async (input: Pick<Beneficiary, 'fullName' | 'iban'>) => {
    const beneficiaryAdded = await service.addBeneficiary(input)
    setBeneficiaries((current) => [...current, beneficiaryAdded])
    changeDraft('beneficiaryId', beneficiaryAdded.id)
    return beneficiaryAdded
  }

  const validateAndReview = async () => {
    setFlowError(null)
    try {
      const nextValidation = await service.validateTransfer(draft)
      setValidation(nextValidation)
      setFieldErrors(nextValidation.errors)
      if (nextValidation.valid) setStep('review')
      return nextValidation.valid
    } catch (error) {
      setFlowError(error instanceof Error ? error.message : 'La validation du virement a échoué.')
      setStep('error')
      return false
    }
  }

  const continueToConfirmation = async () => {
    const valid = await validateAndReview()
    if (valid) setStep('confirmation')
  }

  const confirm = async (code: string) => {
    if (submittingRef.current) return
    submittingRef.current = true
    setIsSubmitting(true)
    setFlowError(null)
    try {
      const codeValid = await service.verifyDemoCode(code)
      if (!codeValid) {
        setFlowError('Code de démonstration incorrect. Vérifiez les six chiffres et réessayez.')
        return
      }
      const nextValidation = await service.validateTransfer(draft)
      setValidation(nextValidation)
      if (!nextValidation.valid) {
        setFieldErrors(nextValidation.errors)
        setStep('form')
        setFlowError('Les informations du virement ont changé. Vérifiez-les avant de continuer.')
        return
      }
      const transferResult = await service.simulateTransfer({ draft, operationId, confirmationCode: code })
      setResult(transferResult)
      setStep('result')
      onTransferComplete?.(transferResult)
    } catch (error) {
      setFlowError(error instanceof Error ? error.message : 'Le service mock de virement est indisponible.')
      setStep('error')
    } finally {
      submittingRef.current = false
      setIsSubmitting(false)
    }
  }

  const cancel = async () => {
    if (submittingRef.current) return
    submittingRef.current = true
    setIsSubmitting(true)
    try {
      const cancelled = await service.cancelTransfer(draft, operationId)
      setResult(cancelled)
      setStep('result')
      onTransferComplete?.(cancelled)
    } catch (error) {
      setFlowError(error instanceof Error ? error.message : 'Impossible d’annuler la démonstration.')
      setStep('error')
    } finally {
      submittingRef.current = false
      setIsSubmitting(false)
    }
  }

  const backToForm = () => { setFlowError(null); setStep('form') }
  const startAnother = () => {
    setDraft({ sourceAccountId: '', beneficiaryId: '', amountCents: 0, reason: '', transferType: 'standard', scheduledDate: '' })
    setAmountInput('')
    setValidation(null)
    setFieldErrors([])
    setFlowError(null)
    setResult(null)
    setStep('form')
    setOperationId(crypto.randomUUID())
  }

  const retryLoad = () => { setLoadError(null); setLoadRetry((retry) => retry + 1) }

  return {
    accounts, beneficiaries, accountRules, accountsLoading, beneficiariesLoading, isLoading, loadError,
    draft, amountInput, sourceAccount, beneficiary, rules, feeCents, availableCents,
    maximumAmountCents, estimatedRemainingCents, amountIsOverLimit, canEstimateRemainingBalance, scheduledDateValid,
    step, validation, fieldErrors, flowError, isSubmitting, result,
    changeDraft, setAmount, setTransferType, addQuickAmount, setMaximumAmount, addBeneficiary,
    validateAndReview, continueToConfirmation, confirm, cancel, backToForm, startAnother, retryLoad,
  }
}
