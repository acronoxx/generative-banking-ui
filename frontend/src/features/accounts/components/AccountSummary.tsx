import { Icon } from '../../../components/ui/Icon'
import type { Account } from '../types'
import { formatCurrency, getConsolidatedBalance } from '../utils/accountFormatters'
import styles from '../Accounts.module.css'

export function AccountSummary({ accounts }: { accounts: Account[] }) {
  const total = getConsolidatedBalance(accounts.map((account) => account.balance))
  return <section className={styles.summary} aria-label="Solde consolidé">
    <div className={styles.summaryIcon}><Icon name="wallet" size={24} /></div>
    <div><span className={styles.eyebrow}>Solde consolidé</span><p className={styles.summaryAmount}>{formatCurrency(total)}</p><span className={styles.summaryNote}>Sur l’ensemble de vos comptes</span></div>
    <span className={styles.demoTag}>Données de démonstration</span>
  </section>
}
