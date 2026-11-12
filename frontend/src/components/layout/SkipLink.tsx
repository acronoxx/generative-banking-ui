import styles from './SkipLink.module.css'

type SkipLinkProps = { activePage: 'home' | 'profile' }

// Hidden link, shown on the first Tab press: lets keyboard users skip the header
// and go straight to the message input (home) or to the profile content.
export function SkipLink({ activePage }: SkipLinkProps) {
  const targetId = activePage === 'home' ? 'assistant-message' : 'profile-title'

  return (
    <a href={`#${targetId}`} className={styles.skipLink} onClick={(event) => {
      // Move the focus ourselves instead of following the link
      event.preventDefault()
      const target = document.getElementById(targetId)
      target?.focus()
      target?.scrollIntoView({ block: 'center' })
    }}>
      {activePage === 'home' ? 'Aller à la saisie du message' : 'Aller au contenu du profil'}
    </a>
  )
}
