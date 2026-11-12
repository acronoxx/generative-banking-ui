import { useEffect, useRef, useState } from 'react'
import { useAgent } from '@copilotkit/react-core/v2'
import type { Message } from '@copilotkit/react-core/v2'
import type { Conversation } from '../types'

// The sidebar cuts the title to its width (CSS); this only limits very long first messages
const TITLE_LENGTH = 80

// title: null until the first message of the conversation is known
type StoredConversation = { id: string; title: string | null }

const newConversation = (): StoredConversation => ({ id: crypto.randomUUID(), title: null })

// Text of a message: a string, or a list of parts of which we keep the text ones.
function textOf(message: Message): string {
  const content = (message as { content?: unknown }).content
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content.map((part) => (part && typeof part === 'object' && 'text' in part ? String(part.text) : '')).join(' ')
  }
  return ''
}

function titleOf(text: string): string {
  const clean = text.trim().replace(/\s+/g, ' ')
  return clean.length > TITLE_LENGTH ? `${clean.slice(0, TITLE_LENGTH - 1)}…` : clean
}

/**
 * Conversations of the sidebar. Each conversation is a CopilotKit thread: its id is the
 * threadId given to CopilotChat (ChatWorkspace), and the agent keeps one history per thread.
 *
 * CopilotChat empties the displayed messages when the thread changes, and our agent cannot
 * send back the history of a thread. The page therefore keeps the messages of the inactive
 * conversations itself (in memory: lost when the page is reloaded) and puts them back.
 */
export function useConversations() {
  const { agent } = useAgent()
  const [stored, setStored] = useState<StoredConversation[]>(() => [newConversation()])
  const [activeId, setActiveId] = useState(() => stored[0].id)
  const savedMessages = useRef(new Map<string, Message[]>())
  const messagesToRestore = useRef<Message[] | null>(null)

  // Title of the active conversation: its first message, once sent. Read only when the agent
  // is already on this thread (CopilotChat switches it in its effect, just after a change).
  const firstUserMessage = agent.threadId === activeId ? agent.messages.find((message) => message.role === 'user') : undefined
  const activeTitle = firstUserMessage ? titleOf(textOf(firstUserMessage)) : null

  // Only the conversations already started (with a first message) are listed:
  // a new empty conversation appears once its first message is sent.
  const conversations: Conversation[] = stored.flatMap(({ id, title }) => {
    const shown = title ?? (id === activeId ? activeTitle : null)
    return shown ? [{ id, title: shown }] : []
  })

  // Before leaving the active conversation: remember its title and its messages.
  function leaveActive() {
    if (activeTitle) setStored((current) => current.map((item) => (item.id === activeId && !item.title ? { ...item, title: activeTitle } : item)))
    savedMessages.current.set(activeId, [...agent.messages])
  }

  // Coming back to a conversation: CopilotChat empties the messages when the thread changes,
  // in its effect and once more right after (asynchronously). setTimeout runs after both.
  useEffect(() => {
    const messages = messagesToRestore.current
    messagesToRestore.current = null
    if (!messages || messages.length === 0) return
    const timer = setTimeout(() => agent.setMessages(messages), 0)
    return () => clearTimeout(timer)
  }, [activeId, agent])

  function select(id: string) {
    // Not while the agent answers: the answer belongs to the current conversation
    if (id === activeId || agent.isRunning) return
    leaveActive()
    messagesToRestore.current = savedMessages.current.get(id) ?? null
    setActiveId(id)
  }

  function create() {
    if (agent.isRunning) return
    // The current conversation is still empty: no need for another one
    if (agent.messages.length === 0) return
    leaveActive()
    const conversation = newConversation()
    setStored((current) => [conversation, ...current])
    messagesToRestore.current = null
    setActiveId(conversation.id)
  }

  // Delete a conversation from the page. If it is the active one, the next conversation
  // of the list opens (or a new empty one if it was the last). The agent still keeps the
  // thread history in its memory until it restarts: nothing is sent to it.
  function remove(id: string) {
    if (agent.isRunning) return
    savedMessages.current.delete(id)
    const remaining = stored.filter((item) => item.id !== id)

    if (id !== activeId) {
      setStored(remaining)
      return
    }

    const next = remaining[0] ?? newConversation()
    setStored(remaining.length > 0 ? remaining : [next])
    messagesToRestore.current = savedMessages.current.get(next.id) ?? null
    setActiveId(next.id)
  }

  return { conversations, activeId, isRunning: agent.isRunning, select, create, remove }
}
