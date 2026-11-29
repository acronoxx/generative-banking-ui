import type { ManagedBeneficiary } from '../types'
import { initials, maskIban } from '../utils'
import styles from '../Beneficiaries.module.css'

export function BeneficiaryDetails({ beneficiary, onBack, onEdit, onDelete, onTransfer }: {
  beneficiary: ManagedBeneficiary
  onBack: () => void
  onEdit: () => void
  onDelete: () => void
  onTransfer?: (beneficiary: ManagedBeneficiary) => void
}) {
  return <main className={styles.detailPage}><button className={styles.backLink} onClick={onBack}>← Retour à mes bénéficiaires</button><section className={styles.detailCard}>
    <span className={styles.gradientBar} /><header className={styles.detailHeader}><span className={styles.avatarLarge}>{initials(beneficiary.fullName)}</span><div><h1>{beneficiary.fullName}</h1><p>{beneficiary.bankName}</p>{beneficiary.nickname && <span className={styles.nickname}>{beneficiary.nickname}</span>}</div></header>
    <dl className={styles.detailList}><div><dt>IBAN du compte</dt><dd className={styles.detailIban}>{maskIban(beneficiary.iban)}</dd></div>{beneficiary.bic && <div><dt>BIC</dt><dd>{beneficiary.bic}</dd></div>}{beneficiary.createdAt && <div><dt>Date d’enregistrement</dt><dd>{new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' }).format(new Date(beneficiary.createdAt))}</dd></div>}</dl>
    <footer className={styles.detailActions}>{onTransfer && <button className={styles.primaryButton} onClick={() => onTransfer(beneficiary)}>Effectuer un virement</button>}<button className={styles.secondaryButton} onClick={onEdit}>Modifier</button><button className={styles.dangerButton} onClick={onDelete}>Supprimer</button></footer>
  </section></main>
}
