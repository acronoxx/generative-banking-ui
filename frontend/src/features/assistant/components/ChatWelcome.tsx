import type { ReactElement } from "react";
import { usePromptPrefill } from "../promptPrefill";
import { AgentWelcome } from "./AgentWelcome";
import { QuickActions } from "./QuickActions";
import styles from "./ChatWelcome.module.css";

// "welcomeScreen" slot of CopilotChat, shown while the conversation has no message.
// CopilotChat gives the input already built (our ChatInput): we only place it.
type ChatWelcomeProps = { input?: ReactElement };

export function ChatWelcome({ input }: ChatWelcomeProps) {
  const { fillInput } = usePromptPrefill();

  return (
    <div className={styles.welcome}>
      <AgentWelcome />
      <QuickActions onChoose={fillInput} />
      <div className={styles.input}>{input}</div>
    </div>
  );
}
