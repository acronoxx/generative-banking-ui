import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { mockAccounts } from '../accounts/data/accounts.mock'
import { Icon } from '../../components/ui/Icon'
import { categoryLabels } from './data/insurance.mock'
import { defaultInsuranceService } from './services/insurance.service'
import { addDays, calculateInsuranceKpis, calculateMonthlyPriceCents, filterInsuranceProducts, formatEuro, formatLocalDate, localDateInputValue } from './utils/insuranceCalculations'
import { validateInsuranceDetails, type InsuranceFormErrors } from './utils/insuranceValidation'
import type { InsuranceCancellationRequest, InsuranceContract, InsuranceInitialView, InsuranceProduct, InsuranceService, InsuranceSubscriptionRequest, InsuranceUpdateRequest, SubscriptionStep } from './types'
import styles from './Insurance.module.css'

type Tab = 'contracts' | 'catalog'
type SubscriptionDraft = InsuranceSubscriptionRequest & { requestKey: string; approvedTerms: boolean; approvedMandate: boolean }
type ModificationDraft = InsuranceUpdateRequest
type CancellationDraft = InsuranceCancellationRequest
type ConfirmAction = 'modify' | 'cancel' | 'reinstate' | null

const categories: Array<{ id: 'all' | InsuranceProduct['category']; label: string }> = [
  { id: 'all', label: 'Toutes les offres' },
  { id: 'home', label: 'Habitation' },
  { id: 'travel', label: 'Voyage & Déplacements' },
  { id: 'banking', label: 'Protection bancaire' },
  { id: 'daily-life', label: 'Vie quotidienne' },
]
const cancellationReasons = ['Je n’ai plus besoin de cette assurance.', 'Tarif trop élevé.', 'Déménagement.', 'Changement d’assureur.', 'Autre.']
const money = (cents: number) => formatEuro(cents)
const statusLabels = { active: 'Actif', 'cancellation-scheduled': 'Résiliation programmée', terminated: 'Résilié' } as const
const today = () => localDateInputValue()
const toggleOption = (ids: string[], id: string) => ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]

export interface InsuranceManagementProps {
  service?: InsuranceService
  initialView?: InsuranceInitialView
}

export function InsuranceManagement(props: InsuranceManagementProps) {
  if (!import.meta.env.DEV) return null
  return <InsuranceManagementContent {...props} />
}

