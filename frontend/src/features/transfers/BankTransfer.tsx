import { useMemo } from 'react'
import { Icon } from '../../components/ui/Icon'
import { defaultTransfersService, MockTransfersService } from './services/transfers.service'
import { TransferConfirmation } from './components/TransferConfirmation'
import { TransferError } from './components/TransferError'
import { TransferForm } from './components/TransferForm'
import { TransferResult } from './components/TransferResult'
import { TransferReview } from './components/TransferReview'
import { TransferStepper } from './components/TransferStepper'
import { useTransferFlow } from './hooks/useTransferFlow'
import type { BankTransferProps } from './types'
import styles from './Transfers.module.css'

export function BankTransfer(props: BankTransferProps) {
  const service = useMemo(() => props.service ?? (props.accountsService ? new MockTransfersService({}, props.accountsService) : defaultTransfersService), [props.service, props.accountsService])
  const flow = useTransferFlow({
    initialProps: props,
    providedAccounts: props.accounts,
    accountsService: props.accountsService,
    service,
    onTransferComplete: props.onTransferComplete,
  })

  if (flow.isLoading) return <main className={`page-container ${styles.main}`}><div className={styles.loadState} role="status"><span className={styles.spinner} />Chargement des données de démonstration…</div></main>
  if (flow.loadError) return <main className={`page-container ${styles.main}`}><TransferError message={flow.loadError} onRetry={flow.retryLoad} onBack={props.onBack} /></main>

  return <main className={`page-container ${styles.main}`}>
    <div className={styles.toolbar}><span><Icon name="transfer" size={17} />Virement bancaire</span>{props.onBack && <button type="button" onClick={props.onBack}><Icon name="back" size={17} />Retour</button>}</div>
    <div className={styles.content}>
      {flow.step !== 'error' && <div className={styles.pageHeading}><span className={styles.eyebrow}>VIREMENTS</span><h1 id="transfer-title">Effectuer un virement</h1><p>Transférez de l’argent en quelques étapes simples.</p></div>}
      <TransferStepper current={flow.step} />
      {flow.step === 'form' && <TransferForm
        accounts={flow.accounts}
        accountRules={flow.accountRules}
        beneficiaries={flow.beneficiaries}
        draft={flow.draft}
        amountInput={flow.amountInput}
        sourceAccount={flow.sourceAccount}
        beneficiary={flow.beneficiary}
        feeCents={flow.feeCents}
        estimatedRemainingCents={flow.estimatedRemainingCents}
        maximumAmountCents={flow.maximumAmountCents}
        amountIsOverLimit={flow.amountIsOverLimit}
        canEstimateRemainingBalance={flow.canEstimateRemainingBalance}
        scheduledDateValid={flow.scheduledDateValid}
        errors={flow.fieldErrors}
        onChange={flow.changeDraft}
        onAmount={flow.setAmount}
        onType={flow.setTransferType}
        onQuickAmount={flow.addQuickAmount}
        onMaximum={flow.setMaximumAmount}
        onAddBeneficiary={flow.addBeneficiary}
        onContinue={() => { void flow.validateAndReview() }}
      />}
      {flow.step === 'review' && flow.sourceAccount && flow.beneficiary && flow.validation && <TransferReview draft={flow.draft} source={flow.sourceAccount} beneficiary={flow.beneficiary} validation={flow.validation} onEdit={flow.backToForm} onContinue={() => { void flow.continueToConfirmation() }} />}
      {flow.step === 'confirmation' && <TransferConfirmation amountCents={flow.validation?.debitCents ?? flow.draft.amountCents + flow.feeCents} error={flow.flowError} loading={flow.isSubmitting} onCancel={() => { void flow.cancel() }} onConfirm={(code) => { void flow.confirm(code) }} />}
      {flow.step === 'result' && flow.result && <TransferResult result={flow.result} onAnother={flow.startAnother} onBack={props.onBack} />}
      {flow.step === 'error' && <TransferError message={flow.flowError ?? 'Une erreur inattendue est survenue.'} onRetry={() => { void flow.validateAndReview() }} onBack={flow.backToForm} />}
    </div>
  </main>
}
