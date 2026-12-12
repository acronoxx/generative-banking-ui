import { useEffect, useState, useRef } from 'react';
import { useAuth } from '../auth/AuthContext';
import { getAccounts, getCards } from '../api/banking.api';
import { executeTransfer, getTransactions, getProducts, getSubscriptions } from '../api/operations.api';
import type { TransactionResponse, ProductResponse, SubscriptionResponse } from '../api/operations.api';
import type { AccountResponse, CardResponse } from '../api/types';
import { apiRequest } from '../api/client';
import { accountTypeLabel, props, type CatalogEntry } from './schema';
import { CardManagementView } from './CardManagement';
import { DisputeView } from './TransactionDispute';
import styles from './BankingAction.module.css';

function useLoad<T>(load: (token: string, signal: AbortSignal) => Promise<T>) {
  const { token } = useAuth();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!token) return;
    const c = new AbortController();
    load(token,c.signal).then(v => {if (!c.signal.aborted) setData(v);}).catch(e => {if (!c.signal.aborted) setError(String(e));});
    return () => c.abort();
  }, [token,load]);
  return {data,error,token};
}
const money = (a: AccountResponse) => new Intl.NumberFormat('fr-FR',{style:'currency',currency:a.currency}).format(Number(a.balance));
export function TransferFormView() {
  const {data,error,token} = useLoad(getAccounts);
  const [source,setSource] = useState(''); const [dest,setDest] = useState('');
  const [amount,setAmount] = useState(''); const [description,setDescription] = useState('Virement interne');
  const [message,setMessage] = useState(''); const [pending,setPending] = useState(false); const [done,setDone] = useState(false);
  const request = useRef<{key:string;body:string}|null>(null); const busy = useRef(false);
  const accounts = (data ?? []).filter(a=>a.status==='active');
  const from = accounts.find(a=>String(a.id)===source); const to = accounts.find(a=>String(a.id)===dest && a.id!==from?.id && a.currency===from?.currency);
  async function submit() {
    if (!token || !from || !to || busy.current || done) return;
    if (!/^\d+(\.\d{1,2})?$/.test(amount) || Number(amount)<=0 || Number(amount)>Number(from.balance) || !description.trim()) {setMessage('Montant ou motif invalide.');return;}
    const payload={source_account_id:from.id,destination_account_id:to.id,amount,description:description.trim()};
    const body=JSON.stringify(payload);
    if (request.current && request.current.body!==body) {setMessage('Une demande précédente est incertaine. Réessayez avec les mêmes informations.');return;}
    if (!window.confirm(`Confirmer ${amount} ${from.currency} de ${from.masked_iban} vers ${to.masked_iban} ?`)) return;
    busy.current=true;setPending(true);setMessage('');
    request.current ??= {key:crypto.randomUUID(),body};
    try {const result=await executeTransfer(token,payload,request.current.key);setDone(true);setMessage(`Virement : ${result.status} — référence ${result.reference}`);} catch(e){setMessage(String(e));} finally{busy.current=false;setPending(false);}
  }
  return <section className={styles.card}><h3>Effectuer un virement interne</h3>{error && <p role="alert">{error}</p>}{!data && !error && <p>Chargement…</p>}{data && accounts.length<2 && <p>Deux comptes actifs sont nécessaires.</p>}
    <label className={styles.field}>▣ Compte émetteur<select disabled={pending||done} value={source} onChange={e=>{setSource(e.target.value);setDest('');}}><option value="">Choisir un compte</option>{accounts.map(a=><option key={a.id} value={a.id}>{accountTypeLabel(a.account_type)} · {a.masked_iban} · {money(a)}</option>)}</select></label>
    <label className={styles.field}>▣ Compte destinataire<select disabled={!from||pending||done} value={dest} onChange={e=>setDest(e.target.value)}><option value="">Choisir un compte</option>{accounts.filter(a=>a.id!==from?.id && a.currency===from?.currency).map(a=><option key={a.id} value={a.id}>{accountTypeLabel(a.account_type)} · {a.masked_iban}</option>)}</select></label>
    <label className={styles.field}>Montant {from?.currency}<input type="number" min="0.01" step="0.01" value={amount} disabled={pending||done} onChange={e=>setAmount(e.target.value)}/></label>
    <label className={styles.field}>Motif<input maxLength={255} value={description} disabled={pending||done} onChange={e=>setDescription(e.target.value)}/></label>
    <button className={styles.primary} disabled={!from||!to||pending||done} onClick={submit}>{pending?'En cours…':done?'Demande traitée':'Confirmer le virement'}</button><p role="status">{message}</p></section>;
}
export function CardPickerView(){const {data,error}=useLoad<CardResponse[]>(getCards);const [id,setId]=useState('');const Render=CardManagementView;return <section className={styles.card}><h3>Choisissez votre carte</h3>{error && <p>{error}</p>}<label className={styles.field}>Carte bancaire<select value={id} onChange={e=>setId(e.target.value)}><option value="">Sélectionner</option>{data?.map(c=><option key={c.id} value={c.id}>{c.card_type} · •••• {c.last_four_digits} · {c.status}</option>)}</select></label>{id && <Render key={id} props={{cardId:Number(id)}} />}</section>}
export function DisputePickerView(){const {data,error,token}=useLoad(getAccounts);const [id,setId]=useState('');const [tx,setTx]=useState<TransactionResponse[]>([]);const [selected,setSelected]=useState('');const [failure,setFailure]=useState('');const Render=DisputeView;useEffect(()=>{setTx([]);setSelected('');setFailure('');if(!token||!id)return;const c=new AbortController();getTransactions(token,Number(id),c.signal).then(v=>{if(!c.signal.aborted)setTx(v);}).catch(e=>{if(!c.signal.aborted)setFailure(String(e));});return()=>c.abort();},[token,id]);return <section className={styles.card}><h3>Choisissez la transaction</h3><label className={styles.field}>Compte<select value={id} onChange={e=>setId(e.target.value)}><option value="">Sélectionner</option>{data?.map(a=><option key={a.id} value={a.id}>{accountTypeLabel(a.account_type)} · {a.masked_iban}</option>)}</select></label><label className={styles.field}>Transaction<select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Sélectionner</option>{tx.map(t=><option key={t.id} value={t.id}>{t.transaction_date} · {t.merchant||t.description||t.type} · {t.amount} {t.currency}</option>)}</select></label><p>{error||failure}</p>{selected && <Render key={selected} props={{transactionId:Number(selected)}}/>}</section>}
export function SubscriptionFormView(){const {data,error,token}=useLoad<ProductResponse[]>(getProducts);const [id,setId]=useState('');const [message,setMessage]=useState('');const [pending,setPending]=useState(false);const busy=useRef(false);const [subscriptions,setSubscriptions]=useState<SubscriptionResponse[]>([]);useEffect(()=>{if(!token)return;const c=new AbortController();getSubscriptions(token,c.signal).then(v=>{if(!c.signal.aborted)setSubscriptions(v);}).catch(e=>{if(!c.signal.aborted)setMessage(String(e));});return()=>c.abort();},[token]);const product=data?.find(p=>String(p.id)===id);async function act(cancel?:SubscriptionResponse){if(!token||busy.current||(!cancel&&!product))return;if(!window.confirm(cancel?`Résilier ${cancel.product.name} ?`:`Souscrire ${product?.name} pour ${product?.monthly_fee} EUR/mois ?`))return;busy.current=true;setPending(true);try{await apiRequest(cancel?`/subscriptions/${cancel.id}/cancel`:'/subscriptions',token,cancel?{method:'PATCH'}:{method:'POST',body:JSON.stringify({product_id:product?.id})});setMessage('Opération enregistrée.');setSubscriptions(await getSubscriptions(token));}catch(e){setMessage(String(e));}finally{busy.current=false;setPending(false);}}return <section className={styles.card}><h3>Offres et souscriptions</h3><label className={styles.field}>Produit<select value={id} onChange={e=>setId(e.target.value)} disabled={pending}><option value="">Sélectionner</option>{data?.filter(p=>p.status==='active').map(p=><option key={p.id} value={p.id}>{p.name} · {p.monthly_fee} EUR/mois</option>)}</select></label>{product && <p>{product.description}</p>}<button className={styles.primary} disabled={!product||pending} onClick={()=>act()}>Souscrire</button>{subscriptions.map(s=><div key={s.id}>{s.product.name} — {s.status} {s.status==='active' && <button className={styles.secondary} disabled={pending} onClick={()=>act(s)}>Résilier</button>}</div>)}<p role="status">{error||message}</p></section>}
export const TransferForm:CatalogEntry={definition:{description:'Interactive internal transfer form. Use for any transfer request; customer selects accounts and confirms.',props:props({})},render:TransferFormView};
export const CardPicker:CatalogEntry={definition:{description:'Interactive card selector and management. Use for card management requests.',props:props({})},render:CardPickerView};
export const DisputePicker:CatalogEntry={definition:{description:'Interactive account and transaction selector for disputes.',props:props({})},render:DisputePickerView};
export const SubscriptionForm:CatalogEntry={definition:{description:'Interactive product subscription and cancellation form.',props:props({})},render:SubscriptionFormView};
