import { useState } from 'react'
import type { Beneficiary } from '../types'
import { NewBeneficiaryForm } from './NewBeneficiaryForm'
import styles from '../Transfers.module.css'

export function BeneficiarySelector({ beneficiaries, selectedId, sourceAccountId, onSelect, onAdd, errors }: {
  beneficiaries: Beneficiary[]
  selectedId: string
  sourceAccountId: string
  onSelect: (id: string) => void
  onAdd: (input: Pick<Beneficiary, 'fullName' | 'iban'>) => Promise<unknown>
  errors: string[]
}) {
  const [showForm, setShowForm] = useState(false)
  const externalBeneficiaries = beneficiaries.filter((beneficiary) => beneficiary.kind !== 'internal')
  const internalBeneficiaries = beneficiaries.filter((beneficiary) => beneficiary.kind === 'internal' && beneficiary.targetAccountId !== sourceAccountId)
  return <fieldset className={styles.fieldset}>
    <legend><span>2</span>Bénéficiaire</legend>
    <div className={styles.beneficiaryList}>
      <strong className={styles.beneficiaryGroupTitle}>Bénéficiaires externes</strong>
      {externalBeneficiaries.map((beneficiary) => <button key={beneficiary.id} type="button" aria-pressed={selectedId === beneficiary.id} className={`${styles.beneficiaryCard} ${selectedId === beneficiary.id ? styles.selectedCard : ''}`} onClick={() => onSelect(beneficiary.id)}>
        <span className={styles.avatar}>{beneficiary.fullName.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</span><span className={styles.beneficiaryInfo}><strong>{beneficiary.fullName}</strong><small>{beneficiary.bankName}</small></span><span className={styles.radioMark} aria-hidden="true" />
      </button>)}
      <strong className={styles.beneficiaryGroupTitle}>Entre mes comptes</strong>
      {internalBeneficiaries.map((beneficiary) => <button key={beneficiary.id} type="button" aria-pressed={selectedId === beneficiary.id} className={`${styles.beneficiaryCard} ${selectedId === beneficiary.id ? styles.selectedCard : ''}`} onClick={() => onSelect(beneficiary.id)}>
        <span className={styles.avatar}>S</span><span className={styles.beneficiaryInfo}><strong>{beneficiary.fullName}</strong><small>{beneficiary.bankName}</small></span><span className={styles.radioMark} aria-hidden="true" />
      </button>)}
      <button type="button" className={styles.addBeneficiary} onClick={() => setShowForm((visible) => !visible)} aria-expanded={showForm}>＋ Nouveau bénéficiaire</button>
    </div>
    {showForm && <NewBeneficiaryForm onAdd={onAdd} onCancel={() => setShowForm(false)} />}
    {errors.filter((error) => error.includes('bénéficiaire')).map((error) => <p key={error} className={styles.fieldError} role="alert">{error}</p>)}
  </fieldset>
}
