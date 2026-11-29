import type { BankCard } from '../types'
import type { RefObject } from 'react'
import styles from '../Cards.module.css'

export function CardPinView({ card, activeCount, revealed, secondsLeft, verifyButtonRef, onBack, onVerify, onHide }: {
  card: BankCard
  activeCount: number
  revealed: boolean
  secondsLeft: number
  verifyButtonRef: RefObject<HTMLButtonElement | null>
  onBack: () => void
  onVerify: () => void
  onHide: () => void
}) {
  const percent = revealed ? Math.max(0, secondsLeft / 20 * 100) : 0
  return <main className={styles.main}>
    <div className={styles.content}>
      <nav className={styles.breadcrumb} aria-label="Fil d’Ariane"><span>Espace Cartes</span><i>/</i><span>Tableau de bord</span><i>/</i><strong>Code secret PIN</strong></nav>
      <header className={styles.headingSmall}><div><span className={styles.gradientBar} /><div className={styles.titleLine}><h1>Mes cartes bancaires</h1><span className={styles.activeCount}>{activeCount} active{activeCount === 1 ? '' : 's'}</span></div><p>Consultez et gérez vos cartes de paiement, vos plafonds et votre sécurité en toute autonomie.</p></div></header>
      <button className={styles.backLink} onClick={onBack}>← Retour aux détails de la carte</button>
      <section className={styles.pinPanel} aria-labelledby="pin-view-title"><span className={styles.demoNotice}>◉ &nbsp;Environnement de démonstration — code test</span><span className={styles.pinIcon} aria-hidden="true">⠿</span><h2 id="pin-view-title">Consulter mon code PIN</h2><p>Visualisez le code secret à 4 chiffres de votre carte bancaire {card.brand}.</p><div className={styles.pinValue} aria-live="polite">{revealed ? card.demoPin.split('').map((digit, index) => <span key={`${index}-${digit}`}>{digit}</span>) : '••••'}</div>
        {revealed ? <><div className={styles.timerTrack}><span style={{ width: `${percent}%` }} /></div><p className={styles.timerText}>Code masqué automatiquement dans {secondsLeft}s</p><button className={styles.actionSecondary} onClick={onHide}>◉ &nbsp; Masquer le code PIN</button></> : <><p className={styles.securityHint}>Pour afficher le code, vous devez d’abord valider votre identité.</p><button ref={verifyButtonRef} className={styles.primaryButton} onClick={onVerify}>♙ &nbsp; Vérifier mon identité</button></>}
        <aside className={styles.privacyNote}><strong>Consigne de confidentialité</strong> : ne communiquez jamais votre code confidentiel. Aucun code réel n’est demandé dans cette démonstration.</aside>
      </section>
    </div>
  </main>
}
