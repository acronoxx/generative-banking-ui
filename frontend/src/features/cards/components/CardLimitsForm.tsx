import { useState, type FormEvent } from 'react'
import type { BankCard, CardLimits } from '../types'
import styles from '../Cards.module.css'

const currency = (value: number) => `${value.toLocaleString('fr-FR')} €`

export function CardLimitsForm({ card, activeCount, onBack, onConfirm }: { card: BankCard; activeCount: number; onBack: () => void; onConfirm: (limits: CardLimits) => Promise<void> }) {
  const [payment, setPayment] = useState(String(card.limits.payment))
  const [cash, setCash] = useState(String(card.limits.cash))
  const [errors, setErrors] = useState<string[]>([])
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [serviceError, setServiceError] = useState('')
  const paymentValue = Number(payment)
  const cashValue = Number(cash)
  const validate = () => {
    const next = []
    if (!Number.isInteger(paymentValue) || paymentValue < 500 || paymentValue > 5000) next.push('Le plafond de paiement doit être compris entre 500 € et 5 000 €.')
    if (!Number.isInteger(cashValue) || cashValue < 100 || cashValue > 1500) next.push('Le plafond de retrait doit être compris entre 100 € et 1 500 €.')
    setErrors(next)
    return next.length === 0
  }
  const requestSave = (event: FormEvent) => { event.preventDefault(); if (validate()) setConfirming(true) }
  const save = async () => {
    setBusy(true); setServiceError('')
    try { await onConfirm({ payment: paymentValue, cash: cashValue }) } catch (error) { setServiceError(error instanceof Error ? error.message : 'Impossible d’enregistrer les plafonds.'); setConfirming(false); setBusy(false) }
  }
  return <main className={styles.main}><div className={styles.content}>
    <nav className={styles.breadcrumb} aria-label="Fil d’Ariane"><span>Espace Cartes</span><i>/</i><span>Tableau de bord</span><i>/</i><strong>Modifier les plafonds</strong></nav>
    <header className={styles.headingSmall}><div><span className={styles.gradientBar} /><div className={styles.titleLine}><h1>Mes cartes bancaires</h1><span className={styles.activeCount}>{activeCount} active{activeCount === 1 ? '' : 's'}</span></div><p>Consultez et gérez vos cartes de paiement, vos plafonds et votre sécurité en toute autonomie.</p></div></header>
    <button className={styles.backLink} onClick={onBack}>← Annuler et retourner aux détails</button>
    <form className={styles.limitsForm} onSubmit={requestSave} noValidate><header><span className={styles.gradientBar} /><h2>Modifier mes plafonds</h2><p>Ajustez vos plafonds autorisés de paiements et de retraits pour votre carte <strong>{card.brand} Internationale</strong>.</p></header>
      <LimitControl label="Plafond de paiements (30 jours glissants)" value={payment} numericValue={paymentValue} min={500} max={5000} used={card.usage.payment} onChange={setPayment} />
      <LimitControl label="Plafond de retraits (7 jours glissants)" value={cash} numericValue={cashValue} min={100} max={1500} used={card.usage.cash} onChange={setCash} />
      {errors.map((error) => <p className={styles.formError} role="alert" key={error}>{error}</p>)}{serviceError && <p className={styles.formError} role="alert">{serviceError}</p>}
      <footer className={styles.formButtons}><button type="button" className={styles.actionSecondary} onClick={onBack}>Annuler</button><button type="submit" className={styles.primaryButton} disabled={busy}>▣ &nbsp; Enregistrer les modifications</button></footer>
    </form>
    {confirming && <div className={styles.overlay}><section className={styles.confirmDialog} role="alertdialog" aria-modal="true" aria-labelledby="limits-confirm-title"><span className={styles.dialogIcon}>✓</span><h2 id="limits-confirm-title">Confirmer les nouveaux plafonds</h2><p>Plafonds pour {card.brand} · •••• {card.lastFour}</p><dl className={styles.confirmValues}><div><dt>Paiements / 30 jours</dt><dd>{currency(paymentValue)}</dd></div><div><dt>Retraits / 7 jours</dt><dd>{currency(cashValue)}</dd></div></dl><footer><button className={styles.actionSecondary} onClick={() => setConfirming(false)} disabled={busy}>Revenir au formulaire</button><button className={styles.primaryButton} onClick={() => { void save() }} disabled={busy}>{busy ? 'Enregistrement…' : 'Confirmer les plafonds'}</button></footer></section></div>}
  </div></main>
}

function LimitControl({ label, value, numericValue, min, max, used, onChange }: { label: string; value: string; numericValue: number; min: number; max: number; used: number; onChange: (value: string) => void }) {
  const ratio = Number.isFinite(numericValue) && numericValue > 0 ? Math.min(100, used / numericValue * 100) : 0
  const available = Number.isFinite(numericValue) ? Math.max(0, numericValue - used) : 0
  return <section className={styles.limitControl}><label htmlFor={`${label}-input`}>{label}</label><div className={styles.limitInputRow}><small>Achats ou retraits selon la période de référence</small><input id={`${label}-input`} type="number" min={min} max={max} step={50} value={value} onChange={(event) => onChange(event.target.value)} aria-label={label} /><strong>€</strong></div><input className={styles.range} type="range" min={min} max={max} step={50} value={Number.isFinite(numericValue) ? Math.min(max, Math.max(min, numericValue)) : min} onChange={(event) => onChange(event.target.value)} aria-label={`${label} — curseur`} /><div className={styles.rangeLabels}><span>{currency(min)}</span><span>Standard : {currency(Math.round((min + max) / 2))}</span><span>Plafond max : {currency(max)}</span></div><div className={styles.usageMeter}><div><span>Dépenses enregistrées sur la période : <strong>{currency(used)} consommés</strong></span><small>Reste disponible : {currency(available)}</small></div><progress max={100} value={ratio} aria-label={`${Math.round(ratio)} % consommés`} /></div></section>
}
