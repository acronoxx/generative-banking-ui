import { CopilotKitProvider } from "@copilotkit/react-core/v2";
import "@copilotkit/react-core/v2/styles.css";
import "./styles/global.css";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { catalog } from "./catalog";

// TEMPORARY (dev token): until the login exists, a fake session token from .env, sent to the
// runtime, which forwards it to the agent and the agent to the tools (the fake MCP server accepts
// any non-empty token). To remove with the login, which will send the real token.
const devToken = import.meta.env.VITE_DEV_TOKEN;
const headers: Record<string, string> = devToken ? { Authorization: `Bearer ${devToken}` } : {};

createRoot(document.getElementById("root")!).render(
  // a2ui: the components the agent may display in the chat (src/catalog/). Their schema is
  // sent to the agent with each message; the page renders the interfaces the agent describes.
  <CopilotKitProvider runtimeUrl={import.meta.env.VITE_RUNTIME_URL} enableInspector={false} a2ui={{ catalog }} headers={headers}>
    <App />
  </CopilotKitProvider>,
);
