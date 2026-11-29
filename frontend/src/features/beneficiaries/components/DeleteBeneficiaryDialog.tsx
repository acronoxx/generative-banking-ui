import { useEffect, useRef, useState } from 'react'
import type { ManagedBeneficiary } from '../types'
import styles from '../Beneficiaries.module.css'

export function DeleteBeneficiaryDialog({ beneficiary, onCancel, onConfirm }: {
  beneficiary: ManagedBeneficiary
  onCancel: () => void
  onConfirm: () => Promise<void>
}) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    cancelRef.current?.focus()
    return () => { if (previousFocusRef.current?.isConnected) previousFocusRef.current.focus() }
  }, [])
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onCancel()
      if (event.key === 'Tab') {
        const controls = dialogRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
        if (!controls?.length) return
        const first = controls[0]
        const last = controls[controls.length - 1]
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
      }
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [busy, onCancel])
  const confirm = async () => {
    setBusy(true); setError('')
    try { await onConfirm() } catch (reason) { setError(reason instanceof Error ? reason.message : 'La suppression a échoué.'); setBusy(false) }
  }
  return <div className={styles.overlay} onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onCancel() }}><section ref={dialogRef} className={styles.dialog} role="alertdialog" aria-modal="true" aria-labelledby="delete-title" aria-describedby="delete-description" tabIndex={-1}>
    <span className={styles.dialogIcon}>!</span><h2 id="delete-title">Supprimer ce bénéficiaire ?</h2><p id="delete-description">Êtes-vous sûr de vouloir supprimer <strong>{beneficiary.fullName}</strong> de votre liste de bénéficiaires ?</p>{error && <p className={styles.serviceError} role="alert">{error}</p>}
    <footer><button ref={cancelRef} className={styles.secondaryButton} onClick={onCancel} disabled={busy}>Annuler</button><button className={styles.dangerButton} onClick={() => { void confirm() }} disabled={busy}>{busy ? 'Suppression…' : 'Confirmer la suppression'}</button></footer>
  </section></div>
}
