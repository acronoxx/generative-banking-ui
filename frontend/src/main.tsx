import { CopilotKitProvider } from "@copilotkit/react-core/v2";
import "@copilotkit/react-core/v2/styles.css";
import "./styles/global.css";

import { createRoot } from "react-dom/client";

import { App } from "./App";
import { catalog } from "./catalog";

import { AuthProvider, useAuth } from "./auth/AuthContext";
import LoginPage from "./auth/LoginPage";


function AuthenticatedApp() {

  const { token, isAuthenticated } = useAuth();

  if (!isAuthenticated || !token) {
    return <LoginPage />;
  }

  return (
    <CopilotKitProvider
      key={token}
      runtimeUrl={new URL(import.meta.env.VITE_RUNTIME_URL || "http://localhost:4000/api/copilotkit", window.location.origin).href}
      enableInspector={false}
      a2ui={{ catalog }}
      headers={{
        Authorization: `Bearer ${token}`,
      }}
    >
      <App />
    </CopilotKitProvider>
  );
}


createRoot(document.getElementById("root")!).render(
  <AuthProvider>
    <AuthenticatedApp />
  </AuthProvider>
);