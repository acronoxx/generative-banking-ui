// Spending per category (data: get_spending_by_category or compare_spending, schema CategorySpending).

import { DynamicStringSchema } from '@copilotkit/a2ui-renderer'
import { type CatalogEntry, formatEuros, props, z } from './schema'
import ui from './catalog.module.css'
import styles from './SpendingChart.module.css'

type Item = { category: string; total: number }
type Props = { title: string; items: Item[] }

export const SpendingChart: CatalogEntry = {
  definition: {
    description: 'Horizontal bar chart of the spending per category over a period.',
    props: props({
      title: DynamicStringSchema.describe('Title with the period, for example « Dépenses d’octobre 2026 »'),
      items: z
        .array(z.object({ category: z.string(), total: z.number().describe('Positive amount in euros') }))
        .describe('Total spent per category, as returned by get_spending_by_category'),
    }),
  },
  render: ({ props }: { props: Props }) => {
    // Bars are proportional to the largest category
    const largest = Math.max(...props.items.map((item) => Math.abs(item.total)), 1)
    return (
      <div className={ui.card}>
        <div className={ui.title}>{props.title}</div>
        <ul className={styles.list}>
          {props.items.map((item) => (
            <li key={item.category} className={styles.row}>
              <span className={styles.category}>{item.category}</span>
              <span className={styles.track} aria-hidden="true">
                <span className={styles.bar} style={{ width: `${(Math.abs(item.total) / largest) * 100}%` }} />
              </span>
              <span className={styles.total}>{formatEuros(Math.abs(item.total))}</span>
            </li>
          ))}
        </ul>
      </div>
    )
  },
}
