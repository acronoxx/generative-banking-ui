import { useMemo, useState, type FormEvent } from 'react'
import { GenerativeRenderer } from './GenerativeRenderer'
import { parseGenerativeUICommand } from './validation'
import { MockTransfersService } from '../features/transfers'
import styles from './AccountConsultationDevDemo.module.css'

const initialCommand = JSON.stringify({
  type: 'account-consultation',
  props: { initialView: 'overview' },
}, null, 2)

export function AccountConsultationDevDemo() {
  const [json, setJson] = useState(initialCommand)
  const [command, setCommand] = useState<unknown>(null)
  const [error, setError] = useState<string | null>(null)
  const [transferMode, setTransferMode] = useState<'success' | 'validation-error' | 'backend-error'>('success')
  const transferService = useMemo(() => new MockTransfersService({
    delayMs: 100,
    failValidation: transferMode === 'validation-error',
    failExecution: transferMode === 'backend-error',
  }), [transferMode])

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    try {
      const parsed = JSON.parse(json) as unknown
      const validated = parseGenerativeUICommand(parsed)
      if (!validated) {
        setCommand(null)
        setError('Commande invalide. Vérifiez le type et les propriétés autorisées.')
        return
      }
      setError(null)
      setCommand(validated)
    } catch {
      setCommand(null)
      setError('Le contenu doit être un JSON valide.')
    }
  }

  if (command) return <>
    <h1 className="sr-only" id="genui-command">Banc d’essai GenUI</h1>
    <GenerativeRenderer command={command} onBack={() => setCommand(null)} transferService={transferService} />
  </>

  return <main className={`page-container ${styles.main}`}>
    <h1 id="genui-command">Banc d’essai GenUI</h1>
    <p>Outil réservé au développement. Saisissez une commande structurée pour afficher le composant autorisé.</p>
    <form className={styles.form} onSubmit={submit}>
      <label htmlFor="genui-json">Commande JSON</label>
      <textarea id="genui-json" value={json} onChange={(event) => setJson(event.target.value)} spellCheck={false} rows={10} />
      <label htmlFor="transfer-mode">Résultat du service mock (pour bank-transfer)</label>
      <select id="transfer-mode" value={transferMode} onChange={(event) => setTransferMode(event.target.value as typeof transferMode)}>
        <option value="success">Fonctionnement normal</option>
        <option value="validation-error">Erreur de validation</option>
        <option value="backend-error">Échec simulé à l’exécution</option>
      </select>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <button type="submit">Afficher le composant</button>
    </form>
  </main>
}
