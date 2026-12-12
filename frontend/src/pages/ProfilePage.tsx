import { useEffect, useState } from 'react'
import { apiRequest } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { ProfileActions } from '../features/profile/components/ProfileActions'
import { CardPickerView, TransferFormView, DisputePickerView, SubscriptionFormView } from '../catalog/BankingForms'
import { Icon } from '../components/ui/Icon'
import type { InformationTopic } from '../data/information'
import { BankingPreferences } from '../features/profile/components/BankingPreferences'
import { EditProfileDialog } from '../features/profile/components/EditProfileDialog'
import { PersonalInformation } from '../features/profile/components/PersonalInformation'
import { ProfileOverview } from '../features/profile/components/ProfileOverview'
import { ProfileSidebar } from '../features/profile/components/ProfileSidebar'
import { SecuritySettings } from '../features/profile/components/SecuritySettings'
import { useProfile } from '../features/profile/hooks/useProfile'
import { useActiveSection } from '../features/profile/hooks/useActiveSection'
import { scrollToSection } from '../features/profile/scrollToSection'
import ui from '../features/profile/components/ProfileSections.module.css'
import styles from './ProfilePage.module.css'

// Sections linked from the sidebar, in page order (followed by the scroll spy)
const SECTIONS = ['coordonnees', 'comptes', 'securite']

type Props = { hidden: boolean; section: string; onInformation: (topic: InformationTopic) => void }

export function ProfilePage({ hidden, section, onInformation }: Props) {
  const { state, retry } = useProfile()
  const { token, signOut } = useAuth()
  const [action, setAction] = useState<'rib' | 'advisor' | 'pin' | null>(null)
  const [operation, setOperation] = useState('')
  const [editing, setEditing] = useState(false)
  const [notice, setNotice] = useState('')
  const unavailable = () => onInformation('profile-service')
  const profile = state.status === 'ready' ? state.profile : null
  const activeSection = useActiveSection(SECTIONS, !hidden && profile !== null)

  useEffect(() => {
    if (hidden || !section || state.status !== 'ready') return
    scrollToSection(section)
  }, [hidden, section, state.status])

  return (
    <main hidden={hidden} className={`page-container ${styles.main}`} aria-labelledby="profile-title">
      <div className={styles.pageHeading}>
        <nav className={styles.breadcrumb} aria-label="Fil d’Ariane"><a href="#/accueil">Espace Client</a><span aria-hidden="true">/</span><span aria-current="page">Profil & Paramètres</span></nav>
        <div className={styles.headingRow}>
          <div>
            <div className={styles.titleRow}><h1 id="profile-title" tabIndex={-1}>Mon profil</h1>{profile?.certified && <span className={ui.badge}>● Compte certifié DSP2 · Démo</span>}</div>
            <p>Consultez et gérez vos données personnelles, vos dispositifs de sécurité et vos préférences bancaires.</p>
          </div>
          <div className={ui.buttonRow}>
            <button type="button" className={ui.button} onClick={() => setAction('rib')} disabled={!profile}><Icon name="download" size={16} />Télécharger mon RIB</button>
            <button type="button" className={ui.primaryButton} onClick={() => setEditing(true)} disabled={!profile}><Icon name="edit" size={16} />Modifier le profil</button>
          </div>
        </div>
      </div>
      {state.status === 'loading' && <p className={styles.state} role="status">Chargement du profil…</p>}
      {state.status === 'error' && <div className={styles.state} role="alert"><p>Le profil n’a pas pu être chargé.</p><button type="button" className={ui.button} onClick={retry}>Réessayer</button></div>}
      {state.status === 'ready' && !profile && <div className={styles.state}><p>Aucun profil disponible.</p><button type="button" className={ui.button} onClick={retry}>Actualiser</button></div>}
      {profile && <div className={styles.layout}>
        <ProfileSidebar advisor={profile.advisor} section={activeSection} onUnavailable={unavailable} onAdvisor={() => setAction('advisor')} />
        <div className={styles.content}>
          <ProfileOverview profile={profile} onUnavailable={unavailable} />
          <p className={styles.demoNote}>Données fictives de démonstration. Aucun compte bancaire réel n’est connecté. Les modifications de coordonnées sont enregistrées dans la base de démonstration.</p>
          <p className={styles.notice} role="status">{notice}</p>
          <PersonalInformation personal={profile.personal} onEdit={() => setEditing(true)} onUnavailable={unavailable} />
          <BankingPreferences card={profile.card} limit={profile.paymentLimit} preferences={profile.preferences} onUnavailable={() => setOperation('cards')} />
          <section className={ui.panel}><h2>Opérations bancaires</h2><div className={ui.buttonRow}>{[['transfer','Virement'],['cards','Cartes'],['dispute','Contestation'],['subscription','Souscriptions']].map(([id,label]) => <button key={id} className={ui.button} onClick={() => setOperation(operation === id ? '' : id)}>{label}</button>)}</div>{operation === 'transfer' && <TransferFormView/>}{operation === 'cards' && <CardPickerView/>}{operation === 'dispute' && <DisputePickerView/>}{operation === 'subscription' && <SubscriptionFormView/>}</section>
          <SecuritySettings security={profile.security} onUnavailable={unavailable} onPin={() => setAction('pin')} />
          <section className={styles.support} aria-labelledby="profile-support-title">
            <div><h2 id="profile-support-title">{profile.support.name}</h2><p>{profile.support.hours}</p></div>
            <div className={ui.buttonRow}>
              <button type="button" className={ui.button} onClick={() => onInformation('help')}>Aide en ligne & FAQ</button>
              <button type="button" className={ui.primaryButton} onClick={() => setAction('advisor')}>Contacter mon conseiller</button>
            </div>
          </section>
          <p className={styles.regulatory}>Les services bancaires soumis à la réglementation européenne DSP2 peuvent nécessiter une authentification forte pour modifier des coordonnées sensibles. Cette démonstration ne réalise aucune vérification réglementaire.</p>
        </div>
      </div>}
      {editing && profile && !hidden && <EditProfileDialog contact={profile.personal} onClose={() => setEditing(false)} onSave={async (contact) => {
        if (!token) return
        try {
          await apiRequest('/auth/me/contact', token, {method: 'PATCH', body: JSON.stringify(contact)})
          setEditing(false)
          setNotice('Coordonnées enregistrées.')
          retry()
        } catch (error) { window.alert(String(error)) }
      }} />}
      {action && profile && token && <ProfileActions action={action} profile={profile} token={token} onClose={() => setAction(null)} onPinChanged={() => { void signOut() }} />}
    </main>
  )
}
