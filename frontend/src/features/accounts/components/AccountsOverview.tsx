import { Icon } from '../../../components/ui/Icon'
import type { Account, AccountActionId } from '../types'
import { AccountCard } from './AccountCard'
import { AccountSummary } from './AccountSummary'
import styles from '../Accounts.module.css'

type Props = { accounts: Account[]; onSelect: (id: string) => void; onAction?: (action: AccountActionId) => void }

export function AccountsOverview({ accounts, onSelect, onAction }: Props) {
  return <div className={styles.overview}>
    <div className={styles.pageHeading}><div><span className={styles.eyebrow}>ESPACE BANCAIRE</span><h1 id="accounts-title" tabIndex={-1}>Mes comptes bancaires</h1><p>Retrouvez en un coup d’œil vos comptes et leurs dernières activités.</p></div><span className={styles.secureNote}><Icon name="shield" size={17} /> Espace de démonstration</span></div>
    <AccountSummary accounts={accounts} />
    <section className={styles.accountsSection} aria-labelledby="your-accounts-title"><div className={styles.sectionHeading}><div><h2 id="your-accounts-title">Vos comptes</h2><p>{accounts.length} comptes disponibles</p></div><span className={styles.sectionSide}>Mis à jour à l’ouverture</span></div>
      <div className={styles.accountGrid}>{accounts.map((account) => <AccountCard key={account.id} account={account} onSelect={onSelect} />)}</div>
    </section>
    {onAction && <section className={styles.quickActions} aria-labelledby="quick-actions-title"><div className={styles.sectionHeading}><div><h2 id="quick-actions-title">Actions rapides</h2><p>Accédez à vos services bancaires</p></div></div>
      <div className={styles.quickGrid}>
        <QuickAction icon="transfer" label="Effectuer un virement" onClick={() => onAction('transfer')} />
        <QuickAction icon="calendar" label="Prendre rendez-vous" onClick={() => onAction('advisor')} />
      </div>
    </section>}
  </div>
}

function QuickAction({ icon, label, onClick }: { icon: 'transfer' | 'calendar'; label: string; onClick: () => void }) {
  return <button type="button" className={styles.quickAction} onClick={onClick}><span><Icon name={icon} size={20} /></span><strong>{label}</strong><Icon name="arrow-right" size={17} /></button>
}
