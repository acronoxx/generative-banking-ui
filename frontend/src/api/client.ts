// Direct calls from the page to the backend (/api), without the agent.

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL

// Session token of the connected customer, kept in memory only (a reload asks to log in again).
// Set by App.tsx after the login page (pages/LoginPage.tsx).
let sessionToken: string | null = null

export const setSessionToken = (token: string | null) => {
  sessionToken = token
}

// Authorization header of the connected customer, empty when nobody is connected.
// Also sent to the CopilotKit runtime (main.tsx), which forwards it to the agent:
// the agent gives it to the banking tools, never to the model.
export const authorizationHeader = (): Record<string, string> =>
  sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}

// Errors are thrown with a message that can be shown to the customer as is.
export const post = <T>(path: string, body?: unknown) => request<T>('POST', path, body)
export const get = <T>(path: string) => request<T>('GET', path)

async function request<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  if (!BACKEND_URL) throw new Error('Le service bancaire n’est pas configuré (VITE_BACKEND_URL manquant).')

  let response: Response
  try {
    response = await fetch(`${BACKEND_URL}/api${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...authorizationHeader(),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    // Network error: backend stopped, wrong address or request blocked (CORS)
    throw new Error('Le service bancaire est injoignable. Réessayez dans un instant.')
  }

  const data = await response.json().catch(() => ({}))
  // FastAPI puts the error message in "detail"
  if (!response.ok) {
    throw new Error(typeof data.detail === 'string' ? data.detail : `La demande a échoué (erreur ${response.status}).`)
  }
  return data as T
}
