import type { BankCard } from '../types'
import type { RefObject } from 'react'
import { BankCardVisual } from './BankCardVisual'
import styles from '../Cards.module.css'

export function CardDetails({ card, activeCount, cvvSeconds, cvvRevealed, cvvTriggerRef, onBack, onPin, onLimits, onToggleBlock, onRevealCvv }: {
  card: BankCard
  activeCount: number
  cvvSeconds: number
  cvvRevealed: boolean
  cvvTriggerRef: RefObject<HTMLButtonElement | null>
  onBack: () => void
  onPin: () => void
  onLimits: () => void
  onToggleBlock: () => void
  onRevealCvv: () => void
}) {
  const canUse = !card.blocked
  return <main className={styles.main}>
    <div className={styles.content}>
      <nav className={styles.breadcrumb} aria-label="Fil d’Ariane"><span>Espace Cartes</span><i>/</i><span>Tableau de bord</span><i>/</i><strong>Détail carte</strong></nav>
      <header className={styles.headingSmall}><div><span className={styles.gradientBar} /><div className={styles.titleLine}><h1>Mes cartes bancaires</h1><span className={styles.activeCount}>{activeCount} active{activeCount === 1 ? '' : 's'}</span></div><p>Consultez et gérez vos cartes de paiement, vos plafonds et votre sécurité en toute autonomie.</p></div></header>
      <button className={styles.backLink} onClick={onBack}>← Retour à mes cartes</button>
      {card.blocked && <div className={styles.blockedBanner} role="status"><strong>Cette carte est actuellement bloquée.</strong> Les transactions et la consultation du CVV/PIN sont suspendues pour votre protection.</div>}
      <section className={styles.detailPanel}>
        <BankCardVisual card={card} large />
        <div className={styles.detailSummary}>
          <header><div><h2>{card.brand} Internationale</h2><p>{card.accountReference}</p></div><span className={card.blocked ? styles.statusBlocked : styles.statusActive}><i />{card.blocked ? 'Bloquée temporairement' : 'Active'}</span></header>
          <div className={styles.infoTiles}><div><small>Type de débit</small><strong>{card.debitType}</strong></div><div className={styles.cvvTile}><small>Cryptogramme CVV</small>{cvvRevealed && canUse ? <strong className={styles.cvvValue}>{card.demoCvv}<small>{cvvSeconds}s</small></strong> : <button ref={cvvTriggerRef} type="button" onClick={onRevealCvv} disabled={!canUse}>••• &nbsp; {canUse ? 'Voir le CVV' : 'Indisponible'}</button>}</div><div><small>Garanties incluses</small><strong>{card.guarantees.length ? card.guarantees.join(', ') : 'Garanties essentielles'}</strong></div></div>
          <div className={styles.detailLimits}><span>⌑ &nbsp;Plafond 30 jours : <strong>{card.limits.payment.toLocaleString('fr-FR')} €</strong></span><span>▣ &nbsp;Plafond 7 jours : <strong>{card.limits.cash.toLocaleString('fr-FR')} €</strong></span></div>
        </div>
      </section>
      <section className={styles.actionGrid} aria-label="Actions sur la carte">
        <article className={styles.actionCard}><span className={`${styles.actionIcon} ${styles.purpleIcon}`}>▦</span><h3>Consulter le code PIN</h3><p>Visualisez votre code secret à 4 chiffres après validation d’une vérification de sécurité.</p><button type="button" className={styles.actionSecondary} onClick={onPin} disabled={!canUse}>♙ &nbsp; Vérifier mon identité</button></article>
        <article className={styles.actionCard}><span className={`${styles.actionIcon} ${styles.greenIcon}`}>☷</span><h3>Modifier les plafonds</h3><p>Ajustez vos plafonds temporaires de paiements et retraits en fonction de vos dépenses.</p><button type="button" className={styles.actionSecondary} onClick={onLimits} disabled={!canUse}>☷ &nbsp; Ajuster les plafonds</button></article>
        <article className={styles.actionCard}><span className={`${styles.actionIcon} ${card.blocked ? styles.greenIcon : styles.orangeIcon}`}>♙</span><h3>{card.blocked ? 'Débloquer la carte' : 'Bloquer la carte'}</h3><p>{card.blocked ? 'Réactivez immédiatement les paiements et retraits de cette carte.' : 'Désactivez immédiatement tous les paiements et retraits en cas de perte.'}</p><button type="button" className={card.blocked ? styles.unlockButton : styles.lockButton} onClick={onToggleBlock}>{card.blocked ? 'Débloquer maintenant' : 'Bloquer la carte'}</button></article>
      </section>
    </div>
  </main>
}
