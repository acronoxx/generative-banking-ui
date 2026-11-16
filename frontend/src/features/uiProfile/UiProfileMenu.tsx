import { useEffect, useId, useRef, useState } from 'react'
import { Icon } from '../../components/ui/Icon'
import { UI_PROFILES, useUiProfile } from './uiProfile'
import styles from './UiProfileMenu.module.css'

// Header button to choose the interface profile used by the assistant.
export function UiProfileMenu() {
  const { profile, setProfile } = useUiProfile()
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const current = UI_PROFILES.find(({ id }) => id === profile) ?? UI_PROFILES[0]

  // Close on a click outside the menu or on Escape
  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className={styles.root} ref={rootRef}>
      <button
        type="button"
        className={styles.trigger}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Affichage de l’assistant : ${current.label}`}
        onClick={() => setOpen((value) => !value)}
      >
        <Icon name="user" size={18} />
        <span className={styles.label}>Affichage : {current.label}</span>
        <Icon name="chevron-down" size={16} />
      </button>
      {open && (
        <div id={menuId} role="menu" className={styles.menu} aria-label="Affichage de l’assistant">
          {UI_PROFILES.map((option) => (
            <button
              key={option.id}
              type="button"
              role="menuitemradio"
              aria-checked={option.id === profile}
              className={styles.option}
              onClick={() => {
                setProfile(option.id)
                setOpen(false)
              }}
            >
              <span className={styles.check} aria-hidden="true">{option.id === profile && <Icon name="check" size={16} />}</span>
              <span>
                <strong>{option.label}</strong>
                <span className={styles.description}>{option.description}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
