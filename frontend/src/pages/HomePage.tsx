import { ChatWorkspace } from '../features/assistant/components/ChatWorkspace'
import styles from './HomePage.module.css'

export function HomePage({ hidden, onGuide }: { hidden: boolean; onGuide: () => void }) {
  return (
    <main id="accueil" hidden={hidden} className={`page-container ${styles.main}`}>
      {/* Not displayed, but kept for screen readers: App.tsx focuses it after each navigation. */}
      <h1 id="welcome-title" tabIndex={-1} className="sr-only">Accueil, assistant bancaire SoprIA</h1>
      {/* The chat: CopilotChat inside, with the components of the design (see ChatWorkspace). */}
      <ChatWorkspace onGuide={onGuide} />
    </main>
  )
}
