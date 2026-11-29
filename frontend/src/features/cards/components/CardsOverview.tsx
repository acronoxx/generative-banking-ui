import { useState } from 'react'
import type { BankCard, CardSettings } from '../types'
import { BankCardVisual } from './BankCardVisual'
import styles from '../Cards.module.css'

const currency = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
const percentage = (used: number, limit: number) => Math.min(100, Math.round((used / limit) * 100))

function LimitMeter({ label, used, limit, tone }: { label: string; used: number; limit: number; tone: 'purple' | 'green' }) {
  return <div className={styles.limitMeter}><div><span>{label}</span><strong>{currency.format(used)} / {currency.format(limit)}</strong></div><progress className={tone === 'purple' ? styles.progressPurple : styles.progressGreen} max={100} value={percentage(used, limit)} aria-label={`${label}: ${percentage(used, limit)} % consommés`} /></div>
}

const settingLabels: Array<{ key: keyof CardSettings; title: string; note: string; mark: string }> = [
  { key: 'contactless', title: 'Sans contact NFC', note: 'Paiement sans contact', mark: '◉' },
  { key: 'international', title: 'Paiements à l’étranger', note: 'Zone SEPA et hors SEPA', mark: '◎' },
  { key: 'atm', title: 'Retraits DAB', note: 'Distributeurs automatiques', mark: '▣' },
]

export function CardsOverview({ cards, busyCardId, onManage, onToggleBlock, onSettingChange, initialCardId }: {
  cards: BankCard[]
  busyCardId: string | null
  onManage: (card: BankCard) => void
  onToggleBlock: (card: BankCard) => void
  onSettingChange: (card: BankCard, key: keyof CardSettings, value: boolean) => void
  initialCardId?: string
}) {
  const [settingsCardId, setSettingsCardId] = useState(initialCardId ?? cards[0]?.id ?? '')
  const settingsCard = cards.find((card) => card.id === settingsCardId) ?? cards[0]
  const activeCount = cards.filter((card) => !card.blocked).length

  return <main className={styles.main}>
    <div className={styles.content}>
      <nav className={styles.breadcrumb} aria-label="Fil d’Ariane"><span>Espace Cartes</span><i>/</i><span>Tableau de bord</span><i>/</i><strong>Mes cartes</strong></nav>
      <header className={styles.heading}><div><span className={styles.gradientBar} /><div className={styles.titleLine}><h1>Mes cartes bancaires</h1><span className={styles.activeCount}>{activeCount} active{activeCount > 1 ? 's' : ''}</span></div><p>Consultez et gérez vos cartes de paiement, vos plafonds et votre sécurité en toute autonomie.</p></div></header>
      <section className={styles.cardsGrid} aria-label="Mes cartes">
        {cards.map((card) => <article className={styles.cardPanel} key={card.id}>
          <header className={styles.panelHeading}><span>{card.brand === 'Visa Premier' ? 'CARTE DE DÉBIT IMMÉDIAT' : 'CARTE SECONDAIRE'} <i>•</i> {card.brand === 'Visa Premier' ? 'Compte personnel' : 'Compte joint'}</span><span className={card.blocked ? styles.statusBlocked : styles.statusActive}><i />{card.blocked ? 'Bloquée temporairement' : 'Active'}</span></header>
          <BankCardVisual card={card} />
          <LimitMeter label="Plafond Paiement (30j)" used={card.usage.payment} limit={card.limits.payment} tone="purple" />
          <LimitMeter label="Plafond Retrait (7j)" used={card.usage.cash} limit={card.limits.cash} tone="green" />
          <footer className={styles.cardActions}><button type="button" className={styles.primaryButton} onClick={() => onManage(card)}>Gérer cette carte <span aria-hidden="true">→</span></button><button type="button" className={card.blocked ? styles.unlockButton : styles.lockButton} disabled={busyCardId === card.id} onClick={() => onToggleBlock(card)}>{busyCardId === card.id ? 'Patientez…' : card.blocked ? 'Débloquer' : 'Bloquer'}</button></footer>
        </article>)}
      </section>
      <section className={styles.settingsPanel} aria-labelledby="usage-settings-title">
        <div className={styles.settingsHeading}><h2 id="usage-settings-title">Options d’usage rapide</h2><label htmlFor="settings-card">Paramètres pour</label><select id="settings-card" value={settingsCard?.id ?? ''} onChange={(event) => setSettingsCardId(event.target.value)}>{cards.map((card) => <option key={card.id} value={card.id}>{card.brand} · •••• {card.lastFour}</option>)}</select></div>
        <div className={styles.settingsGrid}>{settingLabels.map(({ key, title, note, mark }) => <label className={`${styles.settingItem} ${!settingsCard || settingsCard.blocked ? styles.settingDisabled : ''}`} key={key}><span className={styles.settingIcon} aria-hidden="true">{mark}</span><span className={styles.settingText}><strong>{title}</strong><small>{note}</small></span><input type="checkbox" role="switch" checked={settingsCard?.settings[key] ?? false} disabled={!settingsCard || settingsCard.blocked || busyCardId === settingsCard.id} onChange={(event) => settingsCard && onSettingChange(settingsCard, key, event.target.checked)} aria-label={`${title} pour ${settingsCard?.brand ?? 'la carte sélectionnée'}`} /></label>)}</div>
        {settingsCard?.blocked && <p className={styles.blockedHint}>Débloquez cette carte pour modifier ses options d’usage.</p>}
      </section>
    </div>
  </main>
}
