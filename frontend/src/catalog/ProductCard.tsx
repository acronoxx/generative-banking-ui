// One banking product (data: list_products or get_product_details, schema ProductOut).

import { DynamicStringSchema } from '@copilotkit/a2ui-renderer'
import { type CatalogEntry, amount, formatEuros, productTypeLabel, props } from './schema'
import ui from './catalog.module.css'
import styles from './ProductCard.module.css'

type Props = { name: string; productType?: string; description?: string | null; monthlyFee: number | string }

export const ProductCard: CatalogEntry = {
  definition: {
    description:
      'Card presenting one banking product and its monthly fee. Use one ProductCard per product. ' +
      'Bind every value to the list_products result, for example {"path": "/tool_result_1/0/monthly_fee"}.',
    props: props({
      name: DynamicStringSchema.describe('Name of the product: bind to name'),
      productType: DynamicStringSchema.optional().describe('Type of product: bind to product_type'),
      description: DynamicStringSchema.optional().describe('Short description: bind to description'),
      monthlyFee: amount.describe('Monthly fee in euros: bind to monthly_fee (the page formats it)'),
    }),
  },
  render: ({ props }: { props: Props }) => (
    <div className={`${ui.card} ${styles.product}`}>
      <div className={styles.heading}>
        {props.productType && <span className={styles.type}>{productTypeLabel(props.productType)}</span>}
        <span className={styles.fee}>
          {Number(props.monthlyFee) === 0 ? <strong>Gratuit</strong> : <><small>par mois</small><strong>{formatEuros(props.monthlyFee)}</strong></>}
        </span>
      </div>
      <div className={ui.title}>{props.name}</div>
      {props.description && <p className={styles.description}>{props.description}</p>}
    </div>
  ),
}
