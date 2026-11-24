import { createContext, useContext } from "react";

// CopilotChat keeps the text of its input in its own state: nothing outside can write in it.
// Our input slot (ChatInput) is rendered by CopilotChat and receives the setter (onChange):
// it registers it here, so that the quick actions of the welcome screen can fill the input.
export type PromptPrefill = {
  // Called by ChatInput with the setter of the chat input (null when the input disappears)
  registerInput: (setInput: ((text: string) => void) | null) => void;
  // Called by the quick actions: puts the text in the chat input
  fillInput: (text: string) => void;
};

export const PromptPrefillContext = createContext<PromptPrefill>({
  registerInput: () => {},
  fillInput: () => {},
});

export const usePromptPrefill = () => useContext(PromptPrefillContext);
