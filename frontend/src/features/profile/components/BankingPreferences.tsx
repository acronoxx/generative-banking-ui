import type { CardsSnapshot } from '../../cards/types'
import { formatMoney } from '../format'
import styles from './ProfileSections.module.css'

type Props = CardsSnapshot & {
  onRetry: () => void
  onLimits?: (cardId: string) => void
  onToggleBlock?: (cardId: string) => void
  onSettings?: (cardId: string) => void
}

export function BankingPreferences({ cards, loading, error, onRetry, onLimits, onToggleBlock, onSettings }: Props) {
  return (
    <section id="comptes" tabIndex={-1} className={styles.panel} aria-labelledby="preferences-title">
      <div className={styles.sectionHeading}>
        <h2 id="preferences-title">Préférences bancaires & Moyens de paiement</h2>
        <p>Consultez les plafonds et options de chaque carte. Les modifications s’effectuent dans la gestion des cartes.</p>
      </div>
      {loading ? <p role="status">Chargement des cartes et de leurs plafonds…</p>
        : error ? <div role="alert"><p>{error}</p><button type="button" className={styles.button} onClick={onRetry}>Réessayer le chargement des cartes</button></div>
        : cards.length === 0 ? <p className={styles.muted}>Aucune carte associée.</p>
        : cards.map((card) => <article className={styles.cardSummary} key={card.id} aria-labelledby={`profile-card-${card.id}`}>
            <header className={`${styles.between} ${styles.cardSummaryHeading}`}>
              <h3 id={`profile-card-${card.id}`}>{card.brand} — <span className={styles.mono}>•••• {card.lastFour}</span></h3>
              <span className={card.blocked ? styles.blockedBadge : styles.badge}>{card.blocked ? 'Bloquée temporairement' : 'Active'}</span>
            </header>
            <div className={styles.preferenceGrid}>
              <div className={styles.innerCard}>
                <h4>Plafond de paiement par carte</h4>
                <p className={styles.muted}>Plafond de paiement : <strong>{formatMoney(card.limits.payment)} / 30 jours</strong></p>
                <div className={styles.limitLabels}><span>Utilisé : <strong>{formatMoney(card.usage.payment)}</strong></span><span>Disponible : <strong>{formatMoney(Math.max(0, card.limits.payment - card.usage.payment))}</strong></span></div>
                <progress className={styles.progress} value={Math.max(0, Math.min(card.usage.payment, card.limits.payment))} max={Math.max(1, card.limits.payment)} aria-label={`Plafond de paiement utilisé — ${card.brand} ${card.lastFour}`} />
                <p className={styles.muted}>Plafond de retrait : <strong>{formatMoney(card.limits.cash)} / 7 jours</strong></p>
                {!card.blocked && onLimits && <div className={styles.cardActions}><button type="button" className="text-button" onClick={() => onLimits(card.id)}>Ajuster le plafond →</button></div>}
              </div>
              <div className={styles.innerCard}>
                <h4>Options de la carte bancaire</h4>
                <dl className={styles.options}>
                  {([['contactless', 'Paiement sans contact NFC'], ['international', 'Paiements à l’étranger'], ['atm', 'Retraits DAB']] as const).map(([key, label]) => <div key={key}><dt>{label} :</dt><dd className={card.settings[key] ? styles.status : styles.muted}>{card.settings[key] ? 'Activé' : 'Désactivé'}</dd></div>)}
                </dl>
                {(onToggleBlock || onSettings) && <div className={`${styles.cardActions} ${styles.between}`}>
                  {onToggleBlock && <button type="button" className={`text-button ${styles.danger}`} onClick={() => onToggleBlock(card.id)}>{card.blocked ? 'Débloquer ma carte' : 'Opposition temporaire'}</button>}
                  {onSettings && <button type="button" className="text-button" onClick={() => onSettings(card.id)}>Paramètres carte →</button>}
                </div>}
              </div>
            </div>
        </article>)}
    </section>
  )
}
