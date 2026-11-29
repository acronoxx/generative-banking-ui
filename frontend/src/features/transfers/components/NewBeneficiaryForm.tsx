import { useState, type FormEvent } from 'react'
import { isValidIban, normalizeIban } from '../utils/transferValidation'
import styles from '../Transfers.module.css'

export function NewBeneficiaryForm({ onAdd, onCancel }: { onAdd: (input: { fullName: string; iban: string }) => Promise<unknown>; onCancel: () => void }) {
  const [fullName, setFullName] = useState('')
  const [iban, setIban] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = fullName.trim().replace(/\s+/g, ' ')
    const normalized = normalizeIban(iban)
    if (!name) { setError('Saisissez le nom complet du bénéficiaire.'); return }
    if (!isValidIban(normalized)) { setError('Saisissez un IBAN valide avec une clé de contrôle correcte.'); return }
    setSaving(true)
    setError(null)
    try {
      await onAdd({ fullName: name, iban: normalized })
      onCancel()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Le bénéficiaire de démonstration n’a pas pu être ajouté.')
    } finally { setSaving(false) }
  }

  return <form className={styles.newBeneficiary} onSubmit={submit} noValidate>
    <div className={styles.formFields}>
      <label>Nom complet<input autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} aria-invalid={Boolean(error && !fullName.trim())} aria-describedby={error ? 'beneficiary-error' : undefined} /></label>
      <label>IBAN<input autoComplete="off" value={iban} onChange={(event) => setIban(event.target.value)} aria-invalid={Boolean(error && !isValidIban(iban))} aria-describedby={error ? 'beneficiary-error' : undefined} /></label>
    </div>
    <p className={styles.fieldHint}>Le bénéficiaire sera ajouté uniquement aux données locales de démonstration.</p>
    {error && <p id="beneficiary-error" className={styles.fieldError} role="alert">{error}</p>}
    <div className={styles.inlineActions}><button className={styles.textButton} type="button" onClick={onCancel}>Annuler</button><button className={styles.primarySmall} type="submit" disabled={saving}>{saving ? 'Ajout…' : 'Ajouter et sélectionner'}</button></div>
  </form>
}
