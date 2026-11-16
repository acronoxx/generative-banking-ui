// Transfer prepared by the agent (data: prepare_transfer, schema TransferSimulationOut).
// The customer confirms it here: the page calls the backend directly
// (POST /api/transfers/{id}/confirm), the agent can never confirm a transfer.

import { DynamicNumberSchema, DynamicStringSchema } from '@copilotkit/a2ui-renderer'
import { useId, useState } from 'react'
import { cancelTransfer, confirmTransfer } from '../api/transfers'
import { type CatalogEntry, amount, formatEuros, props } from './schema'
import ui from './catalog.module.css'
import styles from './TransferConfirmation.module.css'

type Props = { simulationId: number; beneficiaryName: string; amount: number | string; reason: string }

type Status =
  | { step: 'waiting' }
  | { step: 'sending' }
  | { step: 'done'; message: string }
  | { step: 'error'; message: string }

function Confirmation({ props }: { props: Props }) {
  const [password, setPassword] = useState('')
  const [status, setStatus] = useState<Status>({ step: 'waiting' })
  const passwordId = useId()

  async function run(action: () => Promise<{ status: string }>) {
    setStatus({ step: 'sending' })
    try {
      const result = await action()
      setStatus({ step: 'done', message: result.status === 'confirmed' ? 'Virement effectué.' : 'Virement annulé.' })
    } catch (error) {
      setStatus({ step: 'error', message: error instanceof Error ? error.message : 'Le virement n’a pas pu être traité.' })
    }
    setPassword('')
  }

  const sending = status.step === 'sending'

  return (
    <div className={`${ui.card} ${styles.transfer}`}>
      <div className={ui.title}>Virement à confirmer</div>
      <dl className={styles.summary}>
        <dt>Bénéficiaire</dt><dd>{props.beneficiaryName}</dd>
        <dt>Montant</dt><dd className={styles.amount}>{formatEuros(props.amount)}</dd>
        <dt>Motif</dt><dd>{props.reason}</dd>
      </dl>

      {status.step === 'done' ? (
        <p className={styles.done} role="status">{status.message}</p>
      ) : (
        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault()
            run(() => confirmTransfer(props.simulationId, password))
          }}
        >
          <label htmlFor={passwordId}>Mot de passe pour confirmer</label>
          <input
            id={passwordId}
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={sending}
          />
          {status.step === 'error' && <p className={styles.error} role="alert">{status.message}</p>}
          <div className={ui.buttons}>
            <button type="submit" className={ui.primaryButton} disabled={sending || !password}>
              {sending ? 'Envoi…' : 'Confirmer le virement'}
            </button>
            <button type="button" className={ui.button} disabled={sending} onClick={() => run(() => cancelTransfer(props.simulationId))}>
              Annuler
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

export const TransferConfirmation: CatalogEntry = {
  definition: {
    description:
      'Summary of a transfer prepared with prepare_transfer, with the password field and the confirm and cancel buttons. ' +
      'Always show it after prepare_transfer: only the customer can confirm, never the assistant. ' +
      'Bind every value to the prepare_transfer result, for example {"path": "/tool_result_3/amount"}.',
    props: props({
      simulationId: DynamicNumberSchema.describe('Simulation id: bind to id'),
      beneficiaryName: DynamicStringSchema.describe('Name of the beneficiary: bind to beneficiary_name'),
      amount: amount.describe('Amount in euros: bind to amount (the page formats it)'),
      reason: DynamicStringSchema.describe('Reason of the transfer: bind to reason'),
    }),
  },
  render: Confirmation,
}
