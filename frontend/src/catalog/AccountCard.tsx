// One account and its balance (data: list_accounts, schema AccountOut).

import { DynamicStringSchema } from '@copilotkit/a2ui-renderer'
import { type CatalogEntry, props } from './schema'
import ui from './catalog.module.css'
import styles from './AccountCard.module.css'

type Props = { accountType: string; maskedIban: string; balance: string }

export const AccountCard: CatalogEntry = {
  definition: {
    description: 'Tile showing one bank account and its balance. Use one AccountCard per account.',
    props: props({
      accountType: DynamicStringSchema.describe('Type of account, in French, for example « Compte courant » or « Livret A »'),
      maskedIban: DynamicStringSchema.describe('Masked IBAN, exactly as returned by list_accounts'),
      balance: DynamicStringSchema.describe('Balance formatted in French, for example « 1 250,40 € »'),
    }),
  },
  render: ({ props }: { props: Props }) => (
    <div className={`${ui.card} ${styles.account}`}>
      <span className={styles.type}>{props.accountType}</span>
      <strong className={styles.balance}>{props.balance}</strong>
      <span className={styles.iban}>{props.maskedIban}</span>
    </div>
  ),
}
