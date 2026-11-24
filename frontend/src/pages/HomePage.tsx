import { CopilotChat } from "@copilotkit/react-core/v2";
import { WelcomeSection } from "../components/WelcomeSection";
import styles from "./HomePage.module.css";

// French texts of the CopilotKit chat (default texts are in English)
const chatLabels = {
  chatInputPlaceholder: "Posez une question sur vos comptes",
  welcomeMessageText: "Comment puis-je vous aider aujourd’hui ?",
  chatDisclaimerText: "SoprIA peut se tromper. Vérifiez les informations importantes.",
};

export function HomePage() {
  return (
    <main id="accueil" className={`page-container ${styles.main}`}>
      <WelcomeSection />
      <CopilotChat labels={chatLabels} />
    </main>
  );
}