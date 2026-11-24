import { WelcomeSection } from "../components/WelcomeSection";
import { ChatWorkspace } from "../features/assistant/components/ChatWorkspace";
import styles from "./HomePage.module.css";

type HomePageProps = { onGuide: () => void };

export function HomePage({ onGuide }: HomePageProps) {
  return (
    <main id="accueil" className={`page-container ${styles.main}`}>
      <WelcomeSection />
      <ChatWorkspace onGuide={onGuide} />
    </main>
  );
}
