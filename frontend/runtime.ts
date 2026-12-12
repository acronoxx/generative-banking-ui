/* Runtime CopilotKit (Port 4000) :
Serves as a relay between the page and the agent.
Uses AG-UI with python agent(s) and transforms A2UI interfaces
that the agent(s) produce(s) into surfaces to print.
*/

import { HttpAgent } from "@ag-ui/client";
import { CopilotRuntime } from "@copilotkit/runtime/v2";
import { createCopilotExpressHandler } from "@copilotkit/runtime/v2/express";
import express from "express";

// Variables from the .env file (see .env.example)
try { process.loadEnvFile(); } catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
const AGENT_URL = process.env.AGENT_URL ?? "http://127.0.0.1:8001/";
const PORT = Number(process.env.RUNTIME_PORT ?? 4000);

const runtime = new CopilotRuntime({
    agents: { default: new HttpAgent({ url: AGENT_URL }) },
    // A2UI processing on, but without the generate_a2ui tool that CopilotKit would add to the
    // agent (a sub-agent that copies the figures): our agent has its own show_interface tool.
    a2ui: { injectA2UITool: false },
});

const app = express();
app.use(createCopilotExpressHandler({ runtime, basePath: "/api/copilotkit" }));

// Conversation titles: the page sends the first message of a conversation, the agent asks
// the model for a short title (POST /title). Relayed here so that the page only talks to the runtime.
// Declared after the CopilotKit handler: its CORS middleware also answers the page for this route.
app.post("/api/title", express.json(), async (req, res) => {
    try {
        const response = await fetch(new URL("title", AGENT_URL), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message: String(req.body?.message ?? "") }),
        });
        res.status(response.status).json(await response.json());
    } catch {
        res.status(502).json({ error: "Agent unreachable" });
    }
});
app.listen(PORT, () =>
    console.log(`Runtime CopilotKit : http://localhost:${PORT}/api/copilotkit (agent : ${AGENT_URL})`),
);
