import { createContext, useContext } from 'react'

// CopilotChat keeps the text of the input itself: nothing outside can write in it.
// The quick actions therefore leave a "pending prompt" here, and the composer
// (rendered by CopilotChat, so it can change the text) picks it up and clears it.
export type PromptPrefill = {
  pendingPrompt: string | null
  setPendingPrompt: (prompt: string | null) => void
}

export const PromptPrefillContext = createContext<PromptPrefill>({
  pendingPrompt: null,
  setPendingPrompt: () => {},
})

export const usePromptPrefill = () => useContext(PromptPrefillContext)
