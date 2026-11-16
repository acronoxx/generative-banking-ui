// Last transactions of an account (data: get_recent_transactions, schema TransactionOut).

import { DynamicStringSchema } from '@copilotkit/a2ui-renderer'
import { type CatalogEntry, amountValue, bindable, formatDate, formatEuros, props, z } from './schema'
import ui from './catalog.module.css'
import styles from './TransactionList.module.css'

// Same fields as TransactionOut (backend/app/schemas/transactions.py)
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
      <ul className={styles.list}>
        {props.transactions.map((item, index) => (
          <li key={index} className={styles.row}>
            <span className={styles.date}>{formatDate(item.transaction_date)}</span>
            <span className={styles.label}>
              {item.merchant || item.description || 'Opération'}
              {item.category && <span className={ui.muted}>{item.category}</span>}
            </span>
            <span className={Number(item.amount) < 0 ? styles.debit : styles.credit}>{formatEuros(item.amount)}</span>
          </li>
        ))}
      </ul>
    </div>
  ),
}
