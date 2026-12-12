const BACKEND_URL =
  import.meta.env.VITE_BACKEND_URL ||
  "http://127.0.0.1:8000";

export interface LoginResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export interface AuthenticatedUser {
  id: number;
  username: string;
  role: string;
}

export async function login(
  email: string,
  pin: string
): Promise<LoginResponse> {

  const response = await fetch(`${BACKEND_URL}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, pin }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => null);

    throw new Error(
      typeof error?.detail === "string"
        ? error.detail
        : "Identifiants invalides ou connexion impossible."
    );
  }

  return response.json();
}


export async function getCurrentUser(
  token: string
): Promise<AuthenticatedUser> {

  const response = await fetch(`${BACKEND_URL}/auth/me`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error("Session invalide ou expirée.");
  }

  return response.json();
}
export async function logout(token: string): Promise<void> {

  const response = await fetch(`${BACKEND_URL}/auth/logout`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok && response.status !== 401) {
    throw new Error("Impossible de révoquer la session.");
  }
}