function InsuranceManagementContent({ service = defaultInsuranceService, initialView }: InsuranceManagementProps) {
  const [products, setProducts] = useState<InsuranceProduct[]>([])
  const [contracts, setContracts] = useState<InsuranceContract[]>([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const [view, setView] = useState<'dashboard' | 'catalog' | 'product' | 'subscription' | 'contract' | 'modification' | 'cancellation'>(initialView === 'catalog' ? 'catalog' : 'dashboard')
  const [tab, setTab] = useState<Tab>(initialView === 'catalog' ? 'catalog' : 'contracts')
  const [selectedProductId, setSelectedProductId] = useState('')
  const [selectedContractId, setSelectedContractId] = useState('')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<(typeof categories)[number]['id']>('all')
  const [subscription, setSubscription] = useState<SubscriptionDraft | null>(null)
  const [subscriptionStep, setSubscriptionStep] = useState<SubscriptionStep>(1)
  const [formErrors, setFormErrors] = useState<InsuranceFormErrors>({})
  const [modification, setModification] = useState<ModificationDraft | null>(null)
  const [cancellation, setCancellation] = useState<CancellationDraft>({ reason: '', comment: '' })
  const [cancellationStep, setCancellationStep] = useState<1 | 2>(1)
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null)
  const [busy, setBusy] = useState(false)
  const mutationLock = useRef(false)
  const [notice, setNotice] = useState('')

  const reload = useCallback(async () => {
    setLoading(true)
    setPageError('')
    try {
      const [nextProducts, nextContracts] = await Promise.all([service.getProducts(), service.getContracts()])
      setProducts(nextProducts)
      setContracts(nextContracts)
    } catch (reason) {
      setPageError(reason instanceof Error ? reason.message : 'Vos assurances sont momentanément indisponibles.')
    } finally { setLoading(false) }
  }, [service])
  useEffect(() => {
    let active = true
    queueMicrotask(() => { if (active) void reload() })
    return () => { active = false }
  }, [reload])
  useEffect(() => {
    if (!notice) return
    const timeout = window.setTimeout(() => setNotice(''), 5000)
    return () => window.clearTimeout(timeout)
  }, [notice])

  const product = products.find((item) => item.id === selectedProductId)
  const contract = contracts.find((item) => item.id === selectedContractId)
  const contractProduct = products.find((item) => item.id === contract?.productId)
  const kpis = calculateInsuranceKpis(contracts)
  const visibleProducts = useMemo(() => {
    return filterInsuranceProducts(products, category, query)
  }, [products, query, category])

  const goContracts = () => { setTab('contracts'); setView('dashboard'); setPageError('') }
  const goCatalog = () => { setTab('catalog'); setView('catalog'); setPageError('') }
  const selectProduct = (id: string) => { setSelectedProductId(id); setView('product'); setPageError('') }
  const openContract = (item: InsuranceContract) => { setSelectedContractId(item.id); setView('contract'); setPageError('') }
  const tell = (message: string) => setNotice(message)
  const refreshContracts = async () => setContracts(await service.getContracts())

  const beginSubscription = (productId: string, formulaId?: string) => {
    const selected = products.find((item) => item.id === productId)
    if (!selected) return
    setSelectedProductId(productId)
    setSubscription({ productId, formulaId: formulaId && selected.formulas.some((f) => f.id === formulaId) ? formulaId : selected.formulas[0].id, optionIds: [], details: {}, requestKey: `insurance-${Date.now()}-${Math.random().toString(36).slice(2)}`, approvedTerms: false, approvedMandate: false })
    setSubscriptionStep(1)
    setFormErrors({})
    setView('subscription')
  }

  const startModification = (item: InsuranceContract) => {
    if (item.status !== 'active') return
    setSelectedContractId(item.id)
    setModification({ formulaId: item.formulaId, optionIds: [...item.optionIds] })
    setFormErrors({})
    setView('modification')
  }

  const startCancellation = (item: InsuranceContract) => {
    if (item.status !== 'active') return
    setSelectedContractId(item.id)
    setCancellation({ reason: '', comment: '' })
    setCancellationStep(1)
    setFormErrors({})
    setView('cancellation')
  }

  const submitSubscription = async () => {
    if (!subscription || mutationLock.current) return
    mutationLock.current = true; setBusy(true); setPageError('')
    try {
      await service.subscribe(subscription)
      await refreshContracts()
      setSubscriptionStep(4)
    } catch (reason) {
      setPageError(reason instanceof Error ? reason.message : 'La demande n’a pas pu être enregistrée.')
    } finally { mutationLock.current = false; setBusy(false) }
  }

  const submitModification = async () => {
    if (!contract || !modification || mutationLock.current) return
    mutationLock.current = true; setBusy(true); setPageError('')
    try {
      await service.updateContract(contract.id, modification)
      await refreshContracts()
      setConfirmAction(null); setView('contract')
      tell('Votre demande de modification a été enregistrée. Elle n’a pas été transmise.')
    } catch (reason) {
      setPageError(reason instanceof Error ? reason.message : 'La modification n’a pas pu être enregistrée.')
      setConfirmAction(null)
    } finally { mutationLock.current = false; setBusy(false) }
  }

  const submitCancellation = async () => {
    if (!contract || mutationLock.current) return
    mutationLock.current = true; setBusy(true); setPageError('')
    try {
      await service.cancelContract(contract.id, cancellation)
      await refreshContracts()
      setConfirmAction(null); setView('contract')
      tell('Votre demande de résiliation a été enregistrée dans cet aperçu. Elle n’a pas été transmise.')
    } catch (reason) {
      setPageError(reason instanceof Error ? reason.message : 'La demande de résiliation n’a pas pu être enregistrée.')
      setConfirmAction(null)
    } finally { mutationLock.current = false; setBusy(false) }
  }

  const submitReinstatement = async () => {
    if (!contract || mutationLock.current) return
    mutationLock.current = true; setBusy(true); setPageError('')
    try {
      await service.reinstateContract(contract.id)
      await refreshContracts()
      setConfirmAction(null); setView('contract')
      tell('La demande de résiliation a été retirée de cet aperçu. Aucun changement n’a été transmis.')
    } catch (reason) {
      setPageError(reason instanceof Error ? reason.message : 'Le statut du contrat n’a pas pu être mis à jour.')
      setConfirmAction(null)
    } finally { mutationLock.current = false; setBusy(false) }
  }

  const updateSubscription = (update: Partial<SubscriptionDraft>) => setSubscription((current) => current ? { ...current, ...update } : current)
  const productPrice = (p: InsuranceProduct | undefined, formulaId: string, optionIds: string[]) => p ? calculateMonthlyPriceCents(p, formulaId, optionIds) ?? 0 : 0
  const currentProductPrice = contract && contractProduct ? calculateMonthlyPriceCents(contractProduct, contract.formulaId, contract.optionIds) ?? contract.monthlyPriceCents : 0
  const nextModificationPrice = contract && contractProduct && modification ? productPrice(contractProduct, modification.formulaId, modification.optionIds) : 0

  const continueSubscriptionDetails = (event: FormEvent) => {
    event.preventDefault()
    if (!product || !subscription) return
    const errors = validateInsuranceDetails(product, subscription.details)
    setFormErrors(errors)
    if (Object.keys(errors).length === 0) setSubscriptionStep(3)
  }

  if (loading) return <main className={styles.state}><span className={styles.spinner} /><p>Chargement de vos assurances…</p></main>
  if (pageError && products.length === 0) return <main className={styles.state}><h1>Les assurances ne sont pas disponibles</h1><p role="alert">{pageError}</p><button className={styles.primaryButton} onClick={() => { void reload() }}>Réessayer</button></main>

  return <main className={styles.module}>
    <div className={styles.page}>
      <nav className={styles.breadcrumb} aria-label="Fil d’Ariane"><span>Espace Assurances</span><i>/</i><span>Tableau de bord</span><i>/</i><strong>{view === 'catalog' ? 'Catalogue' : view === 'product' ? 'Détail de l’offre' : view === 'contract' ? `Détail : ${contract?.reference ?? 'contrat'}` : view === 'subscription' ? 'Souscription en ligne' : view === 'modification' ? `Modifier : ${contract?.reference ?? 'contrat'}` : view === 'cancellation' ? `Résiliation : ${contract?.reference ?? 'contrat'}` : 'Mes contrats'}</strong></nav>
      <ModuleHeader activeCount={kpis.activeCount} monthlyTotal={kpis.monthlyTotalCents} selectedTab={tab} onTab={(value) => value === 'contracts' ? goContracts() : goCatalog()} contractCount={contracts.length} />
      {pageError && <div className={styles.errorBanner} role="alert">{pageError}<button onClick={() => setPageError('')} aria-label="Fermer le message">×</button></div>}

      {view === 'dashboard' && tab === 'contracts' && <Dashboard contracts={contracts} products={products} onOpen={openContract} onModify={startModification} onCancel={startCancellation} onCatalog={goCatalog} />}
      {(view === 'catalog' || (view === 'dashboard' && tab === 'catalog')) && <Catalog products={visibleProducts} category={category} query={query} onCategory={setCategory} onQuery={setQuery} onDetails={selectProduct} onSubscribe={beginSubscription} />}
      {view === 'product' && product && <ProductDetails product={product} onBack={goCatalog} onSubscribe={beginSubscription} />}
      {view === 'subscription' && product && subscription && <SubscriptionFlow product={product} draft={subscription} step={subscriptionStep} errors={formErrors} busy={busy} error={pageError} contracts={contracts} onDraft={updateSubscription} onStep={setSubscriptionStep} onDetails={continueSubscriptionDetails} onConfirm={() => { void submitSubscription() }} onReset={goContracts} onViewContract={(id) => { const item = contracts.find((candidate) => candidate.id === id); if (item) openContract(item) }} price={productPrice(product, subscription.formulaId, subscription.optionIds)} />}
      {view === 'contract' && contract && contractProduct && <ContractDetails contract={contract} product={contractProduct} onBack={goContracts} onModify={() => startModification(contract)} onCancel={() => startCancellation(contract)} onReinstate={() => setConfirmAction('reinstate')} />}
      {view === 'modification' && contract && contractProduct && modification && <ModificationView contract={contract} product={contractProduct} draft={modification} currentPrice={currentProductPrice} nextPrice={nextModificationPrice} error={pageError} onDraft={setModification} onBack={() => setView('contract')} onConfirm={() => setConfirmAction('modify')} />}
      {view === 'cancellation' && contract && contractProduct && <CancellationView contract={contract} product={contractProduct} draft={cancellation} step={cancellationStep} errors={formErrors} error={pageError} onDraft={setCancellation} onStep={setCancellationStep} onBack={() => cancellationStep === 1 ? setView('contract') : setCancellationStep(1)} onContinue={() => { if (!cancellation.reason) setFormErrors({ reason: 'Choisissez un motif pour continuer.' }); else { setFormErrors({}); setCancellationStep(2) } }} onConfirm={() => setConfirmAction('cancel')} />}
    </div>
    {notice && <div className={styles.toast} role="status"><span aria-hidden="true">✓</span> {notice}<button aria-label="Fermer la notification" onClick={() => setNotice('')}>×</button></div>}
    {confirmAction && contract && <ConfirmDialog action={confirmAction} contract={contract} product={contractProduct} price={nextModificationPrice} formulaName={contractProduct?.formulas.find((item) => item.id === modification?.formulaId)?.name ?? ''} optionSummary={contractProduct?.options.filter((item) => modification?.optionIds.includes(item.id)).map((item) => item.name).join(', ') || 'Aucune'} busy={busy} onCancel={() => setConfirmAction(null)} onConfirm={() => { if (confirmAction === 'modify') void submitModification(); else if (confirmAction === 'cancel') void submitCancellation(); else void submitReinstatement() }} />}
  </main>
}

function ModuleHeader({ activeCount, monthlyTotal, selectedTab, onTab, contractCount }: { activeCount: number; monthlyTotal: number; selectedTab: Tab; onTab: (tab: Tab) => void; contractCount: number }) {
  return <>
    <header className={styles.moduleHeader}><div><h1>Mes assurances</h1><p>Protégez ce qui compte pour vous, anticipez les imprévus et pilotez l’ensemble de vos garanties bancaires en temps réel.</p></div><div className={styles.kpis}><Kpi icon="shield" label="Contrats actifs" value={`${activeCount}`} note={`${activeCount} contrat${activeCount === 1 ? '' : 's'}`} /><Kpi icon="wallet" label="Prélèvement mensuel" value={money(monthlyTotal)} note="sur vos contrats actifs" /></div></header>
    <nav className={styles.tabs} aria-label="Navigation des assurances"><button aria-current={selectedTab === 'contracts' ? 'page' : undefined} className={selectedTab === 'contracts' ? styles.tabActive : ''} onClick={() => onTab('contracts')}>▤ &nbsp;Mes contrats <span>{contractCount}</span></button><button aria-current={selectedTab === 'catalog' ? 'page' : undefined} className={selectedTab === 'catalog' ? styles.tabActive : ''} onClick={() => onTab('catalog')}>▦ &nbsp;Catalogue des assurances <span>4 offres</span></button><button className={styles.subscribeTop} onClick={() => onTab('catalog')}><Icon name="plus" size={15} /> Souscrire une assurance</button></nav>
  </>
}

function Kpi({ icon, label, value, note }: { icon: 'shield' | 'wallet'; label: string; value: string; note: string }) {
  return <div className={styles.kpi}><span className={styles.kpiIcon}><Icon name={icon} size={17} /></span><div><small>{label}</small><strong>{value}</strong><em>{note}</em></div></div>
}

function Glyph({ product }: { product: InsuranceProduct }) {
  const label = { home: '⌂', travel: '✈', banking: '▣', life: '✚' }[product.icon]
  return <span className={`${styles.glyph} ${styles[`glyph_${product.icon}`]}`} aria-hidden="true">{label}</span>
}

function ContractCard({ contract, product, onOpen, onModify, onCancel }: { contract: InsuranceContract; product: InsuranceProduct; onOpen: () => void; onModify: () => void; onCancel: () => void }) {
  const formula = product.formulas.find((item) => item.id === contract.formulaId)
  return <article className={styles.contractCard}>
    <div className={styles.contractTop}><Glyph product={product} /><div className={styles.contractInfo}><small>{contract.reference} <span>•</span> {formatLocalDate(contract.effectiveDate)}</small><h3>{product.name}</h3><p>{formula?.name ?? 'Formule'} {product.id === 'travel' ? '— couverture mobilité' : `— ${formula?.summary ?? ''}`}</p></div><Status status={contract.status} /></div>
    <dl className={styles.contractMeta}><div><dt>Prochain prélèvement</dt><dd>{contract.status === 'active' ? formatLocalDate(contract.nextPaymentDate) : contract.endDate ? `Fin prévue le ${formatLocalDate(contract.endDate)}` : 'Suspendu'}</dd></div><div><dt>Formule</dt><dd>{formula?.name ?? '—'}</dd></div></dl>
    <div className={styles.contractPrice}><span>Cotisation mensuelle</span><strong>{money(contract.monthlyPriceCents)}<small> / mois</small></strong></div>
    <div className={styles.contractActions}><button className={styles.primaryButton} onClick={onOpen}>Voir mon contrat <span aria-hidden="true">→</span></button>{contract.status === 'active' ? <><button className={styles.outlineButton} onClick={onModify}>Modifier</button><button className={styles.textDanger} onClick={onCancel} aria-label={`Résilier ${product.name}`}>×</button></> : <button className={styles.outlineButton} onClick={onOpen}>Détails</button>}</div>
  </article>
}

function Status({ status }: { status: InsuranceContract['status'] }) {
  return <span className={`${styles.status} ${status === 'active' ? styles.statusActive : status === 'cancellation-scheduled' ? styles.statusPending : styles.statusEnded}`}><i />{statusLabels[status]}</span>
}

function Dashboard({ contracts, products, onOpen, onModify, onCancel, onCatalog }: { contracts: InsuranceContract[]; products: InsuranceProduct[]; onOpen: (contract: InsuranceContract) => void; onModify: (contract: InsuranceContract) => void; onCancel: (contract: InsuranceContract) => void; onCatalog: () => void }) {
  const [subtab, setSubtab] = useState<'all' | InsuranceContract['status']>('all')
  const filtered = contracts.filter((item) => subtab === 'all' || item.status === subtab)
  return <section className={styles.section} aria-labelledby="contracts-title"><div className={styles.sectionHeading}><div><p className={styles.eyebrow}>VOTRE ESPACE ASSURANCES</p><h2 id="contracts-title">Contrats en cours de validité <span>{contracts.filter((item) => item.status === 'active').length} actifs</span></h2></div><div className={styles.pillFilters}>{(['all', 'active', 'cancellation-scheduled', 'terminated'] as const).map((value) => <button key={value} className={subtab === value ? styles.pillSelected : ''} onClick={() => setSubtab(value)}>{value === 'all' ? 'Tous' : statusLabels[value]}</button>)}</div></div>
    {filtered.length ? <div className={styles.contractGrid}>{filtered.map((item) => { const product = products.find((candidate) => candidate.id === item.productId); return product ? <ContractCard key={item.id} contract={item} product={product} onOpen={() => onOpen(item)} onModify={() => onModify(item)} onCancel={() => onCancel(item)} /> : null })}</div> : <EmptyState title={contracts.length ? 'Aucun contrat dans ce filtre' : 'Vous n’avez pas encore de contrat'} body={contracts.length ? 'Choisissez un autre statut pour consulter vos contrats.' : 'Consultez les garanties et choisissez la formule adaptée à vos besoins.'} action="Découvrir le catalogue" onAction={onCatalog} />}
    <section className={styles.featured}><div><span>RECOMMANDATION SOPRIA</span><h3>Assurance Voyage Sérénité Internationale</h3><p>Voyagez l’esprit tranquille avec une protection adaptée à vos déplacements.</p></div><button className={styles.outlineOnDark} onClick={onCatalog}>Comparer les formules</button><button className={styles.orangeButton} onClick={onCatalog}>Voir les offres</button></section>
    <div className={styles.discoveryHeading}><h3>Découvrir d’autres protections pour votre quotidien</h3><button onClick={onCatalog}>Voir le catalogue complet <span aria-hidden="true">→</span></button></div><div className={styles.miniProducts}>{products.filter((item) => !contracts.some((c) => c.productId === item.id && c.status === 'active')).slice(0, 3).map((item) => <button key={item.id} className={styles.miniProduct} onClick={() => onCatalog()}><Glyph product={item} /><strong>{item.name}</strong><span>Dès {money(item.formulas[0].monthlyPriceCents)} / mois</span></button>)}</div>
  </section>
}

function Catalog({ products, category, query, onCategory, onQuery, onDetails, onSubscribe }: { products: InsuranceProduct[]; category: (typeof categories)[number]['id']; query: string; onCategory: (category: (typeof categories)[number]['id']) => void; onQuery: (query: string) => void; onDetails: (id: string) => void; onSubscribe: (productId: string) => void }) {
  return <section className={styles.section} aria-labelledby="catalog-title"><div className={styles.sectionHeading}><div><p className={styles.eyebrow}>NOS OFFRES</p><h2 id="catalog-title">Catalogue des assurances <span>4 offres</span></h2></div><p className={styles.sectionIntro}>Comparez les garanties et choisissez la formule qui correspond à vos besoins.</p></div>
    <div className={styles.catalogToolbar}><div className={styles.categoryFilters} aria-label="Filtrer par catégorie">{categories.map((item) => <button key={item.id} className={category === item.id ? styles.pillSelected : ''} onClick={() => onCategory(item.id)}>{item.label}</button>)}</div><label className={styles.searchBox}><Icon name="search" size={16} /><span className={styles.srOnly}>Rechercher une garantie</span><input value={query} onChange={(event) => onQuery(event.target.value)} placeholder="Rechercher une garantie..." /></label></div>
    {products.length ? <div className={styles.offerGrid}>{products.map((item) => <OfferCard key={item.id} product={item} onDetails={() => onDetails(item.id)} onSubscribe={() => onSubscribe(item.id)} />)}</div> : <EmptyState title="Aucun résultat" body="Aucune offre ne correspond à cette recherche. Essayez un autre terme ou une autre catégorie." action="Effacer la recherche" onAction={() => { onQuery(''); onCategory('all') }} />}
  </section>
}

function OfferCard({ product, onDetails, onSubscribe }: { product: InsuranceProduct; onDetails: () => void; onSubscribe: () => void }) {
  return <article className={styles.offerCard}><div className={styles.offerHeading}><Glyph product={product} /><div><small>À partir de</small><strong>{money(product.formulas[0].monthlyPriceCents)}<small> / mois</small></strong></div></div><h3>{product.name}</h3><p>{product.description}</p><ul>{product.features.slice(0, 3).map((item) => <li key={item}><span aria-hidden="true">✓</span>{item}</li>)}</ul><div className={styles.offerActions}><button className={styles.outlineButton} onClick={onDetails}>Voir les garanties</button><button className={styles.primaryButton} onClick={onSubscribe}>Souscrire <span aria-hidden="true">→</span></button></div></article>
}

function ProductDetails({ product, onBack, onSubscribe }: { product: InsuranceProduct; onBack: () => void; onSubscribe: (productId: string, formulaId?: string) => void }) {
  const [formulaId, setFormulaId] = useState(product.formulas[0].id)
  const formula = product.formulas.find((item) => item.id === formulaId) ?? product.formulas[0]
  return <section className={styles.section} aria-labelledby="product-detail-title"><button className={styles.backLink} onClick={onBack}>← Retour au catalogue des assurances</button><div className={styles.productIntro}><Glyph product={product} /><div><p className={styles.eyebrow}>{categoryLabels[product.category]}</p><h2 id="product-detail-title">{product.name}</h2><p>{product.description}</p></div><div className={styles.productPrice}><small>À partir de</small><strong>{money(product.formulas[0].monthlyPriceCents)}<small> / mois</small></strong></div></div>
    <div className={styles.productDetailGrid}><article className={styles.detailBlock}><h3>Garanties principales</h3><ul className={styles.checkList}>{product.guarantees.map((item) => <li key={item}><span>✓</span>{item}</li>)}</ul><h3>Franchises indicatives</h3><ul className={styles.plainList}>{product.deductibles.map((item) => <li key={item}>{item}</li>)}</ul><h3>Exclusions principales</h3><ul className={styles.plainList}>{product.exclusions.map((item) => <li key={item}>{item}</li>)}</ul></article><article className={styles.formulaBlock}><div className={styles.sectionHeading}><div><p className={styles.eyebrow}>COMPARATIF DE COTISATION</p><h3>Choisissez votre formule</h3></div></div><div className={styles.formulaGrid}>{product.formulas.map((item) => <FormulaCard key={item.id} formula={item} selected={item.id === formulaId} onSelect={() => setFormulaId(item.id)} compact />)}</div><button className={styles.primaryButton} onClick={() => onSubscribe(product.id, formula.id)}>Souscrire avec {formula.name} · {money(formula.monthlyPriceCents)} / mois</button></article></div></section>
}

function FormulaCard({ formula, selected, onSelect, compact = false }: { formula: InsuranceProduct['formulas'][number]; selected: boolean; onSelect: () => void; compact?: boolean }) {
  return <article className={`${styles.formulaCard} ${selected ? styles.formulaSelected : ''} ${compact ? styles.formulaCompact : ''}`}><label className={styles.formulaChoice}><input type="radio" checked={selected} onChange={onSelect} /><strong>{formula.name}</strong><b>{money(formula.monthlyPriceCents)}<small> / mois</small></b><span>{formula.summary}</span></label><ul>{formula.guarantees.slice(0, compact ? 3 : 4).map((item) => <li key={item}>✓ {item}</li>)}</ul></article>
}

function SubscriptionFlow({ product, draft, step, errors, busy, error, contracts, onDraft, onStep, onDetails, onConfirm, onReset, onViewContract, price }: { product: InsuranceProduct; draft: SubscriptionDraft; step: SubscriptionStep; errors: InsuranceFormErrors; busy: boolean; error: string; contracts: InsuranceContract[]; onDraft: (draft: Partial<SubscriptionDraft>) => void; onStep: (step: SubscriptionStep) => void; onDetails: (event: FormEvent) => void; onConfirm: () => void; onReset: () => void; onViewContract: (id: string) => void; price: number }) {
  const newContractId = step === 4 ? [...contracts].reverse().find((item) => item.productId === product.id && item.formulaId === draft.formulaId && item.status === 'active')?.id ?? '' : ''
  const formula = product.formulas.find((item) => item.id === draft.formulaId) ?? product.formulas[0]
  const setDetails = (id: string, value: string) => { onDraft({ details: { ...draft.details, [id]: value } }) }
  return <section className={styles.section} aria-labelledby="subscription-title"><div className={styles.workflowTitle}><div><p className={styles.eyebrow}>SOUSCRIPTION</p><h2 id="subscription-title">Souscrire : {product.name}</h2></div><button className={styles.closeFlow} onClick={onReset} aria-label="Quitter la souscription">×</button></div><Stepper step={step} />
    {step === 1 && <div className={styles.wizardPanel}><p className={styles.eyebrow}>FORMULE ET OPTIONS</p><h3>Choisissez votre niveau de couverture</h3><p className={styles.panelIntro}>Personnalisez votre protection selon vos besoins.</p><div className={styles.formulaGrid}>{product.formulas.map((item) => <FormulaCard key={item.id} formula={item} selected={draft.formulaId === item.id} onSelect={() => onDraft({ formulaId: item.id })} />)}</div>{product.options.length > 0 && <fieldset className={styles.optionFieldset}><legend>Options complémentaires recommandées</legend>{product.options.map((option) => <label className={styles.optionRow} key={option.id}><input type="checkbox" checked={draft.optionIds.includes(option.id)} onChange={() => onDraft({ optionIds: toggleOption(draft.optionIds, option.id) })} /><span><strong>{option.name}</strong><small>{option.description}</small></span><b>+ {money(option.monthlyPriceCents)} / mois</b></label>)}</fieldset>}<div className={styles.totalBar}><span>Montant de votre cotisation mensuelle :</span><strong>{money(price)} / mois</strong></div><div className={styles.formActions}><button className={styles.outlineButton} onClick={onReset}>Annuler</button><button className={styles.primaryButton} onClick={() => onStep(2)}>Continuer vers les informations <span aria-hidden="true">→</span></button></div></div>}
    {step === 2 && <form className={styles.wizardPanel} onSubmit={onDetails} noValidate><p className={styles.eyebrow}>INFORMATIONS DU CONTRAT</p><h3>Informations sur votre couverture</h3><p className={styles.panelIntro}>Ces informations permettent d’adapter la proposition et l’assistance.</p><div className={styles.formGrid}>{product.fields.map((field) => <Field key={field.id} field={field} value={draft.details[field.id] ?? ''} error={errors[field.id]} onChange={(value) => setDetails(field.id, value)} details={draft.details} />)}</div>{error && <p role="alert" className={styles.errorText}>{error}</p>}<p className={styles.fictionNote}>Votre demande sera enregistrée dans cet aperçu et ne sera pas transmise à votre assureur.</p><div className={styles.formActions}><button type="button" className={styles.outlineButton} onClick={() => onStep(1)}>← Retour</button><button type="submit" className={styles.primaryButton}>Vérifier mon contrat <span aria-hidden="true">→</span></button></div></form>}
    {step === 3 && <div className={styles.wizardPanel}><p className={styles.eyebrow}>VÉRIFICATION DE VOTRE SOUSCRIPTION</p><h3>Récapitulatif de votre offre</h3><dl className={styles.reviewList}><ReviewRow label="Produit" value={product.name} /><ReviewRow label="Formule" value={formula.name} /><ReviewRow label="Options" value={draft.optionIds.length ? product.options.filter((item) => draft.optionIds.includes(item.id)).map((item) => item.name).join(', ') : 'Aucune option supplémentaire'} /><ReviewRow label="Date d’effet" value={formatLocalDate(draft.details.effectiveDate || draft.details.startDate)} /><ReviewRow label="Cotisation mensuelle" value={money(price)} /><ReviewRow label="Informations déclarées" value={Object.entries(draft.details).map(([key, value]) => `${product.fields.find((item) => item.id === key)?.label ?? key} : ${displayFieldValue(key, value)}`).join(' · ')} /></dl><label className={styles.consentRow}><input type="checkbox" checked={draft.approvedTerms} onChange={(event) => onDraft({ approvedTerms: event.target.checked })} />Je confirme avoir lu les conditions de cette offre.</label><label className={styles.consentRow}><input type="checkbox" checked={draft.approvedMandate} onChange={(event) => onDraft({ approvedMandate: event.target.checked })} />Je confirme avoir vérifié les informations de prélèvement indiquées.</label>{error && <p role="alert" className={styles.errorText}>{error}</p>}<div className={styles.formActions}><button className={styles.outlineButton} onClick={() => onStep(2)}>← Retour aux informations</button><button className={styles.primaryButton} disabled={!draft.approvedTerms || !draft.approvedMandate || busy} onClick={onConfirm}>{busy ? 'Enregistrement…' : 'Confirmer ma demande'}</button></div></div>}
    {step === 4 && <div className={styles.successPanel}><span className={styles.successIcon}>✓</span><p className={styles.eyebrow}>CONFIRMATION</p><h3>Demande enregistrée</h3><p>Votre demande a été enregistrée dans cet aperçu. Elle n’a pas été transmise et aucune couverture n’est activée.</p><dl className={styles.reviewList}><ReviewRow label="Référence de demande" value={contracts.find((item) => item.id === newContractId)?.reference ?? 'En attente'} /><ReviewRow label="Formule" value={`${product.name} · ${formula.name}`} /><ReviewRow label="Cotisation mensuelle" value={money(price)} /><ReviewRow label="Statut" value="Demande non transmise" /></dl><div className={styles.formActions}><button className={styles.outlineButton} onClick={onReset}>Retour à mes assurances</button><button className={styles.primaryButton} disabled={!newContractId} onClick={() => onViewContract(newContractId)}>Consulter le récapitulatif</button></div></div>}
  </section>
}

function Stepper({ step }: { step: SubscriptionStep }) {
  const labels = ['Formule', 'Détails', 'Vérification', 'Confirmation']
  return <ol className={styles.stepper} aria-label="Étapes de souscription">{labels.map((label, index) => { const value = index + 1; return <li key={label} className={value < step ? styles.stepComplete : value === step ? styles.stepCurrent : ''} aria-current={value === step ? 'step' : undefined}><span>{value < step ? '✓' : value}</span><small>{label}</small></li> })}</ol>
}

function CancellationStepper({ step }: { step: 1 | 2 }) {
  return <ol className={styles.cancelStepper} aria-label="Étapes de résiliation">{['Demande', 'Confirmation'].map((label, index) => { const value = index + 1; return <li key={label} className={value === step ? styles.stepCurrent : value < step ? styles.stepComplete : ''} aria-current={value === step ? 'step' : undefined}><span>{value < step ? '✓' : value}</span><small>{label}</small></li> })}</ol>
}

function Field({ field, value, error, details, onChange }: { field: InsuranceProduct['fields'][number]; value: string; error?: string; details: Record<string, string>; onChange: (value: string) => void }) {
  const accounts = mockAccounts.filter((account) => account.id === 'courant')
  const minDate = field.id === 'endDate' ? details.startDate || today() : field.type === 'date' ? today() : undefined
  return <label className={styles.field}><span>{field.label}{field.required && <b aria-hidden="true"> *</b>}</span>{field.type === 'select' ? <select value={value} onChange={(event) => onChange(event.target.value)} aria-invalid={!!error}><option value="">Sélectionner…</option>{field.id === 'debitAccountId' ? accounts.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.maskedIban}</option>) : field.options?.map((item) => <option key={item} value={item}>{item}</option>)}</select> : <input type={field.type} value={value} placeholder={field.placeholder} min={field.type === 'date' ? minDate : field.type === 'number' ? 1 : undefined} max={field.type === 'number' ? 2000 : undefined} onChange={(event) => onChange(event.target.value)} aria-invalid={!!error} />}{error && <small className={styles.fieldError} role="alert">{error}</small>}</label>
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return <div><dt>{label}</dt><dd>{value}</dd></div>
}

