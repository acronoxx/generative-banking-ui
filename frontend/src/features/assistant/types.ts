import type { IconName } from '../../components/ui/Icon'

// A conversation of the sidebar = a CopilotKit thread (id = threadId).
export type Conversation = {
  id: string
  title: string
}

export type QuickAction = {
  id: string
  title: string
  description: string
  icon: IconName
  prompt: string
}
