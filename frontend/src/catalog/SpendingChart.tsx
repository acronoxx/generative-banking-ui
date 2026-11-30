// Spending per category (data: get_spending_by_category, same fields as CategoryExpense of the backend).

import { DynamicStringSchema } from '@copilotkit/a2ui-renderer'
import { type CatalogEntry, amountValue, bindable, formatEuros, props, z } from './schema'
import ui from './catalog.module.css'
import styles from './SpendingChart.module.css'

// Same fields as CategoryExpense (backend/app/schemas/analytics.py, branch feature/api-rebuild)
type Item = { category_name: string; total: number | string }
type Props = { title: string; items: Item[] }

export const SpendingChart: CatalogEntry = {
  definition: {
    description:
      'Horizontal bar chart of the spending per category over a period. ' +
      'Bind items to the whole get_spending_by_category result, for example {"path": "/tool_result_1"}.',
    props: props({
      title: DynamicStringSchema.describe('Title with the period, for example « Dépenses d’octobre 2026 »'),
      items: bindable(z.array(z.object({ category_name: z.string(), total: amountValue }))).describe(
        'Total per category: bind to the get_spending_by_category result',
      ),
    }),
  },
  render: ({ props }: { props: Props }) => {
    const totals = props.items.map((item) => Math.abs(Number(item.total)))
    // Bars are proportional to the largest category
    const largest = Math.max(...totals, 1)
    return (
      <div className={ui.card}>
        <div className={ui.title}>{props.title}</div>
        <ul className={styles.list}>
          {props.items.map((item, index) => (
            <li key={item.category_name} className={styles.row}>
              <span className={styles.category}>{item.category_name}</span>
              <span className={styles.track} aria-hidden="true">
                <span className={styles.bar} style={{ width: `${(totals[index] / largest) * 100}%` }} />
              </span>
              <span className={styles.total}>{formatEuros(totals[index])}</span>
            </li>
          ))}
        </ul>
      </div>
    )
  },
}
