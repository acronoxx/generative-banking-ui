import { Icon } from '../../../components/ui/Icon'
import type { Account } from '../../accounts/types'
import type { TransferRules } from '../types'
import { formatCurrency } from '../../accounts/utils/accountFormatters'
import styles from '../Transfers.module.css'

export function SourceAccountSelector({ accounts, rules, selectedId, onSelect, errors }: {
  accounts: Account[]
  rules: Record<string, TransferRules | null>
  selectedId: string
  onSelect: (id: string) => void
  errors: string[]
}) {
  return <fieldset className={styles.fieldset}>
    <legend><span>1</span>Compte à débiter</legend>
    <div className={styles.sourceGrid}>
      {accounts.map((account) => {
        const transferRules = rules[account.id]
        const eligible = transferRules?.eligibleForExternalTransfers === true || transferRules?.eligibleForInternalTransfers === true
        return <button key={account.id} type="button" disabled={!eligible} aria-pressed={selectedId === account.id} className={`${styles.sourceCard} ${selectedId === account.id ? styles.selectedCard : ''} ${!eligible ? styles.ineligibleCard : ''}`} onClick={() => onSelect(account.id)}>
          <span className={styles.sourceCardTop}><Icon name={account.kind === 'current' ? 'wallet' : 'savings'} size={19} /><span>{selectedId === account.id ? 'Sélectionné' : transferRules?.eligibleForExternalTransfers ? 'Sélectionner' : eligible ? 'Interne uniquement' : 'Non éligible'}</span></span>
          <strong>{account.name}</strong><small>{account.maskedIban}</small><span className={styles.sourceBalance}>{formatCurrency(account.balance)}</span>
        </button>
      })}
    </div>
    {!accounts.length && <p className={styles.fieldError} role="status">Aucun compte n’est disponible pour un virement.</p>}
    <p className={styles.fieldHint}>Le Livret A accepte uniquement les virements entre vos propres comptes dans cette démonstration.</p>
    {errors.filter((error) => error.includes('compte') || error.includes('éligible')).map((error) => <p key={error} className={styles.fieldError} role="alert">{error}</p>)}
  </fieldset>
}
