import styles from '../Accounts.module.css'

export function AccountsError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className={styles.error} role="alert"><strong>Impossible de charger les données</strong><p>{message}</p><button type="button" className={styles.secondaryButton} onClick={onRetry}>Réessayer</button></div>
}
