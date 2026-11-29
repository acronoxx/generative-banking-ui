import { useMemo, useState } from 'react'
import type { ManagedBeneficiary } from '../types'
import { initials, maskIban, normalizeSearch } from '../utils'
import styles from '../Beneficiaries.module.css'

export function BeneficiaryOverview({ beneficiaries, onAdd, onDetails, onEdit, onDelete }: {
  beneficiaries: ManagedBeneficiary[]
  onAdd: () => void
  onDetails: (item: ManagedBeneficiary) => void
  onEdit: (item: ManagedBeneficiary) => void
  onDelete: (item: ManagedBeneficiary) => void
}) {
  const [query, setQuery] = useState('')
  const [bank, setBank] = useState('')
  const banks = useMemo(() => [...new Set(beneficiaries.map((item) => item.bankName))].sort((a, b) => a.localeCompare(b, 'fr')), [beneficiaries])
  const filtered = useMemo(() => {
    const search = normalizeSearch(query)
    const ibanSearch = query.replace(/[\s-]/g, '').toUpperCase()
    return beneficiaries.filter((item) => {
      const matchesText = !search || [item.fullName, item.nickname ?? '', item.bankName].some((value) => normalizeSearch(value).includes(search))
      const matchesIban = !ibanSearch || item.iban.replace(/[\s-]/g, '').toUpperCase().includes(ibanSearch)
      return (!bank || item.bankName === bank) && (matchesText || matchesIban)
    })
  }, [beneficiaries, bank, query])
  const reset = () => { setQuery(''); setBank('') }
  return <main className={styles.overview}>
    <nav className={styles.breadcrumb} aria-label="Fil d’Ariane"><span>♢ Espace Sécurisé</span><i>/</i><span>Gestion des comptes</span><i>/</i><strong>Bénéficiaires</strong></nav>
    <header className={styles.overviewHeading}><div><span className={styles.gradientBar} /><h1>Mes bénéficiaires</h1><p>Gérez facilement les destinataires de vos virements bancaires.</p></div><button className={styles.primaryButton} onClick={onAdd}>＋ Ajouter un bénéficiaire</button></header>
    <section className={styles.searchPanel} aria-label="Rechercher et filtrer les bénéficiaires">
      <div className={styles.searchRow}><label className={styles.searchBox}><span aria-hidden="true">⌕</span><span className="sr-only">Rechercher par nom, banque ou IBAN</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher par nom, banque ou IBAN" /></label><span className={styles.countBadge}>♧ &nbsp;{beneficiaries.length} bénéficiaire{beneficiaries.length === 1 ? '' : 's'} enregistré{beneficiaries.length === 1 ? '' : 's'}</span></div>
      <div className={styles.filterRow}><span>Filtrer par établissement :</span><button type="button" aria-pressed={!bank} className={!bank ? styles.filterActive : styles.filterButton} onClick={() => setBank('')}>Tous</button>{banks.map((item) => <button type="button" key={item} aria-pressed={bank === item} className={bank === item ? styles.filterActive : styles.filterButton} onClick={() => setBank(bank === item ? '' : item)}>{item}</button>)}{(query || bank) && <button type="button" className={styles.resetButton} onClick={reset}>Réinitialiser les filtres</button>}</div>
    </section>
    {beneficiaries.length === 0 ? <section className={styles.emptyState}><h2>Aucun bénéficiaire enregistré</h2><p>Ajoutez un bénéficiaire pour le retrouver facilement lors d’un virement.</p><button className={styles.primaryButton} onClick={onAdd}>＋ Ajouter un bénéficiaire</button></section> : filtered.length === 0 ? <section className={styles.emptyState}><h2>Aucun résultat</h2><p>Aucun bénéficiaire ne correspond à votre recherche et à vos filtres.</p><button className={styles.secondaryButton} onClick={reset}>Réinitialiser les filtres</button></section> : <div className={styles.grid}>{filtered.map((item, index) => <article key={item.id} className={styles.card}>
      <div className={styles.cardTop}><span className={`${styles.avatar} ${styles[`avatar${index % 3}`]}`}>{initials(item.fullName)}</span><div className={styles.person}><h2>{item.fullName}</h2><p>▧ &nbsp;{item.bankName}</p></div><span className={styles.activeDot} aria-label="Enregistré" /></div>
      <div className={styles.nickname}>{item.nickname ? `♧  ${item.nickname}` : '\u00a0'}</div><div className={styles.iban}><span><small>IBAN DU COMPTE</small><strong>{maskIban(item.iban)}</strong></span></div>
      <footer className={styles.cardActions}><button className={styles.detailsLink} onClick={() => onDetails(item)}>Voir les détails →</button><button onClick={() => onEdit(item)}>♢ Modifier</button><button onClick={() => onDelete(item)}>♜ Supprimer</button></footer>
    </article>)}</div>}
  </main>
}
