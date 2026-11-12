import type { ReactElement } from 'react'
import { usePromptPrefill } from '../promptPrefill'
import { AgentWelcome } from './AgentWelcome'
import { QuickActions } from './QuickActions'
import styles from './ChatWelcome.module.css'

// "welcomeScreen" slot of CopilotChat, shown while the conversation has no message.
// CopilotChat gives the input already built (our MessageComposer): we only place it.
type ChatWelcomeProps = { input?: ReactElement }

export function ChatWelcome({ input }: ChatWelcomeProps) {
  const { setPendingPrompt } = usePromptPrefill()

  return (
    <div className={styles.welcome}>
      <AgentWelcome />
      <QuickActions onChoose={setPendingPrompt} />
      <div className={styles.input}>{input}</div>
    </div>
  )
}
