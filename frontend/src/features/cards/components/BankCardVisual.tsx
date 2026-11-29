import type { BankCard } from '../types'
import styles from '../Cards.module.css'

export function BankCardVisual({ card, large = false }: { card: BankCard; large?: boolean }) {
  return <div className={`${styles.bankCard} ${card.blocked ? styles.cardBlocked : styles.cardActive} ${large ? styles.cardLarge : ''}`} aria-label={`${card.brand}, carte finissant par ${card.lastFour}`}>
    <div className={styles.cardTopline}><span className={styles.chip} aria-label="Puce de carte" /><span className={styles.contactless} aria-hidden="true">)))</span><span className={styles.visa}><strong>VISA</strong><small>{card.brand === 'Visa Premier' ? 'PREMIER' : 'CLASSIC'}</small></span></div>
    <p className={styles.cardNumber} aria-label={`Numéro masqué, se terminant par ${card.lastFour}`}>•••• &nbsp; •••• &nbsp; •••• &nbsp; <strong>{card.lastFour}</strong></p>
    <div className={styles.cardBottom}><span><small>TITULAIRE DE LA CARTE</small><strong>{card.holder}</strong></span><span><small>EXPIRE FIN</small><strong>{card.expiresAt}</strong></span></div>
  </div>
}
