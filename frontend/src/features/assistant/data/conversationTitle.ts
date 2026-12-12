// Title route of the CopilotKit runtime (runtime.ts), on the same server as /api/copilotkit
const RUNTIME_URL =
  import.meta.env.VITE_RUNTIME_URL ||
  "http://localhost:4000/api/copilotkit";

const TITLE_URL = new URL("/api/title", new URL(RUNTIME_URL, window.location.origin));

/**
 * Ask for a short title summarizing the first message of a conversation
 * (runtime -> agent POST /title -> model). Returns null if it fails:
 * the sidebar then keeps the first message as title.
 */
export async function requestTitle(message: string): Promise<string | null> {
  try {
    const response = await fetch(TITLE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { title?: unknown };
    return typeof data.title === "string" && data.title.trim() ? data.title.trim() : null;
  } catch {
    return null;
  }
}