function ContractDetails({ contract, product, onBack, onModify, onCancel, onReinstate }: { contract: InsuranceContract; product: InsuranceProduct; onBack: () => void; onModify: () => void; onCancel: () => void; onReinstate: () => void }) {
  const formula = product.formulas.find((item) => item.id === contract.formulaId)
  const fieldRows = product.fields.filter((field) => contract.details[field.id]).map((field) => ({ label: field.label, value: displayFieldValue(field.id, contract.details[field.id]) }))
  const selectedOptions = product.options.filter((item) => contract.optionIds.includes(item.id))
  return <section className={styles.section} aria-labelledby="contract-detail-title"><button className={styles.backLink} onClick={onBack}>← Retour à la liste de mes contrats</button><div className={styles.contractDetailHero}><div><p className={styles.eyebrow}>ESPACE CLIENT SOPRIA PARTICULIER · {contract.reference}</p><h2 id="contract-detail-title">{product.name} — Formule {formula?.name}</h2><p>{contract.reference} · Prise d’effet le {formatLocalDate(contract.effectiveDate)}</p></div><div className={styles.detailPrice}><Status status={contract.status} /><strong>{money(contract.monthlyPriceCents)}<small> / mois</small></strong><span>Prochain prélèvement {contract.status === 'active' ? formatLocalDate(contract.nextPaymentDate) : contract.endDate ? `jusqu’au ${formatLocalDate(contract.endDate)}` : 'suspendu'}</span></div></div>
    {contract.status === 'cancellation-scheduled' && <div className={styles.warningBanner}><strong>Demande de résiliation enregistrée</strong><span>Cette demande n’a pas été transmise. Contactez votre assureur pour vérifier sa prise en compte.</span></div>}{contract.status === 'terminated' && <div className={styles.neutralBanner}>Fin de couverture enregistrée le {formatLocalDate(contract.endDate ?? '')}. Vérifiez sa prise en compte auprès de votre assureur.</div>}
    <div className={styles.detailColumns}><article className={styles.detailBlock}><h3>Caractéristiques du contrat</h3><dl className={styles.detailRows}><ReviewRow label="Formule" value={formula?.name ?? '—'} /><ReviewRow label="Référence" value={contract.reference} /><ReviewRow label="Date d’effet" value={formatLocalDate(contract.effectiveDate)} /><ReviewRow label="Statut" value={statusLabels[contract.status]} />{fieldRows.map((item) => <ReviewRow key={item.label} {...item} />)}{contract.cancellationReason && <ReviewRow label="Motif de résiliation" value={contract.cancellationReason} />}</dl></article><article className={styles.detailBlock}><h3>Garanties incluses</h3><ul className={styles.checkList}>{formula?.guarantees.map((item) => <li key={item}><span>✓</span>{item}</li>)}</ul>{selectedOptions.length > 0 && <><h3>Options souscrites</h3><ul className={styles.plainList}>{selectedOptions.map((item) => <li key={item.id}>{item.name} · {money(item.monthlyPriceCents)} / mois</li>)}</ul></>}<h3>Franchises & exclusions</h3><ul className={styles.plainList}>{product.deductibles.map((item) => <li key={item}>{item}</li>)}{product.exclusions.map((item) => <li key={item}>{item}</li>)}</ul></article></div>
    <div className={styles.detailActions}><button className={styles.outlineButton} onClick={onBack}>Retour à mes contrats</button>{contract.status === 'active' && <><button className={styles.outlineButton} onClick={onModify}>Modifier mon contrat</button><button className={styles.dangerButton} onClick={onCancel}>Résilier</button></>}{contract.status === 'cancellation-scheduled' && <button className={styles.primaryButton} onClick={onReinstate}>Annuler la résiliation</button>}</div>
  </section>
}

