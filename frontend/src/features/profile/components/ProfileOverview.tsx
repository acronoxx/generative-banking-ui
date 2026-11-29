import { Icon } from '../../../components/ui/Icon'
import type { UserProfile } from '../types'
import type { CardsSnapshot } from '../../cards/types'
import styles from './ProfileSections.module.css'

export function ProfileOverview({ profile, cardsState, onAccounts }: { profile: UserProfile; cardsState: CardsSnapshot; onAccounts?: () => void }) {
  const { personal, accounts } = profile
  return (
    <section className={styles.panel} aria-labelledby="overview-title">
      <div className={styles.overview}>
        <div className={styles.identity}>
          <div className={styles.avatar} aria-hidden="true">
            {personal.firstName.charAt(0)}{personal.lastName.charAt(0)}
            {personal.identityVerified && <span><Icon name="check" size={13} /></span>}
          </div>
          <div>
            <h2 id="overview-title">{personal.firstName} {personal.lastName}</h2>
            <div className={styles.metadata}>
              <span>Identifiant client : <strong className={styles.mono}>{profile.clientReference}</strong></span>
              <span>Agence : <strong>{profile.agency}</strong></span>
            </div>
          </div>
        </div>
        {onAccounts && <button type="button" className={styles.button} onClick={onAccounts}><Icon name="bank" size={16} />Consulter mes comptes</button>}
      </div>
      <div className={styles.accountGrid}>
        {accounts.map((account) => <div className={styles.summary} key={account.id}>
          <h3 className={styles.eyebrow}>{account.kind === 'current' ? 'Compte principal' : 'Épargne liée'}</h3>
          <strong>{account.name}</strong>
          <p className={account.maskedNumber ? styles.mono : undefined}>{account.maskedNumber ?? account.description}</p>
        </div>)}
        {accounts.length === 0 && <p className={styles.muted}>Aucun compte associé.</p>}
        <div className={styles.summary}>
          <h3 className={styles.eyebrow}>Moyens de paiement</h3>
          {cardsState.loading ? <p>Chargement des cartes…</p> : cardsState.error ? <p>Les cartes n’ont pas pu être chargées.</p> : cardsState.cards.length ? cardsState.cards.map((card) => <div className={styles.summaryCard} key={card.id}>
            <div className={styles.between}><strong>{card.brand}</strong><span className={card.blocked ? styles.blockedBadge : styles.badge}>{card.blocked ? 'Bloquée temporairement' : 'Active'}</span></div>
            <p className={styles.mono}>N° •••• {card.lastFour} · {card.expiresAt}</p>
          </div>) : <p>Aucune carte associée.</p>}
        </div>
      </div>
    </section>
  )
}
