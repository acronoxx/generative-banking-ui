import { useCallback, useEffect, useRef, useState } from 'react'
import { CardConfirmationDialog } from './components/CardConfirmationDialog'
import { CardDetails } from './components/CardDetails'
import { CardLimitsForm } from './components/CardLimitsForm'
import { CardPinView } from './components/CardPinView'
import { CardsOverview } from './components/CardsOverview'
import { SecurityVerificationDialog } from './components/SecurityVerificationDialog'
import { useCards } from './hooks/useCards'
import { defaultCardsService } from './services/cards.service'
import type { BankCard, CardLimits, CardManagementUICommand, CardSettings, CardView, CardsService, VerificationTarget } from './types'
import styles from './Cards.module.css'

export interface CardManagementProps extends NonNullable<CardManagementUICommand['props']> {
  service?: CardsService
}

export function CardManagement({ service = defaultCardsService, initialCardId, initialView = 'overview' }: CardManagementProps) {
  const manager = useCards(service)
  const [view, setView] = useState<CardView>(initialView === 'block' ? 'details' : initialView)
  const [selectedId, setSelectedId] = useState<string | null>(initialCardId ?? 'visa-premier')
  const [showInitialBlock, setShowInitialBlock] = useState(initialView === 'block')
  const [pendingAction, setPendingAction] = useState<'block' | 'unblock' | null>(null)
  const [verificationTarget, setVerificationTarget] = useState<VerificationTarget | null>(null)
  const [revealedTarget, setRevealedTarget] = useState<VerificationTarget | null>(null)
  const [secondsLeft, setSecondsLeft] = useState(20)
  const [busyCardId, setBusyCardId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [operationError, setOperationError] = useState('')
  const verifyButtonRef = useRef<HTMLButtonElement>(null)
  const cvvButtonRef = useRef<HTMLButtonElement>(null)
  const selectedCard = manager.cards.find((card) => card.id === selectedId) ?? null
  const selectedIsActive = manager.cards.filter((card) => !card.blocked).length

  const hideSensitive = useCallback(() => { setRevealedTarget(null); setSecondsLeft(20) }, [])
  const changeView = (next: CardView) => { hideSensitive(); setVerificationTarget(null); setView(next) }
  useEffect(() => {
    if (!revealedTarget) return
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') { hideSensitive(); return }
      setSecondsLeft((remaining) => Math.max(0, remaining - 1))
    }, 1000)
    const expiration = window.setTimeout(() => { setRevealedTarget(null); setSecondsLeft(20); setNotice('La donnée fictive a été masquée automatiquement.') }, 20_000)
    const onVisibilityChange = () => { if (document.visibilityState !== 'visible') hideSensitive() }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => { window.clearInterval(interval); window.clearTimeout(expiration); document.removeEventListener('visibilitychange', onVisibilityChange) }
  }, [revealedTarget, hideSensitive])
  useEffect(() => {
    const timeout = notice ? window.setTimeout(() => setNotice(''), 4500) : undefined
    return () => { if (timeout) window.clearTimeout(timeout) }
  }, [notice])

  const runCardMutation = async (card: BankCard, action: () => Promise<BankCard>, success: string) => {
    setBusyCardId(card.id); setOperationError('')
    try { await action(); setNotice(success); return true }
    catch (error) { const message = error instanceof Error ? error.message : 'L’opération simulée a échoué.'; setOperationError(message); throw error }
    finally { setBusyCardId(null) }
  }
  const requestToggleBlock = (card: BankCard) => { hideSensitive(); setVerificationTarget(null); setSelectedId(card.id); setPendingAction(card.blocked ? 'unblock' : 'block') }
  const confirmToggleBlock = async () => {
    if (!selectedCard) return
    const action = pendingAction ?? (showInitialBlock ? (selectedCard.blocked ? 'unblock' : 'block') : null)
    if (!action) return
    const updated = await runCardMutation(selectedCard, () => manager.setBlocked(selectedCard.id, action === 'block'), action === 'block' ? `${selectedCard.brand} a été bloquée.` : `${selectedCard.brand} est de nouveau active.`)
    if (updated) { hideSensitive(); setPendingAction(null); setShowInitialBlock(false) }
  }
  const changeSetting = async (card: BankCard, key: keyof CardSettings, value: boolean) => {
    const settings: CardSettings = { ...card.settings, [key]: value }
    try { await runCardMutation(card, () => manager.updateSettings(card.id, settings), 'Préférence d’usage mise à jour.') }
    catch { /* The inline status keeps the previous mock setting visible. */ }
  }
  const updateLimits = async (limits: CardLimits) => {
    if (!selectedCard) return
    await runCardMutation(selectedCard, () => manager.updateLimits(selectedCard.id, limits), 'Les plafonds ont été mis à jour.')
    changeView('details')
  }
  const verifySensitive = async (code: string) => service.verifySecurityCode(code)
  const onVerified = () => {
    const target = verificationTarget
    setVerificationTarget(null)
    if (target) { setSecondsLeft(20); setRevealedTarget(target); setNotice(`Vérification fictive réussie. Le ${target.toUpperCase()} sera masqué dans 20 secondes.`) }
  }

  if (manager.loading && !manager.cards.length) return <main className={styles.state}><span className={styles.spinner} /><p>Chargement des cartes de démonstration…</p></main>
  if (manager.error && !manager.cards.length) return <main className={styles.state}><h1>Les cartes ne sont pas disponibles</h1><p role="alert">{manager.error}</p><button className={styles.primaryButton} onClick={manager.reload}>Réessayer</button></main>

  return <div className={styles.module}>
    {operationError && <div className={styles.errorBanner} role="alert">{operationError}<button onClick={() => setOperationError('')} aria-label="Fermer le message d’erreur">×</button></div>}
    {view === 'overview' && <CardsOverview cards={manager.cards} initialCardId={selectedId ?? undefined} busyCardId={busyCardId} onManage={(card) => { setSelectedId(card.id); changeView('details') }} onToggleBlock={requestToggleBlock} onSettingChange={(card, key, value) => { void changeSetting(card, key, value) }} />}
    {view === 'details' && selectedCard && <CardDetails card={selectedCard} activeCount={selectedIsActive} cvvSeconds={secondsLeft} cvvRevealed={revealedTarget === 'cvv'} cvvTriggerRef={cvvButtonRef} onBack={() => changeView('overview')} onPin={() => { if (!selectedCard.blocked) changeView('pin') }} onLimits={() => { if (!selectedCard.blocked) changeView('limits') }} onToggleBlock={() => requestToggleBlock(selectedCard)} onRevealCvv={() => { if (!selectedCard.blocked) { setVerificationTarget('cvv'); setNotice('') } }} />}
    {view === 'pin' && selectedCard && <CardPinView card={selectedCard} activeCount={selectedIsActive} revealed={revealedTarget === 'pin'} secondsLeft={secondsLeft} verifyButtonRef={verifyButtonRef} onBack={() => changeView('details')} onVerify={() => { if (!selectedCard.blocked) { setVerificationTarget('pin'); setNotice('') } }} onHide={hideSensitive} />}
    {view === 'limits' && selectedCard && (selectedCard.blocked ? <main className={styles.state}><p>Débloquez cette carte avant de modifier ses plafonds.</p><button className={styles.actionSecondary} onClick={() => changeView('details')}>Retour à la carte</button></main> : <CardLimitsForm card={selectedCard} activeCount={selectedIsActive} onBack={() => changeView('details')} onConfirm={updateLimits} />)}
    {view !== 'overview' && !selectedCard && <main className={styles.state}><p>Cette carte est introuvable.</p><button className={styles.actionSecondary} onClick={() => changeView('overview')}>Retour à mes cartes</button></main>}
    {(pendingAction || showInitialBlock) && selectedCard && <CardConfirmationDialog card={selectedCard} action={pendingAction ?? (selectedCard.blocked ? 'unblock' : 'block')} onCancel={() => { setPendingAction(null); setShowInitialBlock(false) }} onConfirm={confirmToggleBlock} />}
    {verificationTarget && selectedCard && <SecurityVerificationDialog key={`${selectedCard.id}-${verificationTarget}`} target={verificationTarget} onCancel={() => setVerificationTarget(null)} onVerified={onVerified} onVerify={verifySensitive} returnFocusRef={verificationTarget === 'pin' ? verifyButtonRef : cvvButtonRef} />}
    {notice && <div className={styles.toast} role="status">✓ &nbsp;{notice}<button onClick={() => setNotice('')} aria-label="Fermer la notification">×</button></div>}
  </div>
}
