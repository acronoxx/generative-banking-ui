import { Icon } from '../../../components/ui/Icon'
import styles from '../Transfers.module.css'

export function TransferError({ message, onRetry, onBack }: { message: string; onRetry: () => void; onBack?: () => void }) {
  return <section className={styles.centeredStage} role="alert">
    <div className={styles.errorCard}><span className={styles.errorIcon}><Icon name="close" size={24} /></span><h2>Le virement n’a pas pu continuer</h2><p>{message}</p><div className={styles.stageActions}>{onBack && <button type="button" className={styles.secondaryButton} onClick={onBack}>Revenir au formulaire</button>}<button type="button" className={styles.primaryButton} onClick={onRetry}>Réessayer</button></div></div>
  </section>
}
