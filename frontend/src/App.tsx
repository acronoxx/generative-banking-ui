import { Suspense, lazy, useEffect, useState, useSyncExternalStore } from 'react'
import { Header } from './components/layout/Header'
import { Footer } from './components/layout/Footer'
import { InformationDialog } from './components/InformationDialog'
import type { InformationTopic } from './data/information'
import { HomePage } from './pages/HomePage'
import { ProfilePage } from './pages/ProfilePage'
import styles from './App.module.css'

const AccountConsultationDevDemo = import.meta.env.DEV
  ? lazy(() => import('./generative/AccountConsultationDevDemo').then((module) => ({ default: module.AccountConsultationDevDemo })))
  : null
const BeneficiaryManagementDevDemo = import.meta.env.DEV
  ? lazy(() => import('./features/beneficiaries/BeneficiaryManagementDevDemo'))
  : null
const CardsDevDemo = import.meta.env.DEV
  ? lazy(() => import('./features/cards/CardsDevDemo'))
  : null
const InsuranceDevDemo = import.meta.env.DEV
  ? lazy(() => import('./features/insurance/InsuranceDevDemo'))
  : null

function subscribeToNavigation(callback: () => void) {
  window.addEventListener('hashchange', callback)
  return () => window.removeEventListener('hashchange', callback)
}

function getRoute() { return window.location.hash }

export default function App() {
  const route = useSyncExternalStore(subscribeToNavigation, getRoute)
  const routeName = route.split('/')[1]
  const activePage = routeName === 'profil' ? 'profile' : 'home'
  const allowDevDemo = import.meta.env.DEV && routeName !== 'accueil' && routeName !== 'profil'
  const isGenUIDemo = allowDevDemo && new URLSearchParams(window.location.search).has('genui-demo')
  const isBeneficiariesDemo = allowDevDemo && new URLSearchParams(window.location.search).has('beneficiaries-demo')
  const isCardsDemo = allowDevDemo && new URLSearchParams(window.location.search).has('cards-demo')
  const isInsuranceDemo = allowDevDemo && new URLSearchParams(window.location.search).has('insurance-demo')
  const [informationTopic, setInformationTopic] = useState<InformationTopic | null>(null)

  useEffect(() => {
    document.title = isInsuranceDemo ? 'Gestion des assurances | SoprIA' : isCardsDemo ? 'Gestion des cartes bancaires | SoprIA' : isBeneficiariesDemo ? 'Gestion des bénéficiaires | SoprIA' : isGenUIDemo ? 'Banc d’essai GenUI | SoprIA' : activePage === 'profile' ? 'Mon profil | SoprIA' : 'Accueil | SoprIA'
    if (isBeneficiariesDemo) return
    const section = route.split('/')[2]
    // ProfilePage waits for its data before focusing a directly linked section.
    if (section && activePage === 'profile') return
    const target = document.querySelector<HTMLElement>('main:not([hidden]) h1')
    // Hash routes also support direct links, browser back and keyboard navigation.
    target?.focus({ preventScroll: true })
    if (route.startsWith('#/')) window.scrollTo(0, 0)
  }, [route, activePage, isGenUIDemo, isBeneficiariesDemo, isCardsDemo, isInsuranceDemo])

  return (
    <div className="app-shell">
      <a href={isInsuranceDemo ? '#insurance-demo-title' : isCardsDemo ? '#cards-demo-title' : isBeneficiariesDemo ? '#beneficiaries-demo-title' : isGenUIDemo ? '#genui-command' : activePage === 'home' ? '#assistant-message' : '#profile-title'} className={styles.skipLink} onClick={(event) => {
        event.preventDefault()
        const target = document.getElementById(isInsuranceDemo ? 'insurance-demo-title' : isCardsDemo ? 'cards-demo-title' : isBeneficiariesDemo ? 'beneficiaries-demo-title' : isGenUIDemo ? 'genui-command' : activePage === 'home' ? 'assistant-message' : 'profile-title') ?? document.querySelector<HTMLElement>('main:not([hidden]) h1')
        if (target && !target.matches('textarea, input')) target.tabIndex = -1
        target?.focus()
        target?.scrollIntoView({ block: 'center' })
      }}>
        {isInsuranceDemo ? 'Aller au module Assurances' : isCardsDemo ? 'Aller au module Cartes' : isBeneficiariesDemo ? 'Aller au module Bénéficiaires' : isGenUIDemo ? 'Aller au banc GenUI' : activePage === 'home' ? 'Aller à la saisie du message' : 'Aller au contenu du profil'}
      </a>
      <Header activePage={activePage} onHelp={() => setInformationTopic('help')} />
      {isInsuranceDemo && InsuranceDevDemo ? <div className={styles.devContent}><Suspense fallback={<main className="page-container">Chargement de la gestion des assurances…</main>}><InsuranceDevDemo /></Suspense></div> : isCardsDemo && CardsDevDemo ? <div className={styles.devContent}><Suspense fallback={<main className="page-container">Chargement de la gestion des cartes…</main>}><CardsDevDemo /></Suspense></div> : isBeneficiariesDemo && BeneficiaryManagementDevDemo ? <div className={styles.devContent}><Suspense fallback={<main className="page-container">Chargement de la gestion des bénéficiaires…</main>}><BeneficiaryManagementDevDemo /></Suspense></div> : isGenUIDemo && AccountConsultationDevDemo ? <div className={styles.devContent}><Suspense fallback={<main className="page-container">Chargement du banc d’essai GenUI…</main>}><AccountConsultationDevDemo /></Suspense></div> : <>
        <HomePage hidden={activePage !== 'home'} onGuide={() => setInformationTopic('prompts')} />
        <ProfilePage hidden={activePage !== 'profile'} section={route.split('/')[2] || ''} onInformation={setInformationTopic} />
      </>}
      <Footer onInformation={setInformationTopic} />
      <InformationDialog topic={informationTopic} onClose={() => setInformationTopic(null)} />
    </div>
  )
}
