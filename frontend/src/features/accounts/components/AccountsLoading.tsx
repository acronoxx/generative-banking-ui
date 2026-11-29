import styles from '../Accounts.module.css'

export function AccountsLoading({ label = 'Chargement de vos comptes…' }: { label?: string }) {
  return <div className={styles.state} role="status"><span className={styles.spinner} aria-hidden="true" />{label}</div>
}
