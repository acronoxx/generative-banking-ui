import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  login,
  logout,
  getCurrentUser,
} from "./auth.api";
import type { ReactNode } from "react";


import type { AuthenticatedUser } from "./auth.api";


interface AuthContextType {
  token: string | null;
  user: AuthenticatedUser | null;
  isAuthenticated: boolean;
  signIn: (email: string, pin: string) => Promise<void>;
  signOut: () => Promise<void>;
}


interface AuthSession {
  token: string;
  user: AuthenticatedUser;
  expiresAt: number;
}


const AuthContext = createContext<AuthContextType | null>(
  null
);


export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {

  const [session, setSession] =
    useState<AuthSession | null>(null);


  async function signIn(email: string, pin: string) {

    const response = await login(email, pin);

    const currentUser = await getCurrentUser(
      response.access_token
    );

    if (currentUser.role !== "customer") {
      throw new Error(
        "Cette interface est réservée aux clients."
      );
    }

    setSession({
      token: response.access_token,
      user: currentUser,
      expiresAt: Date.now() + response.expires_in * 1000,
    });
  }


  async function signOut() {

  const currentToken = session?.token;

  if (currentToken) {
    await logout(currentToken);
  }

  setSession(null);
  window.location.hash = "#/accueil";
}


  useEffect(() => {

    if (!session) return;

    const remaining = Math.max(
      0,
      session.expiresAt - Date.now()
    );

    const timeout = window.setTimeout(
      () => setSession(null),
      remaining
    );

    return () => window.clearTimeout(timeout);

  }, [session]);


  return (
    <AuthContext.Provider
      value={{
        token: session?.token ?? null,
        user: session?.user ?? null,
        isAuthenticated: session !== null,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}


export function useAuth() {

  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider"
    );
  }

  return context;
}