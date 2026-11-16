import { useEffect, useState } from 'react'
import { useMatch } from 'react-router'
import { setSessionToken } from './api/client'
import { Header } from './components/layout/Header'
import { SessionButton } from './components/layout/SessionButton'
import { Footer } from './components/layout/Footer'
import { SkipLink } from './components/layout/SkipLink'
import { InformationDialog } from './components/InformationDialog'
import type { InformationTopic } from './data/information'
import { UiProfileMenu } from './features/uiProfile/UiProfileMenu'
import { UiProfileProvider } from './features/uiProfile/uiProfile'
import { HomePage } from './pages/HomePage'
import { LoginPage, type Session } from './pages/LoginPage'
import { ProfilePage } from './pages/ProfilePage'

// Nobody connected: the login page only. Once a customer is chosen, the application.
export default function App() {
  const [session, setSession] = useState<Session | null>(null)

  const login = (next: Session) => {
    // Read by the backend calls and by CopilotKit (headers, main.tsx) at each request
    setSessionToken(next.token)
    setSession(next)
  }
  const logout = () => {
    setSessionToken(null)
    setSession(null)
  }

  if (!session) {
    return (
      <div className="app-shell">
        <LoginPage onLogin={login} />
      </div>
    )
  }
  // key: the application starts afresh for each customer (conversations of the previous one dropped)
  return <ConnectedApp key={session.token} session={session} onLogout={logout} />
}

// Routes: "/" (home, with the chat) and "/profil" or "/profil/<section>".
function ConnectedApp({ session, onLogout }: { session: Session; onLogout: () => void }) {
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
    // UiProfileProvider: interface profile chosen in the header, sent to the agent with every message
    <UiProfileProvider>
      <div className="app-shell">
        <SkipLink activePage={activePage} />
        <Header onHelp={() => setInformationTopic('help')} actions={<><UiProfileMenu /><SessionButton name={session.name} onLogout={onLogout} /></>} />
        <HomePage hidden={activePage !== 'home'} onGuide={() => setInformationTopic('prompts')} />
        <ProfilePage hidden={activePage !== 'profile'} section={section} onInformation={setInformationTopic} />
        <Footer onInformation={setInformationTopic} />
        <InformationDialog topic={informationTopic} onClose={() => setInformationTopic(null)} />
      </div>
    </UiProfileProvider>
  )
}
