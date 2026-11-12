import { BrandLogo } from '../brand/BrandLogo'
import { Icon } from '../ui/Icon'
import styles from './Header.module.css'

type HeaderProps = { onHelp: () => void; activePage: 'home' | 'profile' }

export function Header({ onHelp, activePage }: HeaderProps) {
  return (
    <header className={styles.header}>
      <div className={`page-container ${styles.inner}`}>
        <a href="#/accueil" className={styles.brand} aria-label="SoprIA — Accueil">
          <BrandLogo /><span className={styles.divider} /><span className={styles.product}>SoprIA</span>
        </a>
        <nav className={styles.navigation} aria-label="Navigation principale">
          {/* data-label: lets the CSS reserve the bold width, so the links do not move when the active page changes. */}
          <a href="#/accueil" data-label="Accueil" className={activePage === 'home' ? styles.active : undefined} aria-current={activePage === 'home' ? 'page' : undefined}>Accueil</a>
          <a href="#/profil" data-label="Profil" className={activePage === 'profile' ? styles.active : undefined} aria-current={activePage === 'profile' ? 'page' : undefined}>Profil</a>
        </nav>
        <div className={styles.actions}>
          <button type="button" className={styles.help} onClick={onHelp} aria-label="Aide et FAQ"><Icon name="help" size={20} />Aide</button>
        </div>
      </div>
    </header>
  )
}
