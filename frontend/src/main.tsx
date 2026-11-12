import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { CopilotKitProvider } from "@copilotkit/react-core/v2";
import "@copilotkit/react-core/v2/styles.css";
import "./styles/global.css";
import { catalog } from "./catalog";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      {/* a2ui: the components the agent may display in the chat (src/catalog/) */}
      <CopilotKitProvider runtimeUrl={import.meta.env.VITE_RUNTIME_URL} a2ui={{ catalog }}>
        <App />
      </CopilotKitProvider>
    </BrowserRouter>
  </StrictMode>,
);
