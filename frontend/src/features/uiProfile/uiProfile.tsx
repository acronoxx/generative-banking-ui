import { createContext, useContext, useState } from 'react'
import type { ReactNode } from 'react'
import { useAgentContext } from '@copilotkit/react-core/v2'

// Interface profiles: the agent adapts its interfaces to the chosen profile
// (number of components, vocabulary, charts). Same ids as agents/agent_01/profiles.py.
export const UI_PROFILES = [
  { id: 'standard', label: 'Standard', description: 'Affichage par défaut' },
  { id: 'senior', label: 'Simplifié', description: 'Moins d’éléments, mots simples' },
  { id: 'compact', label: 'Compact', description: 'Plus d’informations, termes techniques' },
] as const

export type UiProfileId = (typeof UI_PROFILES)[number]['id']

// Description of the context entry read by the agent (PROFILE_CONTEXT in profiles.py)
const PROFILE_CONTEXT = 'ui_profile'
const STORAGE_KEY = 'soprIA.uiProfile'

function savedProfile(): UiProfileId {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return UI_PROFILES.some(({ id }) => id === saved) ? (saved as UiProfileId) : 'standard'
  } catch {
    return 'standard'
  }
}

type UiProfileValue = { profile: UiProfileId; setProfile: (profile: UiProfileId) => void }

const UiProfileContext = createContext<UiProfileValue>({ profile: 'standard', setProfile: () => {} })

// Keeps the chosen profile (remembered in this browser) and sends it to the agent with every message.
export function UiProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfileState] = useState<UiProfileId>(savedProfile)

  function setProfile(next: UiProfileId) {
    setProfileState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Storage unavailable (private browsing): the choice only lasts until reload
    }
  }

  useAgentContext({ description: PROFILE_CONTEXT, value: profile })

  return <UiProfileContext.Provider value={{ profile, setProfile }}>{children}</UiProfileContext.Provider>
}

export const useUiProfile = () => useContext(UiProfileContext)
