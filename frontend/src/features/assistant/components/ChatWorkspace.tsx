import { type ComponentProps, useMemo, useState } from 'react'
import {
  CopilotChat,
  CopilotChatAssistantMessage,
  CopilotChatConfigurationProvider,
  CopilotChatInput,
} from '@copilotkit/react-core/v2'
import { chatLabels } from '../chatLabels'
import { useConversations } from '../hooks/useConversations'
import { PromptPrefillContext } from '../promptPrefill'
import type { Conversation } from '../types'
import { ChatWelcome } from './ChatWelcome'
import { ConversationSidebar } from './ConversationSidebar'
import { DeleteConversationDialog } from './DeleteConversationDialog'
import { MessageComposer } from './MessageComposer'
import styles from './ChatWorkspace.module.css'

type ChatWorkspaceProps = { onGuide: () => void }

// CopilotKit renders any component given in the "input" slot (React.createElement),
// but its TypeScript type also expects the static parts of its own input
// (CopilotChatInput.SendButton...), which our component does not need: hence the cast.
const ComposerSlot = MessageComposer as unknown as typeof CopilotChatInput

// Assistant message of CopilotKit, without its toolbar (copy, inspector) when the message has
// no text: the messages that only call a tool (list_accounts, show_interface...) showed an
// empty row of buttons each. Same cast as ComposerSlot, for the static parts of the type.
function AssistantMessage(props: ComponentProps<typeof CopilotChatAssistantMessage>) {
  const content = props.message.content
  const hasText = typeof content === 'string' && content.trim().length > 0
  return <CopilotChatAssistantMessage {...props} className={styles.assistantMessage} toolbarVisible={hasText} />
}
const AssistantMessageSlot = AssistantMessage as unknown as typeof CopilotChatAssistantMessage

// Style of the messages: CopilotKit keeps its own message components, a string given to
// a slot is added to their class names (ChatWorkspace.module.css).
const messageView = {
  className: styles.messages,
  userMessage: { messageRenderer: styles.userBubble },
  assistantMessage: AssistantMessageSlot,
}

export function ChatWorkspace({ onGuide }: ChatWorkspaceProps) {
  const conversations = useConversations()
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null)
  const prefill = useMemo(() => ({ pendingPrompt, setPendingPrompt }), [pendingPrompt])
  // Conversation waiting for the user's confirmation before being deleted
  const [toDelete, setToDelete] = useState<Conversation | null>(null)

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
        {/* threadId: the active conversation. hasExplicitThreadId={false} keeps the welcome
            screen and stops CopilotChat from asking the agent for the thread history
            (which our agent does not provide): useConversations puts the messages back. */}
        <CopilotChatConfigurationProvider threadId={conversations.activeId} hasExplicitThreadId={false} labels={chatLabels}>
          <PromptPrefillContext.Provider value={prefill}>
            {/* CopilotChat talks to the agent through the runtime (streamed text, tool calls,
                A2UI surfaces). Our components replace two of its parts ("slots"):
                the input and the welcome screen. The message list is CopilotKit's own. */}
            <CopilotChat
              className={styles.chat}
              input={ComposerSlot}
              welcomeScreen={ChatWelcome}
              messageView={messageView}
            />
          </PromptPrefillContext.Provider>
        </CopilotChatConfigurationProvider>
      </div>
      <DeleteConversationDialog
        conversation={toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={(id) => {
          conversations.remove(id)
          setToDelete(null)
        }}
      />
    </section>
  )
}
