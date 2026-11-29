import { Icon } from '../../components/ui/Icon'
import { AccountsError } from './components/AccountsError'
import { AccountsLoading } from './components/AccountsLoading'
import { AccountDetails } from './components/AccountDetails'
import { AccountsOverview } from './components/AccountsOverview'
import { useAccounts } from './hooks/useAccounts'
import { defaultAccountsService } from './services/accounts.service'
import type { AccountActionId, AccountConsultationProps } from './types'
import styles from './Accounts.module.css'

export function AccountConsultation({ initialAccountId, initialView, onBack, onAction, service = defaultAccountsService }: AccountConsultationProps) {
  const accountsState = useAccounts(service, initialAccountId, initialView)

  const handleAction = (action: AccountActionId, accountId?: string) => {
    const account = accountId ? accountsState.accounts.find((item) => item.id === accountId) : accountsState.accounts.find((item) => item.kind === 'current') ?? accountsState.accounts[0]
    if (account && onAction) onAction(action, account, accountId ? 'details' : 'overview')
  }

  return <main className={`page-container ${styles.main}`} aria-labelledby="accounts-title">
    <div className={styles.moduleToolbar}><span><Icon name="bank" size={17} />Consultation des comptes</span><button type="button" onClick={onBack ?? (() => { window.location.hash = '#/accueil' })}><Icon name="back" size={17} />{onBack ? 'Retour' : 'Retour à l’accueil'}</button></div>
    {accountsState.accountsLoading ? <AccountsLoading /> : accountsState.accountsError ? <AccountsError message={accountsState.accountsError} onRetry={accountsState.retryAccounts} /> : accountsState.activeAccount ? <AccountDetails
      key={accountsState.activeAccount.id}
      account={accountsState.activeAccount}
      accounts={accountsState.accounts}
      transactions={accountsState.transactions}
      transactionsLoading={accountsState.transactionsLoading}
      transactionsError={accountsState.transactionsError}
      onRetryTransactions={accountsState.retryTransactions}
      onSelectAccount={accountsState.setActiveAccountId}
      onBack={() => accountsState.setActiveAccountId(null)}
      onAction={onAction ? (action, account) => handleAction(action, account.id) : undefined}
    /> : accountsState.accounts.length ? <AccountsOverview accounts={accountsState.accounts} onSelect={accountsState.setActiveAccountId} onAction={onAction ? (action) => handleAction(action) : undefined} /> : <div className={styles.empty} role="status"><strong>Aucun compte disponible</strong></div>}
  </main>
}
