import { useState, type FormEvent } from 'react'
import { Icon } from '../../../components/ui/Icon'
import { formatCents } from '../utils/transferValidation'
import styles from '../Transfers.module.css'

export function TransferConfirmation({ amountCents, error, loading, onCancel, onConfirm }: {
  amountCents: number
  error: string | null
  loading: boolean
  onCancel: () => void
  onConfirm: (code: string) => void
}) {
  const [code, setCode] = useState('')
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); onConfirm(code) }
  return <section className={styles.centeredStage} aria-labelledby="transfer-confirm-title">
    <form className={styles.confirmCard} onSubmit={submit}>
      <span className={styles.confirmIcon}><Icon name="card-lock" size={25} /></span>
      <span className={styles.eyebrow}>ÉTAPE 3 SUR 4</span><h2 id="transfer-confirm-title">Sécurisez votre virement</h2>
      <p className={styles.stageLead}>Pour cette démonstration, saisissez le code fictif affiché ci-dessous. Aucun SMS ni service bancaire n’est utilisé.</p>
      <div className={styles.simulationBanner}><strong>Vérification simulée — mode démonstration</strong><span>Code de test : <b>246810</b></span></div>
      <label className={styles.codeLabel} htmlFor="transfer-demo-code">Code de confirmation à 6 chiffres</label>
      <input id="transfer-demo-code" className={styles.codeInput} type="text" inputMode="numeric" autoComplete="off" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} aria-describedby={error ? 'transfer-code-help transfer-code-error' : 'transfer-code-help'} aria-invalid={Boolean(error)} />
      <span id="transfer-code-help" className={styles.fieldHint}>Montant à débiter : {formatCents(amountCents)}</span>
      {error && <p id="transfer-code-error" className={styles.fieldError} role="alert">{error}</p>}
      <div className={styles.stageActions}><button type="button" className={styles.secondaryButton} onClick={onCancel} disabled={loading}>Annuler</button><button type="submit" className={styles.primaryButton} disabled={loading || code.length !== 6}>{loading ? 'Vérification…' : 'Signer et émettre le virement'}</button></div>
      {loading && <p className={styles.loadingText} role="status">Vérification du code de démonstration…</p>}
    </form>
  </section>
}
