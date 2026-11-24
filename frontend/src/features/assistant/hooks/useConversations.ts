import { useAgent } from "@copilotkit/react-core/v2";
import type { Message } from "@copilotkit/react-core/v2";
import { useEffect, useRef, useState } from "react";
import { requestTitle } from "../data/conversationTitle";
import type { Conversation } from "../types";

// The sidebar cuts long titles to its width (CSS); this only limits very long first messages
const TITLE_LENGTH = 80;

// title: null until the first message of the conversation is sent
type StoredConversation = { id: string; title: string | null };

const newConversation = (): StoredConversation => ({ id: crypto.randomUUID(), title: null });

// Text of a message: a string, or a list of parts of which we keep the text ones
function textOf(message: Message): string {
  const content = (message as { content?: unknown }).content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map((part) => (part && typeof part === "object" && "text" in part ? String(part.text) : "")).join(" ");
  }
  return "";
}

function titleOf(text: string): string {
  const clean = text.trim().replace(/\s+/g, " ");
  return clean.length > TITLE_LENGTH ? `${clean.slice(0, TITLE_LENGTH - 1)}…` : clean;
}

/**
 * Conversations of the sidebar. Each conversation is a CopilotKit thread:
 * its id is the threadId given to CopilotChat, and the agent keeps one history per thread.
 */
export function useConversations() {
  const { agent } = useAgent();
  const [stored, setStored] = useState<StoredConversation[]>(() => [newConversation()]);
  const [activeId, setActiveId] = useState(() => stored[0].id);
  // true when the user picked an old conversation: CopilotChat then asks the runtime
  // to replay its history. false for a new conversation: the welcome screen shows.
  const [explicit, setExplicit] = useState(false);

  // Title of the active conversation: its first message, once sent. Read only when the agent
  // is already on this thread (CopilotChat switches it just after a change).
  const firstUserMessage = agent.threadId === activeId ? agent.messages.find((message) => message.role === "user") : undefined;
  const firstText = firstUserMessage ? textOf(firstUserMessage) : null;
  const activeTitle = firstText ? titleOf(firstText) : null;

  // Generated title: once per conversation, as soon as its first message is known, the model
  // is asked for a short title (data/conversationTitle). Until it arrives, or if it fails,
  // the first message stays the title.
  const titleRequested = useRef(new Set<string>());
  useEffect(() => {
    if (!firstText || titleRequested.current.has(activeId)) return;
    titleRequested.current.add(activeId);
    const id = activeId;
    void requestTitle(firstText).then((title) => {
      if (title) setStored((current) => current.map((item) => (item.id === id ? { ...item, title } : item)));
    });
  }, [activeId, firstText]);

  // Only the conversations already started (with a first message) are listed
  const conversations: Conversation[] = stored.flatMap(({ id, title }) => {
    const shown = title ?? (id === activeId ? activeTitle : null);
    return shown ? [{ id, title: shown }] : [];
  });

  // Before leaving the active conversation: remember its title, or forget it if still empty
  function leaveActive() {
    setStored((current) =>
      current.flatMap((item) => {
        if (item.id !== activeId) return [item];
        const title = item.title ?? activeTitle;
        return title ? [{ ...item, title }] : [];
      }),
    );
  }

  function select(id: string) {
    // Not while the agent answers: the answer belongs to the current conversation
    if (id === activeId || agent.isRunning) return;
    leaveActive();
    setActiveId(id);
    setExplicit(true);
  }

  function create() {
    // Not while the agent answers, and not if the current conversation is still empty
    if (agent.isRunning || !activeTitle) return;
    leaveActive();
    const conversation = newConversation();
    setStored((current) => [conversation, ...current]);
    setActiveId(conversation.id);
    setExplicit(false);
  }

  // Delete a conversation from the page. If it is the active one, the first remaining one
  // opens (or a new empty one). The runtime and the agent keep its history until they restart.
  function remove(id: string) {
    if (agent.isRunning) return;
    if (id !== activeId) {
      setStored((current) => current.filter((item) => item.id !== id));
      return;
    }
    const next = stored.find((item) => item.id !== id && item.title !== null);
    if (next) {
      setStored((current) => current.filter((item) => item.id !== id));
      setActiveId(next.id);
      setExplicit(true);
    } else {
      const conversation = newConversation();
      setStored([conversation]);
      setActiveId(conversation.id);
      setExplicit(false);
    }
  }

  return { conversations, activeId, explicit, isRunning: agent.isRunning, select, create, remove };
}