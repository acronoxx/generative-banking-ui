import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react'
import type { VerificationTarget } from '../types'
import styles from '../Cards.module.css'

export function SecurityVerificationDialog({ target, onCancel, onVerified, onVerify, returnFocusRef }: {
  target: VerificationTarget
  onCancel: () => void
  onVerified: () => void
  onVerify: (code: string) => Promise<boolean>
  returnFocusRef: React.RefObject<HTMLElement | null>
}) {
  const [digits, setDigits] = useState<string[]>(Array(6).fill(''))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const fields = useRef<Array<HTMLInputElement | null>>([])
  const previous = useRef<HTMLElement | null>(null)

  useEffect(() => {
    previous.current = returnFocusRef.current ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null)
    fields.current[0]?.focus()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleWindowKey = (event: globalThis.KeyboardEvent) => { if (event.key === 'Escape' && !busy) onCancel() }
    window.addEventListener('keydown', handleWindowKey)
    return () => {
      window.removeEventListener('keydown', handleWindowKey)
      document.body.style.overflow = previousOverflow
      if (previous.current?.isConnected) previous.current.focus()
    }
  }, [busy, onCancel, returnFocusRef])

  const enterDigit = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '').slice(-1)
    setDigits((current) => current.map((digit, position) => position === index ? clean : digit))
    setError('')
    if (clean && index < 5) fields.current[index + 1]?.focus()
  }
  const paste = (event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault()
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (!pasted) return
    const next = Array(6).fill('') as string[]
    pasted.split('').forEach((digit, index) => { next[index] = digit })
    setDigits(next); setError('')
    fields.current[Math.min(pasted.length, 5)]?.focus()
  }
  const keydown = (event: KeyboardEvent<HTMLInputElement>, index: number) => {
    if (event.key === 'Backspace' && !digits[index] && index > 0) { fields.current[index - 1]?.focus() }
    if (event.key === 'ArrowLeft' && index > 0) fields.current[index - 1]?.focus()
    if (event.key === 'ArrowRight' && index < 5) fields.current[index + 1]?.focus()
  }
  const submit = async () => {
    const code = digits.join('')
    if (code.length !== 6 || busy) return
    setBusy(true); setError('')
    try {
      if (await onVerify(code)) { onVerified(); return }
      setError('Code incorrect. Veuillez réessayer.')
      setDigits(Array(6).fill(''))
      window.setTimeout(() => fields.current[0]?.focus(), 0)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'La vérification simulée a échoué.')
      setDigits(Array(6).fill(''))
      window.setTimeout(() => fields.current[0]?.focus(), 0)
    } finally { setBusy(false) }
  }

  return <div className={styles.overlay} onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onCancel() }}><section className={styles.confirmDialog} role="dialog" aria-modal="true" aria-labelledby="security-title" aria-describedby="security-subtitle">
    <span className={styles.dialogIcon}>◈</span><h2 id="security-title">Vérification de sécurité — {target === 'pin' ? 'Code PIN' : 'Cryptogramme CVV'}</h2><p id="security-subtitle">Pour consulter cette donnée fictive, veuillez confirmer votre identité.</p>
    <div className={styles.testCode}><span>Code de test (démonstration)</span><strong>123456</strong></div><label className={styles.otpLabel} htmlFor="card-otp-0">Code de confirmation à 6 chiffres</label><div className={styles.otpFields}>{digits.map((digit, index) => <input key={index} id={`card-otp-${index}`} ref={(element) => { fields.current[index] = element }} type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={1} value={digit} onChange={(event) => enterDigit(index, event.target.value)} onKeyDown={(event) => keydown(event, index)} onPaste={paste} aria-label={`Chiffre ${index + 1} sur 6`} disabled={busy} />)}</div>
    {error && <p className={styles.formError} role="alert">{error}</p>}<footer className={styles.dialogActions}><button className={styles.actionSecondary} onClick={onCancel} disabled={busy}>Annuler</button><button className={styles.primaryButton} onClick={() => { void submit() }} disabled={digits.some((digit) => !digit) || busy}>{busy ? 'Vérification…' : '✓ Vérifier mon identité'}</button></footer>
  </section></div>
}
