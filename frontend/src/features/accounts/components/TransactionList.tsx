import { Icon } from '../../../components/ui/Icon'
import type { Transaction } from '../types'
import { formatCurrency, formatDate } from '../utils/accountFormatters'
import styles from '../Accounts.module.css'

export function TransactionList({ transactions }: { transactions: Transaction[] }) {
  if (!transactions.length) return <div className={styles.empty} role="status"><span><Icon name="receipt" size={22} /></span><strong>Aucune opération à afficher</strong><p>Essayez un autre filtre ou revenez plus tard.</p></div>
  return <ul className={styles.transactionList}>
    {transactions.map((transaction) => <li key={transaction.id} className={styles.transaction}>
      <span className={`${styles.transactionIcon} ${transaction.type === 'income' ? styles.incomeIcon : ''}`}><Icon name={transaction.category === 'Alimentation' ? 'wallet' : transaction.category === 'Transport' ? 'arrow-right' : transaction.category === 'Intérêts' ? 'savings' : 'receipt'} size={18} /></span>
      <span className={styles.transactionDescription}><strong>{transaction.label}</strong><span>{transaction.category} <i /> {formatDate(transaction.date)}</span></span>
      {transaction.status === 'pending' && <span className={styles.pending}>À venir</span>}
      <strong className={`${styles.transactionAmount} ${transaction.type === 'income' ? styles.income : ''}`}>{transaction.amount > 0 ? '+' : '−'}{formatCurrency(Math.abs(transaction.amount))}</strong>
    </li>)}
  </ul>
}
