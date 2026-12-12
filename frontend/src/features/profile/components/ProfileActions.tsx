import { useState } from 'react'
import { Dialog } from '../../../components/ui/Dialog'
import { apiRequest } from '../../../api/client'
import type { UserProfile } from '../types'
import styles from './ProfileSections.module.css'

type Props = { action: 'rib' | 'advisor' | 'pin'; profile: UserProfile; token: string; onClose: () => void; onPinChanged: () => void }
export function ProfileActions({action, profile, token, onClose, onPinChanged}: Props) {
  const [account, setAccount] = useState(profile.accounts[0]?.id ?? '')
  const [current, setCurrent] = useState('')
  const [pin, setPin] = useState('')
  const [confirm, setConfirm] = useState('')
  const [date, setDate] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit() {
    setBusy(true); setError('')
    try {
      if (action === 'rib') {
        const rib = await apiRequest<{iban:string;holder:string;currency:string}>(`/accounts/${account}/rib`, token)
        const url = URL.createObjectURL(new Blob([`SoprIA — Coordonnées bancaires fictives\nTitulaire : ${rib.holder}\nIBAN : ${rib.iban}\nDevise : ${rib.currency}\nDocument de démonstration, non utilisable en banque.`], {type:'text/plain;charset=utf-8'}))
        const a = document.createElement('a'); a.href=url; a.download='RIB-demo.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
        onClose()
      } else if (action === 'pin') {
        if (pin !== confirm) throw new Error('Les codes ne correspondent pas.')
        await apiRequest('/auth/me/pin', token, {method:'POST', body:JSON.stringify({current_pin:current,new_pin:pin})})
        onPinChanged(); onClose()
      } else {
        const text = `Demande de rendez-vous (démonstration)\nConseiller : ${profile.advisor?.name ?? ''}\nCréneau souhaité : ${date || 'À convenir'}\n${message}\nDemande non envoyée et non réservée.`
        const url = URL.createObjectURL(new Blob([text], {type:'text/plain;charset=utf-8'})); const a = document.createElement('a'); a.href=url; a.download='demande-conseiller.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(url),1000); onClose()
      }
    } catch (e) { setError(String(e)) } finally { setBusy(false) }
  }
  return <Dialog open title={action==='rib'?'Télécharger mon RIB':action==='pin'?'Modifier mon code secret':'Contacter mon conseiller'} onClose={onClose}>
    <form className={styles.editForm} onSubmit={e=>{e.preventDefault(); void submit()}}>
      {action==='rib' && <><label>Compte<select required value={account} onChange={e=>setAccount(e.target.value)}>{profile.accounts.map(a=><option key={a.id} value={a.id}>{a.name} {a.maskedNumber}</option>)}</select></label><p>Document fictif au format texte.</p></>}
      {action==='pin' && <><p>La modification ferme vos sessions. Vous devrez vous reconnecter.</p><label>Code actuel<input required type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={current} onChange={e=>setCurrent(e.target.value)}/></label><label>Nouveau code<input required type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={pin} onChange={e=>setPin(e.target.value)}/></label><label>Confirmation<input required type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={confirm} onChange={e=>setConfirm(e.target.value)}/></label></>}
      {action==='advisor' && <><p>{profile.advisor?.name ?? 'Aucun conseiller affecté'}</p><p>Préparez une demande fictive. Aucun message envoyé ni rendez-vous réservé.</p><label>Créneau souhaité<input type="datetime-local" value={date} onChange={e=>setDate(e.target.value)}/></label><label>Message<textarea required value={message} onChange={e=>setMessage(e.target.value)}/></label></>}
      {error && <p role="alert">{error}</p>}
      <button className={styles.primaryButton} disabled={busy || (action==='rib'&&!account) || (action==='advisor'&&!profile.advisor)}>{busy?'Traitement…':action==='pin'?'Enregistrer':action==='advisor'?'Télécharger la demande':'Télécharger'}</button>
    </form>
  </Dialog>
}
