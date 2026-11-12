// Last transactions of an account (data: get_recent_transactions, schema TransactionOut).

import { DynamicStringSchema } from '@copilotkit/a2ui-renderer'
import { type CatalogEntry, formatEuros, props, z } from './schema'
import ui from './catalog.module.css'
import styles from './TransactionList.module.css'

type Transaction = { date: string; label: string; category?: string; amount: number }
type Props = { title?: string; transactions: Transaction[] }

export const TransactionList: CatalogEntry = {
  definition: {
    description: 'List of bank transactions: date, label, category and amount (negative for a spending).',
    props: props({
      title: DynamicStringSchema.optional().describe('Optional title, for example « Dernières opérations du compte courant »'),
      transactions: z
        .array(
          z.object({
            date: z.string().describe('Date as DD/MM/YYYY'),
            label: z.string().describe('Merchant or description of the transaction'),
            category: z.string().optional().describe('Category, if the tool returned one'),
            amount: z.number().describe('Amount in euros, negative for a spending'),
          }),
        )
        .describe('Transactions, most recent first, exactly as returned by get_recent_transactions'),
    }),
  },
  render: ({ props }: { props: Props }) => (
    <div className={ui.card}>
      {props.title && <div className={ui.title}>{props.title}</div>}
      <ul className={styles.list}>
        {props.transactions.map((transaction, index) => (
          <li key={index} className={styles.row}>
            <span className={styles.date}>{transaction.date}</span>
            <span className={styles.label}>
              {transaction.label}
              {transaction.category && <span className={ui.muted}>{transaction.category}</span>}
            </span>
            <span className={transaction.amount < 0 ? styles.debit : styles.credit}>{formatEuros(transaction.amount)}</span>
          </li>
        ))}
      </ul>
    </div>
  ),
}
