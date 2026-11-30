// Last transactions of an account (data: get_recent_transactions).

import { DynamicStringSchema } from '@copilotkit/a2ui-renderer'
import { Icon } from '../components/ui/Icon'
import { type CatalogEntry, amountValue, bindable, formatDate, formatEuros, props, z } from './schema'
import ui from './catalog.module.css'
import styles from './TransactionList.module.css'

// Fields of TransactionResponse (backend/app/schemas/transactions.py, branch feature/api-rebuild); category: name, not given by that backend yet (category_id only)
type Transaction = {
  transaction_date: string
  description?: string | null
  merchant?: string | null
  category?: string | null
  amount: number | string
}
type Props = { title?: string; transactions: Transaction[] }

const transaction = z.object({
  transaction_date: z.string(),
  description: z.string().nullable().optional(),
  merchant: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  amount: amountValue,
})

export const TransactionList: CatalogEntry = {
  definition: {
    description:
      'List of bank transactions: date, label, category and amount (negative for a spending). ' +
      'Bind transactions to the whole get_recent_transactions result, for example {"path": "/tool_result_2"}.',
    props: props({
      title: DynamicStringSchema.optional().describe('Optional title, for example « Dernières opérations du compte courant »'),
      transactions: bindable(z.array(transaction)).describe('Transactions: bind to the get_recent_transactions result'),
    }),
  },
  render: ({ props }: { props: Props }) => (
    <div className={ui.card}>
      {props.title && <div className={ui.title}>{props.title}</div>}
      {props.transactions.length === 0 ? (
        <div className={styles.empty} role="status">
          <span className={ui.iconTile} aria-hidden="true"><Icon name="receipt" size={20} /></span>
          Aucune opération à afficher
        </div>
      ) : (
        <ul className={styles.list}>
          {props.transactions.map((item, index) => {
            const credit = Number(item.amount) > 0
            return (
              <li key={index} className={styles.row}>
                <span className={`${ui.iconTile} ${credit ? styles.creditIcon : styles.debitIcon}`} aria-hidden="true">
                  <Icon name={credit ? 'savings' : 'receipt'} size={18} />
                </span>
                <span className={styles.label}>
                  <strong>{item.merchant || item.description || 'Opération'}</strong>
                  <span className={styles.meta}>
                    {item.category && <>{item.category}<i aria-hidden="true" /></>}
                    {formatDate(item.transaction_date)}
                  </span>
                </span>
                <strong className={credit ? styles.credit : styles.debit}>{signedEuros(item.amount)}</strong>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  ),
}

// « +1 250,00 € » for a credit, « −42,50 € » for a spending (as the accounts module), « — » if not a number
function signedEuros(value: number | string) {
  const amount = Number(value)
  if (!Number.isFinite(amount) || value === '') return formatEuros(null)
  return `${amount > 0 ? '+' : amount < 0 ? '−' : ''}${formatEuros(Math.abs(amount))}`
}
