import { CopilotChatInput } from "@copilotkit/react-core/v2";
import { type ComponentProps, useEffect } from "react";
import { usePromptPrefill } from "../promptPrefill";
import styles from "./ChatInput.module.css";

// "input" slot of CopilotChat: CopilotKit's own input, unchanged, which also registers
// its setter (onChange) so that the quick actions can fill it (see promptPrefill.ts).
function ChatInputComponent(props: ComponentProps<typeof CopilotChatInput>) {
  const { registerInput } = usePromptPrefill();
  const { onChange } = props;

  useEffect(() => {
    registerInput(onChange ?? null);
    return () => registerInput(null);
  }, [onChange, registerInput]);

  // sendButton: a string given to a slot is added to the class names of CopilotKit's own button
  return <CopilotChatInput {...props} sendButton={styles.sendButton} />;
}

// CopilotKit renders any component given in the "input" slot, but its TypeScript type also
// expects the static parts of its own input (CopilotChatInput.SendButton...): hence the cast.
export const ChatInput = ChatInputComponent as unknown as typeof CopilotChatInput;
