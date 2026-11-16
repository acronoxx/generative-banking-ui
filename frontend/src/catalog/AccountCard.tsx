// One account and its balance (data: list_accounts, schema AccountOut).

import { DynamicStringSchema } from '@copilotkit/a2ui-renderer'
import { type CatalogEntry, accountTypeLabel, amount, formatEuros, props } from './schema'
import ui from './catalog.module.css'
import styles from './AccountCard.module.css'

type Props = { accountType: string; maskedIban: string; balance: number | string }

export const AccountCard: CatalogEntry = {
  definition: {
    description:
      'Tile showing one bank account and its balance. Use one AccountCard per account. ' +
      'Bind every value to the list_accounts result, for example {"path": "/tool_result_1/0/balance"}.',
    props: props({
      accountType: DynamicStringSchema.describe('Type of account: bind to account_type'),
      maskedIban: DynamicStringSchema.describe('Masked IBAN: bind to masked_iban'),
      balance: amount.describe('Balance in euros: bind to balance (the page formats it)'),
    }),
  },
  render: ({ props }: { props: Props }) => (
    <div className={`${ui.card} ${styles.account}`}>
      <span className={styles.type}>{accountTypeLabel(props.accountType)}</span>
      <strong className={styles.balance}>{formatEuros(props.balance)}</strong>
      <span className={styles.iban}>{props.maskedIban}</span>
    </div>
  ),
}
