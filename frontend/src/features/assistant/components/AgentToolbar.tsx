import { Icon } from '../../../components/ui/Icon'
import styles from './AgentToolbar.module.css'

export function AgentToolbar() {
  return (
    <div className={styles.toolbar}>
      <div className={styles.title}><Icon name="agent" size={18} /><span>Mon agent bancaire</span></div>
      <span className={styles.assistantLabel}>Assistant bancaire</span>
    </div>
  )
}
