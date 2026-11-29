import { useEffect, useRef, useState } from 'react'
import type { BankCard } from '../types'
import styles from '../Cards.module.css'

export function CardConfirmationDialog({ card, action, onCancel, onConfirm }: {
  card: BankCard
  action: 'block' | 'unblock'
  onCancel: () => void
  onConfirm: () => Promise<void>
}) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  const previous = useRef<HTMLElement | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    previous.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    cancelRef.current?.focus()
    const handleKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && !busy) onCancel() }
    window.addEventListener('keydown', handleKey)
    return () => { window.removeEventListener('keydown', handleKey); if (previous.current?.isConnected) previous.current.focus() }
  }, [busy, onCancel])
  const submit = async () => {
    setBusy(true); setError('')
    try { await onConfirm() } catch (reason) { setError(reason instanceof Error ? reason.message : 'L’opération simulée a échoué.'); setBusy(false) }
  }
  const blocking = action === 'block'
  return <div className={styles.overlay} onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onCancel() }}><section className={styles.confirmDialog} role="alertdialog" aria-modal="true" aria-labelledby="card-confirm-title" aria-describedby="card-confirm-description">
    <span className={`${styles.dialogIcon} ${blocking ? styles.orangeIcon : styles.greenIcon}`}>{blocking ? '!' : '✓'}</span><h2 id="card-confirm-title">{blocking ? 'Bloquer cette carte ?' : 'Débloquer cette carte ?'}</h2><p id="card-confirm-description">{blocking ? 'Cette action suspendra les paiements et retraits de' : 'Cette action réactivera les paiements et retraits de'} <strong>{card.brand}</strong> se terminant par <strong>•••• {card.lastFour}</strong>.</p>{error && <p className={styles.formError} role="alert">{error}</p>}
    <footer className={styles.dialogActions}><button ref={cancelRef} className={styles.actionSecondary} onClick={onCancel} disabled={busy}>Annuler</button><button className={blocking ? styles.lockButton : styles.unlockButton} onClick={() => { void submit() }} disabled={busy}>{busy ? 'Veuillez patienter…' : blocking ? 'Confirmer le blocage' : 'Confirmer le déblocage'}</button></footer>
  </section></div>
}
