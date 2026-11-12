import { useEffect, useRef } from 'react'
import { Icon } from '../../../components/ui/Icon'
import { usePromptPrefill } from '../promptPrefill'
import styles from './MessageComposer.module.css'

// "input" slot of CopilotChat: CopilotChat renders this component and gives it
// the text (value / onChange) and the actions (send, stop). It ignores the other props.
type MessageComposerProps = {
  value?: string
  onChange?: (value: string) => void
  // Undefined while the page is not connected to the CopilotKit runtime yet
  onSubmitMessage?: (value: string) => void
  onStop?: () => void
  isRunning?: boolean
}

export function MessageComposer({ value = '', onChange, onSubmitMessage, onStop, isRunning = false }: MessageComposerProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const { pendingPrompt, setPendingPrompt } = usePromptPrefill()
  const connected = onSubmitMessage !== undefined
  const canSend = connected && !isRunning && value.trim() !== ''

  // A quick action was chosen: put its text in the input and focus it.
  useEffect(() => {
    if (pendingPrompt === null) return
    onChange?.(pendingPrompt)
    setPendingPrompt(null)
    inputRef.current?.focus()
  }, [pendingPrompt, onChange, setPendingPrompt])

  function send() {
    if (canSend) onSubmitMessage?.(value.trim())
  }

  return (
    <div className={styles.wrapper}>
      <form
        className={styles.composer}
        onSubmit={(event) => {
          event.preventDefault()
          send()
        }}
      >
        <label htmlFor="assistant-message" className="sr-only">
          Votre demande à l’assistant bancaire
        </label>
        <textarea
          id="assistant-message"
          ref={inputRef}
          value={value}
          rows={2}
          onChange={(event) => onChange?.(event.target.value)}
          placeholder="Dites par exemple : « Je veux faire un virement à … »…"
          aria-describedby="assistant-disclaimer"
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              send()
            }
          }}
        />
        <div className={styles.actions}>
          <span className={styles.status} role="status">
            {!connected && 'Connexion à l’assistant…'}
          </span>
          {isRunning ? (
            <button type="button" className={styles.send} onClick={onStop}>
              Arrêter
              <Icon name="close" size={17} />
            </button>
          ) : (
            <button type="submit" className={styles.send} disabled={!canSend}>
              Envoyer
              <Icon name="arrow-up" size={17} />
            </button>
          )}
        </div>
      </form>
      <p id="assistant-disclaimer" className={styles.disclaimer}>
        Vérifiez les informations sensibles avant validation.
      </p>
    </div>
  )
}
