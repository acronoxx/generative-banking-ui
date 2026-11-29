import { Icon } from '../../../components/ui/Icon'
import type { Account } from '../../accounts/types'
import type { Beneficiary, TransferDraft, TransferValidationResult } from '../types'
import { formatCents, formatLocalDate, transferTypeLabels } from '../utils/transferValidation'
import styles from '../Transfers.module.css'

export function TransferReview({ draft, source, beneficiary, validation, onEdit, onContinue }: {
  draft: TransferDraft
  source: Account
  beneficiary: Beneficiary
  validation: TransferValidationResult
  onEdit: () => void
  onContinue: () => void
}) {
  return <section className={styles.centeredStage} aria-labelledby="transfer-review-title">
    <div className={styles.reviewCard}>
      <span className={styles.stageIcon}><Icon name="shield" size={23} /></span>
      <span className={styles.eyebrow}>ÉTAPE 2 SUR 4</span><h2 id="transfer-review-title">Vérifiez les coordonnées</h2><p className={styles.stageLead}>Prenez un instant pour vérifier les informations avant de continuer.</p>
      <div className={styles.reviewAmount}><span>Montant à débiter</span><strong>{formatCents(validation.debitCents)}</strong><small>Virement : {formatCents(draft.amountCents)} · Frais : {formatCents(validation.feeCents)}</small></div>
      <dl className={styles.reviewRows}>
        <div><dt>Compte expéditeur</dt><dd>{source.name}<small>{source.maskedIban}</small></dd></div>
        <div><dt>Bénéficiaire</dt><dd>{beneficiary.fullName}<small>{beneficiary.bankName} · {maskIban(beneficiary.iban)}</small></dd></div>
        <div><dt>Motif</dt><dd>{draft.reason || 'Non renseigné'}</dd></div>
        <div><dt>Type</dt><dd>{transferTypeLabels[draft.transferType]}</dd></div>
        <div><dt>Date d’exécution</dt><dd>{draft.transferType === 'scheduled' ? formatLocalDate(draft.scheduledDate) : 'Dès confirmation simulée'}</dd></div>
      </dl>
      <div className={styles.remainingBox}><span>Solde restant estimé</span><strong>{formatCents(validation.remainingBalanceCents)}</strong></div>
      <p className={styles.demoDisclaimer}><Icon name="shield" size={15} />Simulation uniquement. Aucun virement ne sera effectué réellement.</p>
      <div className={styles.stageActions}><button type="button" className={styles.secondaryButton} onClick={onEdit}><Icon name="back" size={16} />Modifier les informations</button><button type="button" className={styles.primaryButton} onClick={onContinue}>Continuer <span aria-hidden="true">→</span></button></div>
    </div>
  </section>
}

function maskIban(iban: string) {
  return iban.length > 8 ? `${iban.slice(0, 4)} •••• •••• ${iban.slice(-4)}` : iban
}
