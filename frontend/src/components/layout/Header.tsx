import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import { BrandLogo } from '../brand/BrandLogo'
import { Icon } from '../ui/Icon'
import styles from './Header.module.css'

// actions: extra buttons placed before « Aide » (given by App, e.g. the interface profile menu)
type HeaderProps = { onHelp: () => void; actions?: ReactNode }

// NavLink knows by itself whether its page is the current one:
// it receives isActive for the class and adds aria-current="page".
const navigationClass = ({ isActive }: { isActive: boolean }) => (isActive ? styles.active : undefined)

export function Header({ onHelp, actions }: HeaderProps) {
  return (
    <header className={styles.header}>
      <div className={`page-container ${styles.inner}`}>
        <Link to="/" className={styles.brand} aria-label="SoprIA — Accueil">
          <BrandLogo /><span className={styles.divider} /><span className={styles.product}>SoprIA</span>
        </Link>
        <nav className={styles.navigation} aria-label="Navigation principale">
          {/* data-label: lets the CSS reserve the bold width, so the links do not move when the active page changes.
              end: "Accueil" is only active on "/" itself, not on every page. */}
          <NavLink to="/" end data-label="Accueil" className={navigationClass}>Accueil</NavLink>
          <NavLink to="/profil" data-label="Profil" className={navigationClass}>Profil</NavLink>
        </nav>
        <div className={styles.actions}>
          {actions}
          <button type="button" className={styles.help} onClick={onHelp} aria-label="Aide et FAQ"><Icon name="help" size={20} />Aide</button>
        </div>
      </div>
    </header>
  )
}
