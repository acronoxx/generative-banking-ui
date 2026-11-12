// Direct calls from the page to the backend (/api), without the agent.

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL

// Session token of the connected customer, kept in memory only.
// To be decided: the login mode. The login page (not written yet) will call setSessionToken.
let sessionToken: string | null = null

export const setSessionToken = (token: string | null) => {
  sessionToken = token
}

// Errors are thrown with a message that can be shown to the customer as is.
export async function post<T>(path: string, body?: unknown): Promise<T> {
  if (!BACKEND_URL) throw new Error('Le service bancaire n’est pas configuré (VITE_BACKEND_URL manquant).')

  let response: Response
  try {
    response = await fetch(`${BACKEND_URL}/api${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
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
