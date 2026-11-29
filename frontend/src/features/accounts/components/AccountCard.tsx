import { Icon } from '../../../components/ui/Icon'
import type { Account } from '../types'
import { formatCurrency } from '../utils/accountFormatters'
import styles from '../Accounts.module.css'

export function AccountCard({ account, onSelect }: { account: Account; onSelect: (id: string) => void }) {
  const icon = account.kind === 'current' ? 'wallet' : 'savings'
  return <button type="button" className={`${styles.accountCard} ${styles[account.kind]}`} onClick={() => onSelect(account.id)} aria-label={`Consulter ${account.name}`}>
    <span className={styles.cardTop}><span className={styles.accountIcon}><Icon name={icon} size={22} /></span><span className={styles.status}><span />{account.status}</span></span>
    <span className={styles.accountName}>{account.name}</span>
    <span className={styles.accountType}>{account.typeLabel}</span>
    <span className={styles.cardBalance}>{formatCurrency(account.balance)}</span>
    <span className={styles.cardBottom}><span>{account.maskedIban}</span><span className={styles.cardArrow}><Icon name="arrow-right" size={18} /></span></span>
  </button>
}