function ModificationView({ contract, product, draft, currentPrice, nextPrice, error, onDraft, onBack, onConfirm }: { contract: InsuranceContract; product: InsuranceProduct; draft: ModificationDraft; currentPrice: number; nextPrice: number; error: string; onDraft: (draft: ModificationDraft) => void; onBack: () => void; onConfirm: () => void }) {
  const difference = nextPrice - currentPrice
  return <section className={styles.section} aria-labelledby="modify-title"><button className={styles.backLink} onClick={onBack}>← Annuler et retourner au contrat</button><div className={styles.workflowTitle}><div><p className={styles.eyebrow}>AVENANT DÉMATÉRIALISÉ · {contract.reference}</p><h2 id="modify-title">Modifier votre formule d’assurance</h2><p>Ajustez la couverture de {product.name}. Le montant est recalculé selon la formule et les options choisies.</p></div><span className={styles.status}>{statusLabels[contract.status]}</span></div><div className={styles.modifyLayout}><div className={styles.modifyForm}><h3>Choisir une nouvelle formule</h3><p>Formule actuelle : <strong>{product.formulas.find((item) => item.id === contract.formulaId)?.name}</strong></p>{product.formulas.map((item) => <FormulaCard key={item.id} formula={item} selected={draft.formulaId === item.id} onSelect={() => onDraft({ ...draft, formulaId: item.id })} compact />)}<fieldset className={styles.optionFieldset}><legend>Options modulables</legend>{product.options.map((item) => <label className={styles.optionRow} key={item.id}><input type="checkbox" checked={draft.optionIds.includes(item.id)} onChange={() => onDraft({ ...draft, optionIds: toggleOption(draft.optionIds, item.id) })} /><span><strong>{item.name}</strong><small>{item.description}</small></span><b>+ {money(item.monthlyPriceCents)} / mois</b></label>)}</fieldset>{error && <p role="alert" className={styles.errorText}>{error}</p>}<div className={styles.formActions}><button className={styles.outlineButton} onClick={onBack}>Annuler</button><button className={styles.primaryButton} onClick={onConfirm}>Enregistrer la modification</button></div></div><aside className={styles.priceCompare}><p className={styles.eyebrow}>COMPARATIF DE COTISATION</p><dl><ReviewRow label="Cotisation actuelle" value={`${money(currentPrice)} / mois`} /><ReviewRow label="Nouvelle cotisation" value={`${money(nextPrice)} / mois`} /><ReviewRow label="Différence mensuelle" value={`${difference > 0 ? '+' : ''}${money(difference)} / mois`} /><ReviewRow label="Date d’effet proposée" value={formatLocalDate(addDays(today(), 1))} /><ReviewRow label="Options modifiées" value={draft.optionIds.length ? product.options.filter((item) => draft.optionIds.includes(item.id)).map((item) => item.name).join(', ') : 'Aucune'} /></dl><p>La modification ne sera appliquée qu’après confirmation.</p></aside></div></section>
}

