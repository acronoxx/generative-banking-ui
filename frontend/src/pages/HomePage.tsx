import { WelcomeSection } from "../components/WelcomeSection";
import { ChatWorkspace } from "../features/assistant/components/ChatWorkspace";
import styles from "./HomePage.module.css";

type HomePageProps = { hidden: boolean; onGuide: () => void };

export function HomePage({ hidden, onGuide }: HomePageProps) {
  return (
    <main id="accueil" hidden={hidden} className={`page-container ${styles.main}`}>
      <WelcomeSection />
      <ChatWorkspace onGuide={onGuide} />
    </main>
  );
}
