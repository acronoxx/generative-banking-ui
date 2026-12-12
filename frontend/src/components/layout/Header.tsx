import { useState } from 'react'
import { BrandLogo } from '../brand/BrandLogo'
import { Icon } from '../ui/Icon'
import { useAuth } from '../../auth/AuthContext'
import styles from './Header.module.css'

type HeaderProps = {
  onHelp: () => void
  activePage: 'home' | 'profile'
}

export function Header({ onHelp, activePage }: HeaderProps) {

  const { signOut } = useAuth()
  const [loggingOut, setLoggingOut] = useState(false)
  const [error, setError] = useState('')

  async function handleLogout() {
    if (loggingOut) return

    setLoggingOut(true)
    setError('')

    try {
      await signOut()
    } catch {
      setError('Déconnexion impossible. Veuillez réessayer.')
      setLoggingOut(false)
    }
  }

  return (
    <header className={styles.header}>

      <div className={`page-container ${styles.inner}`}>

        <a
          href="#/accueil"
          className={styles.brand}
          aria-label="SoprIA — Accueil"
        >
          <BrandLogo />
          <span className={styles.divider} />
          <span className={styles.product}>SoprIA</span>
        </a>

        <nav
          className={styles.navigation}
          aria-label="Navigation principale"
        >
          <a
            href="#/accueil"
            className={activePage === 'home' ? styles.active : undefined}
            aria-current={activePage === 'home' ? 'page' : undefined}
          >
            Accueil
          </a>

          <a
            href="#/profil"
            className={activePage === 'profile' ? styles.active : undefined}
            aria-current={activePage === 'profile' ? 'page' : undefined}
          >
            Profil
          </a>
        </nav>

        <div className={styles.actions}>

          <button
            type="button"
            className={styles.help}
            onClick={onHelp}
            aria-label="Aide et FAQ"
          >
            <Icon name="help" size={18} />
            Aide
          </button>

          <span className={styles.divider} />

          <a
            href="#/profil"
            className={styles.profile}
            aria-label="Ouvrir mon profil"
          >
            <Icon name="user" size={18} />
          </a>

          <button
            type="button"
            className={styles.logout}
            onClick={handleLogout}
            disabled={loggingOut}
            aria-label="Se déconnecter"
            title="Se déconnecter"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M10 17l5-5-5-5M15 12H3" />
              <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
            </svg>

            <span>
              {loggingOut ? 'Déconnexion...' : 'Déconnexion'}
            </span>
          </button>

        </div>
      </div>

      {error && (
        <div className={styles.logoutError} role="alert">
          {error}
        </div>
      )}

    </header>
  )
}