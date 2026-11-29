import type { TransactionFilter } from '../types'
import styles from '../Accounts.module.css'

const filters: { id: TransactionFilter; label: string }[] = [
  { id: 'all', label: 'Toutes' }, { id: 'income', label: 'Entrées +' },
  { id: 'expense', label: 'Sorties −' }, { id: 'this-month', label: 'Ce mois-ci' },
]

export function TransactionFilters({ value, onChange }: { value: TransactionFilter; onChange: (filter: TransactionFilter) => void }) {
  return <div className={styles.filters} role="group" aria-label="Filtrer les opérations">
    {filters.map((filter) => <button key={filter.id} type="button" aria-pressed={value === filter.id} className={value === filter.id ? styles.activeFilter : ''} onClick={() => onChange(filter.id)}>{filter.label}</button>)}
  </div>
}
