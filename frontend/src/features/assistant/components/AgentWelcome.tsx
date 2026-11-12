import { Icon } from '../../../components/ui/Icon'
import styles from './AgentWelcome.module.css'

export function AgentWelcome() {
  return (
    <div className={styles.welcome}>
      <div className={styles.avatar}><Icon name="agent" size={24} /></div>
      <h2>Comment puis-je vous aider pour vos comptes aujourd’hui ?</h2>
    </div>
  )
}
