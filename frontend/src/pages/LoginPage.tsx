import { useCallback, useEffect, useState } from 'react'
import { demoLogin, fetchDemoProfiles, type DemoProfile } from '../api/auth'
import { BrandLogo } from '../components/brand/BrandLogo'
import { Icon } from '../components/ui/Icon'
import styles from './LoginPage.module.css'

export type Session = { token: string; name: string }

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; profiles: DemoProfile[] }

// Login screen in demo mode: the user chooses one of the sample customers of the database.
export function LoginPage({ onLogin }: { onLogin: (session: Session) => void }) {
  const [state, setState] = useState<State>({ status: 'loading' })
  // Customer being logged in (button disabled meanwhile) and login error
  const [pendingId, setPendingId] = useState<number | null>(null)
  const [loginError, setLoginError] = useState('')

  // State updates only once the backend has answered
  const fetchProfiles = useCallback(() => {
    fetchDemoProfiles()
      .then((profiles) => setState({ status: 'ready', profiles }))
      .catch((error: Error) => setState({ status: 'error', message: error.message }))
  }, [])

  const retry = () => {
    setState({ status: 'loading' })
    fetchProfiles()
  }

  useEffect(() => {
    document.title = 'Connexion | SoprIA'
    fetchProfiles()
  }, [fetchProfiles])

  const choose = async (profile: DemoProfile) => {
    setPendingId(profile.user_id)
    setLoginError('')
    try {
      const token = await demoLogin(profile.user_id)
      onLogin({ token, name: `${profile.first_name} ${profile.last_name}` })
    } catch (error) {
      setLoginError((error as Error).message)
      setPendingId(null)
    }
  }

  return (
    <main className={styles.page} aria-labelledby="login-title">
      <div className={styles.panel}>
        <div className={styles.brand}><BrandLogo /><span className={styles.divider} /><span className={styles.product}>SoprIA</span></div>
        <h1 id="login-title">Choisissez un client</h1>
        <p className={styles.intro}>
          Démonstration : les clients de la base de test n’ont pas d’identifiant. Choisissez celui
          dont vous voulez utiliser les comptes avec l’assistant.
        </p>

        {state.status === 'loading' && <p className={styles.state} role="status">Chargement des clients…</p>}
        {state.status === 'error' && (
          <div className={styles.state} role="alert">
            <p>{state.message}</p>
            <button type="button" className={styles.retry} onClick={retry}>Réessayer</button>
          </div>
        )}
        {state.status === 'ready' && state.profiles.length === 0 && (
          <p className={styles.state}>Aucun client disponible dans la base.</p>
        )}
        {state.status === 'ready' && state.profiles.length > 0 && (
          <ul className={styles.list}>
            {state.profiles.map((profile) => (
              <li key={profile.user_id}>
                <button
                  type="button"
                  className={styles.profile}
                  onClick={() => choose(profile)}
                  disabled={pendingId !== null}
                  aria-busy={pendingId === profile.user_id}
                >
                  <span className={styles.avatar} aria-hidden="true"><Icon name="user" size={18} /></span>
                  <span className={styles.identity}>
                    <strong>{profile.first_name} {profile.last_name}</strong>
                    {profile.city && <span>{profile.city}</span>}
                  </span>
                  {pendingId === profile.user_id && <span className={styles.pending}>Connexion…</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className={styles.error} role="alert">{loginError}</p>
      </div>
    </main>
  )
}
