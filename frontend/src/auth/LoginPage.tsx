import { useState } from 'react';
import type { FormEvent, CSSProperties } from 'react';
import { useAuth } from './AuthContext';
import { BrandMark } from '../components/brand/BrandMark';
import styles from './LoginPage.module.css';

export default function LoginPage() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError('');
    if (!/^\d{6}$/.test(pin)) {
      setError('Le code PIN doit contenir 6 chiffres.');
      return;
    }
    setLoading(true);
    try { await signIn(email.trim(), pin); }
    catch (err) { setError(err instanceof Error ? err.message : 'Connexion impossible.'); }
    finally { setLoading(false); }
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.brand}><BrandMark /><span>Sopr<strong>IA</strong></span></div>
        <span className={styles.tagline}>L’intelligence au service de votre banque</span>
      </header>
      <div className={styles.split}>
        <section className={styles.hero} aria-labelledby="hero-title">
          <div className={styles.heroContent}>
            <span className={styles.eyebrow}>SoprIA / Nouvelle génération</span>
            <h1>La banque prend<br/><span>une autre dimension.</span></h1>
            <p>Vos finances. Votre rythme. Une intelligence qui s’adapte à vous.</p>
          </div>
          <div className={styles.scene} aria-hidden="true">
            <div className={styles.grid}/>
            <div className={styles.orb}><div className={styles.core}/><div className={styles.ring}/><div className={styles.ring2}/><div className={styles.ring3}/>{Array.from({length:48},(_,i)=><i key={i} className={styles.particle} style={{'--angle':`${i*137.508}deg`,'--distance':`${65+(i*37)%85}px`,'--delay':`${-i*.19}s`} as CSSProperties}/>)}</div>
            <div className={`${styles.signal} ${styles.signalA}`}><small>01 / COMPRENDRE</small><strong>Vos finances</strong><svg viewBox="0 0 120 30"><path d="M0 25 L18 20 30 24 48 10 60 17 79 5 92 12 120 1" fill="none" stroke="currentColor" strokeWidth="2"/></svg></div>
            <div className={`${styles.signal} ${styles.signalB}`}><small>02 / INTERAGIR</small><strong>Une interface vivante</strong><div className={styles.wave}>{Array.from({length:12},(_,i)=><i key={i} style={{'--delay':`${i*.09}s`} as CSSProperties}/>)}</div></div>
            <div className={styles.orbLabel}>S O P R I A <span> / </span> I N T E L L I G E N C E</div>
          </div>
          <span className={styles.heroFooter}>SoprIA · Banque conversationnelle</span>
        </section>
        <section className={styles.panel} aria-labelledby="login-title">
          <div className={styles.formWrap}>
            <span className={styles.kicker}>Espace personnel</span>
            <h2 id="login-title">Votre espace.</h2>
            <p className={styles.subtitle}>Une nouvelle expérience commence ici.</p>
            <form onSubmit={handleSubmit} aria-busy={loading}>
              <label htmlFor="email">Adresse e-mail</label>
              <input id="email" type="email" autoComplete="username" placeholder="client@exemple.fr" value={email} onChange={e => setEmail(e.target.value)} required disabled={loading} />
              <label htmlFor="pin">Code PIN</label>
              <div className={styles.pinField}>
                <input id="pin" type={showPin ? 'text' : 'password'} inputMode="numeric" autoComplete="current-password" placeholder="••••••" maxLength={6} pattern="[0-9]{6}" value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ''))} required disabled={loading} />
                <button type="button" className={styles.toggle} aria-pressed={showPin} onClick={() => setShowPin(v => !v)}>{showPin ? 'Masquer' : 'Afficher'}</button>
              </div>
              {error && <p className={styles.error} role="alert">{error}</p>}
              <button className={styles.submit} type="submit" disabled={loading || !email.trim() || pin.length !== 6}>
                {loading ? <><span className={styles.spinner} aria-hidden="true" />Connexion en cours…</> : <>Accéder à mon espace <span aria-hidden="true">→</span></>}
              </button>
            </form>
            <p className={styles.note}>Votre espace bancaire personnel</p>
          </div>
        </section>
      </div>
      <footer className={styles.footer}><span>© {new Date().getFullYear()} SoprIA</span><span>Projet de démonstration · IMT Atlantique</span></footer>
    </main>
  );
}
