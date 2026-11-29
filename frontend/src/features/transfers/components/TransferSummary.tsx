import { Icon } from '../../../components/ui/Icon'
import type { Account } from '../../accounts/types'
import type { Beneficiary, TransferDraft } from '../types'
import { formatCents, formatLocalDate, shouldShowRemainingBalance, transferTypeLabels } from '../utils/transferValidation'
import styles from '../Transfers.module.css'

export function TransferSummary({ draft, sourceAccount, beneficiary, feeCents, remainingCents, amountIsOverLimit, canEstimateRemainingBalance }: {
  draft: TransferDraft
  sourceAccount: Account | null
  beneficiary: Beneficiary | null
  feeCents: number
  remainingCents: number
  amountIsOverLimit: boolean
  canEstimateRemainingBalance: boolean
}) {
  const showRemainingBalance = shouldShowRemainingBalance(canEstimateRemainingBalance, draft.amountCents, amountIsOverLimit)
  return <aside className={styles.summaryCard} aria-label="Récapitulatif dynamique">
    <div className={styles.summaryTitle}><span><Icon name="receipt" size={19} /></span><div><strong>Récapitulatif</strong><small>Mis à jour en direct</small></div></div>
    <div className={styles.summaryAmount}>{draft.amountCents > 0 ? formatCents(draft.amountCents) : 'À définir'}<small>Montant du virement</small></div>
    <dl className={styles.summaryRows}>
      <div><dt>Depuis</dt><dd>{sourceAccount?.name ?? 'À sélectionner'}</dd></div>
      <div><dt>Bénéficiaire</dt><dd>{beneficiary?.fullName ?? 'À sélectionner'}</dd></div>
      <div><dt>Type</dt><dd>{transferTypeLabels[draft.transferType]}</dd></div>
      {draft.transferType === 'scheduled' && <div><dt>Date</dt><dd>{draft.scheduledDate ? formatLocalDate(draft.scheduledDate) : 'À définir'}</dd></div>}
      {draft.reason && <div><dt>Motif</dt><dd>{draft.reason}</dd></div>}
    </dl>
    <div className={styles.summaryTotal}><span>Frais estimés</span><strong>{sourceAccount ? formatCents(feeCents) : 'À calculer'}</strong></div>
    {showRemainingBalance && <div className={styles.summaryRemaining}><span>Solde estimé après virement</span><strong>{formatCents(remainingCents)}</strong></div>}
    <p className={styles.demoDisclaimer}><Icon name="shield" size={15} />Simulation uniquement. Aucune opération réelle.</p>
  </aside>
}
