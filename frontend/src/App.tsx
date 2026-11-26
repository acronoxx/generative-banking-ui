import { useEffect, useState, useSyncExternalStore } from "react";
import { InformationDialog } from "./components/InformationDialog";
import { Footer } from "./components/layout/Footer";
import { Header } from "./components/layout/Header";
import { HomePage } from "./pages/HomePage";
import { ProfilePage } from "./pages/ProfilePage";
import type { InformationTopic } from "./data/information";
import styles from "./App.module.css";

// Hash routing (#/accueil, #/profil, #/profil/<section>): no router library,
// the browser fires "hashchange" and React re-reads the hash.
function subscribeToNavigation(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

function getRoute() {
  return window.location.hash;
}

export function App() {
  const route = useSyncExternalStore(subscribeToNavigation, getRoute);
  const activePage = route.split("/")[1] === "profil" ? "profile" : "home";
  const section = route.split("/")[2] || "";
  // Topic of the information dialog currently open (null = closed)
  const [topic, setTopic] = useState<InformationTopic | null>(null);

  useEffect(() => {
    document.title = activePage === "profile" ? "Mon profil | SoprIA" : "Accueil | SoprIA";
    // ProfilePage focuses a directly linked section itself, once its data is loaded
    if (section && activePage === "profile") return;
    // Move focus to the visible page title (keyboard and screen reader users)
    const target = document.querySelector<HTMLElement>("main:not([hidden]) h1");
    target?.focus({ preventScroll: true });
    if (route.startsWith("#/")) window.scrollTo(0, 0);
  }, [route, activePage, section]);

  return (
    <div className="app-shell">
      <a
        href={activePage === "home" ? "#accueil" : "#profile-title"}
        className={styles.skipLink}
        onClick={(event) => {
          // Prevent the default jump, which would change the hash and the route
          event.preventDefault();
          // Home: CopilotKit's text area has no id of ours, so it is found inside the page
          const target =
            activePage === "home"
              ? document.querySelector<HTMLElement>("#accueil textarea")
              : document.getElementById("profile-title");
          target?.focus();
          target?.scrollIntoView({ block: "center" });
        }}
      >
        {activePage === "home" ? "Aller à la saisie du message" : "Aller au contenu du profil"}
      </a>
      <Header activePage={activePage} onHelp={() => setTopic("help")} />
      {/* Both pages stay mounted: switching to the profile keeps the conversation */}
      <HomePage hidden={activePage !== "home"} onGuide={() => setTopic("prompts")} />
      <ProfilePage hidden={activePage !== "profile"} section={section} onInformation={setTopic} />
      <Footer onInformation={setTopic} />
      <InformationDialog topic={topic} onClose={() => setTopic(null)} />
    </div>
  );
}
