import { useMemo, useState } from 'react'
import { Icon } from '../../../components/ui/Icon'
import type { Account, AccountActionId, Transaction, TransactionFilter } from '../types'
import { filterTransactions, formatCurrency } from '../utils/accountFormatters'
import { AccountsError } from './AccountsError'
import { AccountsLoading } from './AccountsLoading'
import { AccountTabs } from './AccountTabs'
import { TransactionFilters } from './TransactionFilters'
import { TransactionList } from './TransactionList'
import styles from '../Accounts.module.css'

type Props = {
  account: Account
  accounts: Account[]
  transactions: Transaction[]
  transactionsLoading: boolean
  transactionsError: string | null
  onRetryTransactions: () => void
  onSelectAccount: (id: string) => void
  onBack: () => void
  onAction?: (action: AccountActionId, account: Account) => void
}

export function AccountDetails({ account, accounts, transactions, transactionsLoading, transactionsError, onRetryTransactions, onSelectAccount, onBack, onAction }: Props) {
  const [filter, setFilter] = useState<TransactionFilter>('all')
  const [notice, setNotice] = useState<string | null>(null)
  const filteredTransactions = useMemo(() => filterTransactions(transactions, filter), [transactions, filter])

  const copyIban = async () => {
    try {
      await navigator.clipboard.writeText(account.demoIban)
      setNotice('IBAN de démonstration copié.')
    } catch {
      setNotice('La copie du presse-papiers n’est pas disponible dans ce navigateur.')
    }
  }

  const handleAction = (action: AccountActionId) => {
    onAction?.(action, account)
  }

  return <div className={styles.details}>
    <button type="button" className={styles.backButton} onClick={onBack}><Icon name="back" size={18} />Retour à mes comptes</button>
    <div className={styles.detailsHeading}><div><span className={styles.eyebrow}>{account.typeLabel.toUpperCase()}</span><h1 id="accounts-title" tabIndex={-1}>{account.name}</h1><p>{account.description}</p></div><span className={styles.statusBadge}><span />{account.status}</span></div>
    <AccountTabs accounts={accounts} activeId={account.id} onSelect={onSelectAccount} />
    <div className={`${styles.detailGrid} ${styles[account.kind]}`}>
      <section className={styles.balancePanel} aria-label="Solde disponible"><div className={styles.balancePanelTop}><span>Solde disponible</span><Icon name={account.kind === 'current' ? 'wallet' : 'savings'} size={20} /></div><p>{formatCurrency(account.balance)}</p><span>Données de démonstration</span></section>
      <section className={styles.ibanPanel}><div><span className={styles.eyebrow}>COORDONNÉES BANCAIRES</span><h2>IBAN</h2><p>{account.maskedIban}</p></div><button type="button" className={styles.copyButton} onClick={copyIban}><Icon name="copy" size={17} />Copier</button><span className={styles.ibanHint}>IBAN fictif fourni pour la démonstration</span></section>
    </div>
    {onAction && <section className={styles.actionsSection}><div className={styles.sectionHeading}><div><h2>Actions sur votre compte</h2><p>Fonctionnalités disponibles dans la démonstration</p></div></div><div className={styles.accountActions}>{account.actions.map((action) => <button key={action.id} type="button" className={styles.accountAction} onClick={() => handleAction(action.id)}><span>{action.id === 'transfer' ? <Icon name="transfer" /> : action.id === 'limits' ? <Icon name="card-lock" /> : action.id === 'advisor' ? <Icon name="calendar" /> : <Icon name="savings" />}</span><strong>{action.label}</strong><small>Démonstration</small></button>)}</div></section>}
    <section className={styles.transactionsSection}><div className={styles.transactionHeader}><div><h2>Dernières opérations</h2><p>Consultez l’activité récente de ce compte.</p></div><span className={styles.transactionCount}><Icon name="clock" size={16} />{transactions.length} opérations</span></div><TransactionFilters value={filter} onChange={setFilter} />
      {transactionsError ? <AccountsError message={transactionsError} onRetry={onRetryTransactions} /> : transactionsLoading ? <AccountsLoading label="Chargement des opérations…" /> : <TransactionList transactions={filteredTransactions} />}
    </section>
    {notice && <div className={styles.notice} role="status"><span>{notice}</span><button type="button" onClick={() => setNotice(null)} aria-label="Fermer le message"><Icon name="close" size={16} /></button></div>}
  </div>
}
