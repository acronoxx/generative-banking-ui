import { useEffect, useState } from 'react'
import { useMatch } from 'react-router'
import { Header } from './components/layout/Header'
import { Footer } from './components/layout/Footer'
import { SkipLink } from './components/layout/SkipLink'
import { InformationDialog } from './components/InformationDialog'
import type { InformationTopic } from './data/information'
import { HomePage } from './pages/HomePage'
import { ProfilePage } from './pages/ProfilePage'

// Routes: "/" (home, with the chat) and "/profil" or "/profil/<section>".
export default function App() {
  const profileMatch = useMatch('/profil/:section?')
  const activePage = profileMatch ? 'profile' : 'home'
  const section = profileMatch?.params.section ?? ''
  const [informationTopic, setInformationTopic] = useState<InformationTopic | null>(null)

  // After each navigation: tab title, focus on the page title (announced by screen readers), back to the top.
  useEffect(() => {
    document.title = activePage === 'profile' ? 'Mon profil | SoprIA' : 'Accueil | SoprIA'
    // A link to a profile section: ProfilePage focuses that section once its data is loaded.
    if (section) return
    document.querySelector<HTMLElement>('main:not([hidden]) h1')?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [activePage, section])

  // Both pages stay mounted (the inactive one is only hidden), so the conversation
  // is not lost when going to the profile and back.
  return (
    <div className="app-shell">
      <SkipLink activePage={activePage} />
      <Header onHelp={() => setInformationTopic('help')} />
      <HomePage hidden={activePage !== 'home'} onGuide={() => setInformationTopic('prompts')} />
      <ProfilePage hidden={activePage !== 'profile'} section={section} onInformation={setInformationTopic} />
      <Footer onInformation={setInformationTopic} />
      <InformationDialog topic={informationTopic} onClose={() => setInformationTopic(null)} />
    </div>
  )
}
