import { CopilotChat } from "@copilotkit/react-core/v2";
import { useState } from "react";
import { InformationDialog } from "./components/InformationDialog";
import { Footer } from "./components/layout/Footer";
import { Header } from "./components/layout/Header";
import styles from "./pages/HomePage.module.css";
import type { InformationTopic } from "./data/information";

export function App() {
  // Topic of the information dialog currently open (null = closed)
  const [topic, setTopic] = useState<InformationTopic | null>(null);

  return (
    <div className="app-shell">
      <Header activePage="home" onHelp={() => setTopic("help")} />
      <main className={`page-container ${styles.main}`}>
        <CopilotChat labels={{ chatInputPlaceholder: "Posez une question sur vos comptes" }} />
      </main>
      <Footer onInformation={setTopic} />
      <InformationDialog topic={topic} onClose={() => setTopic(null)} />
    </div>
  );
}