function CancellationView({ contract, product, draft, step, errors, error, onDraft, onStep, onBack, onContinue, onConfirm }: { contract: InsuranceContract; product: InsuranceProduct; draft: CancellationDraft; step: 1 | 2; errors: InsuranceFormErrors; error: string; onDraft: (draft: CancellationDraft) => void; onStep: (step: 1 | 2) => void; onBack: () => void; onContinue: () => void; onConfirm: () => void }) {
  return <section className={styles.section} aria-labelledby="cancel-title"><button className={styles.backLink} onClick={onBack}>← {step === 1 ? 'Retour au contrat' : 'Modifier ma demande'}</button><div className={styles.workflowTitle}><div><p className={styles.eyebrow}>DEMANDE DE RÉSILIATION · {contract.reference}</p><h2 id="cancel-title">Résilier {product.name}</h2></div><span className={styles.status}>{statusLabels[contract.status]}</span></div><CancellationStepper step={step} /><div className={styles.wizardPanel}><dl className={styles.reviewList}><ReviewRow label="Contrat" value={`${product.name} · ${contract.reference}`} /><ReviewRow label="Formule" value={product.formulas.find((item) => item.id === contract.formulaId)?.name ?? '—'} /><ReviewRow label="Cotisation" value={`${money(contract.monthlyPriceCents)} / mois`} /><ReviewRow label="Statut actuel" value={statusLabels[contract.status]} />{step === 2 && <ReviewRow label="Date de fin prévisionnelle" value={formatLocalDate(addDays(today(), 30))} />}</dl>{step === 1 ? <><label className={styles.field}><span>Motif de résiliation <b>*</b></span><select value={draft.reason} onChange={(event) => onDraft({ ...draft, reason: event.target.value })}><option value="">Choisir un motif</option>{cancellationReasons.map((item) => <option key={item}>{item}</option>)}</select>{errors.reason && <small role="alert" className={styles.fieldError}>{errors.reason}</small>}</label><label className={styles.field}><span>Commentaire (facultatif)</span><textarea rows={3} maxLength={300} value={draft.comment ?? ''} onChange={(event) => onDraft({ ...draft, comment: event.target.value })} placeholder="Vous pouvez ajouter une précision." /></label><div className={styles.formActions}><button className={styles.outlineButton} onClick={onBack}>Annuler</button><button className={styles.primaryButton} onClick={onContinue}>Continuer vers la confirmation <span aria-hidden="true">→</span></button></div></> : <><p className={styles.panelIntro}>Après confirmation, la demande sera enregistrée dans cet aperçu. Elle ne sera pas transmise à votre assureur et ne modifiera pas votre couverture.</p>{error && <p role="alert" className={styles.errorText}>{error}</p>}<div className={styles.formActions}><button className={styles.outlineButton} onClick={() => onStep(1)}>Retour</button><button className={styles.dangerButton} onClick={onConfirm}>Confirmer la demande de résiliation</button></div></>}</div></section>
}

