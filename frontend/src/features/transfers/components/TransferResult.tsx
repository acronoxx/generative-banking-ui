import { Icon } from '../../../components/ui/Icon'
import type { TransferResult as TransferResultData } from '../types'
import { formatCents, formatLocalDate, transferTypeLabels } from '../utils/transferValidation'
import styles from '../Transfers.module.css'

export function TransferResult({ result, onAnother, onBack }: { result: TransferResultData; onAnother: () => void; onBack?: () => void }) {
  const successful = result.status === 'simulated-success' || result.status === 'scheduled'
  const iconName = result.status === 'scheduled' ? 'clock' : successful ? 'check' : 'close'
  const heading = result.status === 'simulated-success' ? 'Virement simulé avec succès' : result.status === 'scheduled' ? 'Virement programmé' : result.status === 'cancelled' ? 'Virement annulé' : 'Virement non exécuté'
  return <section className={styles.centeredStage} aria-labelledby="transfer-result-title">
    <div className={styles.resultCard}>
      <span className={`${styles.resultIcon} ${successful ? styles.resultSuccess : styles.resultFailure}`}><Icon name={iconName} size={27} /></span>
      <span className={styles.eyebrow}>ÉTAPE 4 SUR 4 · DÉMONSTRATION</span><h2 id="transfer-result-title">{heading}</h2><p className={styles.stageLead}>{result.message}</p>
      <div className={styles.resultAmount}>{formatCents(result.amountCents)}<small>{transferTypeLabels[result.transferType]}</small></div>
      <dl className={styles.reviewRows}>
        <div><dt>Bénéficiaire</dt><dd>{result.beneficiary.fullName}<small>{result.beneficiary.bankName}</small></dd></div>
        <div><dt>Compte débité</dt><dd>{result.sourceAccountName}</dd></div>
        {result.destinationAccountName && <div><dt>Compte crédité</dt><dd>{result.destinationAccountName}<small>{formatCents(result.destinationBalanceAfterCents ?? 0)} après virement simulé</small></dd></div>}
        <div><dt>Frais simulés</dt><dd>{formatCents(result.feeCents)}</dd></div>
        <div><dt>Motif</dt><dd>{result.reason || 'Non renseigné'}</dd></div>
        <div><dt>Date</dt><dd>{result.transferType === 'scheduled' ? formatLocalDate(result.executionDate) : new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' }).format(new Date(result.executionDate))}</dd></div>
        <div><dt>Référence fictive</dt><dd>{result.reference}</dd></div>
      </dl>
      <div className={styles.remainingBox}><span>{result.status === 'scheduled' || result.status === 'cancelled' || result.status === 'failed' ? 'Solde actuel inchangé' : 'Nouveau solde mock'}</span><strong>{formatCents(result.balanceAfterCents)}</strong></div>
      <div className={styles.resultActions}><button type="button" className={styles.primaryButton} onClick={onAnother}>Effectuer un autre virement</button>{onBack && <button type="button" className={styles.textButton} onClick={onBack}>Retour à l’interface précédente</button>}</div>
      <p className={styles.demoDisclaimer}><Icon name="shield" size={15} />Prototype local : aucune opération bancaire réelle n’a été effectuée.</p>
    </div>
  </section>
}
