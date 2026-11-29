import type { Account } from '../types'
import styles from '../Accounts.module.css'

export function AccountTabs({ accounts, activeId, onSelect }: { accounts: Account[]; activeId: string; onSelect: (id: string) => void }) {
  return <div className={styles.accountTabs} role="tablist" aria-label="Choisir un compte">
    {accounts.map((account) => <button key={account.id} type="button" role="tab" aria-selected={activeId === account.id} className={activeId === account.id ? styles.activeTab : ''} onClick={() => onSelect(account.id)}>{account.name}</button>)}
  </div>
}