function ConfirmDialog({ action, contract, product, price, formulaName, optionSummary, busy, onCancel, onConfirm }: { action: Exclude<ConfirmAction, null>; contract: InsuranceContract; product?: InsuranceProduct; price: number; formulaName: string; optionSummary: string; busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  const cancelButton = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const cancelHandler = useRef(onCancel)
  useEffect(() => { cancelHandler.current = onCancel }, [onCancel])
  useEffect(() => {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    cancelButton.current?.focus()
    return () => { if (returnFocus.current?.isConnected) returnFocus.current.focus() }
  }, [])
  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape' && !busy) { event.preventDefault(); cancelHandler.current(); return }
    if (event.key !== 'Tab') return
    const controls = dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)')
    if (!controls?.length) return
    const first = controls[0]
    const last = controls[controls.length - 1]
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
  }
  const title = action === 'modify' ? 'Confirmer la modification' : action === 'cancel' ? 'Confirmer la demande de résiliation' : 'Annuler la résiliation programmée ?'
  const body = action === 'modify' ? `Cotisation actuelle : ${money(contract.monthlyPriceCents)} / mois. Nouvelle cotisation : ${money(price)} / mois avec la formule ${formulaName} et les options suivantes : ${optionSummary}. Cette modification sera enregistrée dans cet aperçu et ne sera pas transmise à votre assureur.` : action === 'cancel' ? `La demande concernant le contrat ${contract.reference} sera enregistrée dans cet aperçu, sans être transmise à votre assureur.` : `La demande de résiliation du contrat ${contract.reference} sera retirée de cet aperçu. Aucun changement ne sera transmis à votre assureur.`
  return <div className={styles.dialogBackdrop} onMouseDown={(event) => { if (event.currentTarget === event.target && !busy) onCancel() }}><section ref={dialog} className={styles.dialog} role="alertdialog" aria-modal="true" aria-labelledby="insurance-dialog-title" aria-describedby="insurance-dialog-description" onKeyDown={handleKeyDown}><span className={styles.dialogIcon}>!</span><h2 id="insurance-dialog-title">{title}</h2><p id="insurance-dialog-description">{product?.name} · {body}</p><div className={styles.formActions}><button ref={cancelButton} className={styles.outlineButton} onClick={onCancel} disabled={busy}>Annuler</button><button className={action === 'cancel' ? styles.dangerButton : styles.primaryButton} onClick={onConfirm} disabled={busy}>{busy ? 'Enregistrement…' : 'Confirmer'}</button></div></section></div>
}

function EmptyState({ title, body, action, onAction }: { title: string; body: string; action: string; onAction: () => void }) {
  return <div className={styles.emptyState}><span aria-hidden="true">◇</span><h3>{title}</h3><p>{body}</p><button className={styles.primaryButton} onClick={onAction}>{action}</button></div>
}

function displayFieldValue(id: string, value: string) {
  if (id === 'effectiveDate' || id === 'startDate' || id === 'endDate') return formatLocalDate(value)
  const account = id === 'debitAccountId' ? mockAccounts.find((item) => item.id === value) : undefined
  return account?.name ?? value
}

