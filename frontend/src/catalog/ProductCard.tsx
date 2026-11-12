// One banking product (data: list_products or get_product_details, schema ProductOut).

import { DynamicStringSchema } from '@copilotkit/a2ui-renderer'
import { type CatalogEntry, props } from './schema'
import ui from './catalog.module.css'
import styles from './ProductCard.module.css'

type Props = { name: string; productType?: string; description: string; monthlyFee: string }

export const ProductCard: CatalogEntry = {
  definition: {
    description: 'Card presenting one banking product and its monthly fee. Use one ProductCard per product.',
    props: props({
      name: DynamicStringSchema.describe('Name of the product'),
      productType: DynamicStringSchema.optional().describe('Type of product, in French, for example « Carte bancaire »'),
      description: DynamicStringSchema.describe('Short description, as returned by the tool'),
      monthlyFee: DynamicStringSchema.describe('Monthly fee formatted in French, for example « 4,90 € / mois » or « Gratuit »'),
    }),
  },
  render: ({ props }: { props: Props }) => (
    <div className={ui.card}>
      {props.productType && <span className={styles.type}>{props.productType}</span>}
      <div className={ui.title}>{props.name}</div>
      <p className={styles.description}>{props.description}</p>
      <strong className={styles.fee}>{props.monthlyFee}</strong>
    </div>
  ),
}
