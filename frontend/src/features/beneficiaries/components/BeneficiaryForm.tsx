import { useState, type FormEvent } from 'react'
import type { BeneficiaryInput, ManagedBeneficiary } from '../types'
import { formatIban, normalizeIban, validateIban } from '../utils'
import styles from '../Beneficiaries.module.css'

const banks = ['Banque Populaire', 'BNP Paribas', 'Crédit Agricole', 'Société Générale', 'La Banque Postale', 'Caisse d’Épargne', 'Autre']

export function BeneficiaryForm({ beneficiary, availableBanks, onSave, onCancel }: {
  beneficiary?: ManagedBeneficiary
  availableBanks: string[]
  onSave: (input: BeneficiaryInput) => Promise<unknown>
  onCancel: () => void
}) {
  const [name, setName] = useState(beneficiary?.fullName ?? '')
  const [bank, setBank] = useState(beneficiary?.bankName ?? '')
  const [iban, setIban] = useState(beneficiary ? formatIban(beneficiary.iban) : '')
  const [nickname, setNickname] = useState(beneficiary?.nickname ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [serviceError, setServiceError] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const next: Record<string, string> = {}
    if (!name.trim()) next.name = 'Saisissez le nom complet du bénéficiaire.'
    if (!bank) next.bank = 'Sélectionnez un établissement bancaire.'
    if (!normalizeIban(iban)) next.iban = 'Saisissez un IBAN.'
    else if (!validateIban(iban)) next.iban = 'Cet IBAN est invalide. Vérifiez son format et sa clé de contrôle.'
    setErrors(next)
    setServiceError('')
    if (Object.keys(next).length) return
    setSaving(true)
    try {
      await onSave({ fullName: name.trim().replace(/\s+/g, ' '), bankName: bank, iban: normalizeIban(iban), nickname: nickname.trim() || undefined, ...(beneficiary?.createdAt ? { createdAt: beneficiary.createdAt } : {}), ...(beneficiary?.bic ? { bic: beneficiary.bic } : {}) })
    } catch (reason) {
      setServiceError(reason instanceof Error ? reason.message : 'La sauvegarde a échoué. Réessayez.')
      setSaving(false)
    }
  }

  return <main className={styles.formPage}>
    <button type="button" className={styles.backLink} onClick={onCancel}>← Retour à mes bénéficiaires</button>
    <section className={styles.formCard}>
      <header className={styles.formHeader}><span className={styles.gradientBar} /><h1>{beneficiary ? 'Modifier le bénéficiaire' : 'Ajouter un bénéficiaire'}</h1><p>Renseignez les coordonnées bancaires {beneficiary ? 'du bénéficiaire.' : 'du nouveau bénéficiaire.'}</p></header>
      <form className={styles.fields} onSubmit={(event) => { void submit(event) }} noValidate>
        <label htmlFor="beneficiary-name">Nom complet <span>*</span></label>
        <input id="beneficiary-name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="ex. Paul Martin ou SCI Immobilière" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'name-error' : undefined} />
        {errors.name && <p id="name-error" className={styles.fieldError} role="alert">{errors.name}</p>}
        <label htmlFor="beneficiary-bank">Établissement bancaire <span>*</span></label>
        <select id="beneficiary-bank" value={bank} onChange={(event) => setBank(event.target.value)} aria-invalid={Boolean(errors.bank)} aria-describedby={errors.bank ? 'bank-error' : undefined}>
          <option value="">Sélectionner un établissement…</option>
          {[...new Set([...banks, ...availableBanks])].map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        {errors.bank && <p id="bank-error" className={styles.fieldError} role="alert">{errors.bank}</p>}
        <label htmlFor="beneficiary-iban">Numéro IBAN (format SEPA) <span>*</span><small>Format : FR76 •••• •••• •••• •••• ••••</small></label>
        <input id="beneficiary-iban" autoComplete="off" inputMode="text" value={iban} onChange={(event) => setIban(formatIban(event.target.value))} placeholder="FR76 1020 7000 3612 3456 7894 321" aria-invalid={Boolean(errors.iban)} aria-describedby={errors.iban ? 'iban-error' : 'iban-help'} />
        {errors.iban ? <p id="iban-error" className={styles.fieldError} role="alert">{errors.iban}</p> : <p id="iban-help" className={styles.fieldHint}>Les espaces sont ignorés. Le contrôle IBAN est vérifié avant l’enregistrement.</p>}
        <label htmlFor="beneficiary-nickname">Nom personnalisé / surnom <small>(facultatif)</small></label>
        <input id="beneficiary-nickname" value={nickname} onChange={(event) => setNickname(event.target.value)} placeholder="ex. Loyer & charges, Famille, Colocation" />
        <p className={styles.fieldHint}>Facilite la reconnaissance rapide lors de vos virements réguliers.</p>
        {serviceError && <p className={styles.serviceError} role="alert">{serviceError}</p>}
        <footer className={styles.formActions}><button type="button" className={styles.secondaryButton} onClick={onCancel} disabled={saving}>Annuler</button><button type="submit" className={styles.primaryButton} disabled={saving}>{saving ? 'Enregistrement…' : '✓  Enregistrer le bénéficiaire'}</button></footer>
      </form>
    </section>
  </main>
}
