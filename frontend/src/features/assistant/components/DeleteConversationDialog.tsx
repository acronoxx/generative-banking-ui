import { Dialog } from '../../../components/ui/Dialog'
import type { Conversation } from '../types'
import styles from './DeleteConversationDialog.module.css'

type Props = { conversation: Conversation | null; onConfirm: (id: string) => void; onClose: () => void }

// Asks for confirmation before deleting a conversation (it cannot be recovered).
export function DeleteConversationDialog({ conversation, onConfirm, onClose }: Props) {
  return (
    <Dialog open={conversation !== null} title="Supprimer la conversation ?" onClose={onClose}>
      {conversation && (
        <div className={styles.body}>
          <p>
            La conversation <strong>« {conversation.title} »</strong> et ses messages seront supprimés.
            Cette action est définitive.
          </p>
          <div className={styles.buttons}>
            <button type="button" className={styles.cancel} onClick={onClose} autoFocus>Annuler</button>
            <button type="button" className={styles.confirm} onClick={() => onConfirm(conversation.id)}>Supprimer</button>
          </div>
        </div>
      )}
    </Dialog>
  )
}
