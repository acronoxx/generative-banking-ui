import { CopilotChat, CopilotChatConfigurationProvider } from "@copilotkit/react-core/v2";
import { useMemo, useRef, useState } from "react";
import { useConversations } from "../hooks/useConversations";
import { PromptPrefillContext } from "../promptPrefill";
import type { Conversation } from "../types";
import { ChatInput } from "./ChatInput";
import { ChatWelcome } from "./ChatWelcome";
import { ConversationSidebar } from "./ConversationSidebar";
import { DeleteConversationDialog } from "./DeleteConversationDialog";
import styles from "./ChatWorkspace.module.css";

// French texts of the CopilotKit chat (default texts are in English).
// The welcome message is ours (ChatWelcome), so welcomeMessageText is not needed.
const chatLabels = {
  chatInputPlaceholder: "Posez une question sur vos comptes",
  chatDisclaimerText: "SoprIA peut se tromper. Vérifiez les informations importantes.",
};

type ChatWorkspaceProps = { onGuide: () => void };

export function ChatWorkspace({ onGuide }: ChatWorkspaceProps) {
  // Conversations of the sidebar; the active one is the CopilotKit thread shown in the chat
  const conversations = useConversations();
  // Conversation waiting for the user's confirmation before being deleted
  const [toDelete, setToDelete] = useState<Conversation | null>(null);
  // Setter of the chat input: registered by ChatInput, used by the quick actions (promptPrefill.ts)
  const inputSetter = useRef<((text: string) => void) | null>(null);
  const prefill = useMemo(
    () => ({
      registerInput: (setInput: ((text: string) => void) | null) => {
        inputSetter.current = setInput;
      },
      fillInput: (text: string) => inputSetter.current?.(text),
    }),
    [],
  );

  return (
    <section className={styles.workspace} aria-label="Votre assistant bancaire">
      <ConversationSidebar
        conversations={conversations.conversations}
        activeId={conversations.activeId}
        onSelect={conversations.select}
        onNew={conversations.create}
        onDelete={(id) => setToDelete(conversations.conversations.find((item) => item.id === id) ?? null)}
        onGuide={onGuide}
        busy={conversations.isRunning}
      />
      <div className={styles.assistant}>
        {/* hasExplicitThreadId: false for a new conversation (welcome screen), true for one picked
            in the sidebar (CopilotChat asks the runtime to replay its history). */}
        <CopilotChatConfigurationProvider threadId={conversations.activeId} hasExplicitThreadId={conversations.explicit} labels={chatLabels}>
          <PromptPrefillContext.Provider value={prefill}>
            {/* Our components replace two parts ("slots") of CopilotChat: the welcome screen
                (AgentWelcome + QuickActions of Zeineb) and the input (CopilotKit's own, which
                also lets the quick actions fill it). */}
            <CopilotChat className={styles.chat} welcomeScreen={ChatWelcome} input={ChatInput} />
          </PromptPrefillContext.Provider>
        </CopilotChatConfigurationProvider>
      </div>
      <DeleteConversationDialog
        conversation={toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={(id) => {
          conversations.remove(id);
          setToDelete(null);
        }}
      />
    </section>
  );
}
