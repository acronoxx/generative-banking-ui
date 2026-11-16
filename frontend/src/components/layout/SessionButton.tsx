import { Icon } from '../ui/Icon'
import styles from './SessionButton.module.css'

// Header button showing the connected customer; a click goes back to the login page.
export function SessionButton({ name, onLogout }: { name: string; onLogout: () => void }) {
  return (
    <button type="button" className={styles.button} onClick={onLogout} aria-label={`Connecté : ${name}. Changer de client`} title="Changer de client">
      <Icon name="user" size={18} />
      <span className={styles.name}>{name}</span>
    </button>
  )
}
