import type { TransferStep } from '../types'
import styles from '../Transfers.module.css'

const steps: { id: TransferStep; label: string; number: string }[] = [
  { id: 'form', label: 'Informations', number: '1' },
  { id: 'review', label: 'Vérification', number: '2' },
  { id: 'confirmation', label: 'Sécurisation', number: '3' },
  { id: 'result', label: 'Résultat', number: '4' },
]

const progression: Record<TransferStep, number> = { form: 0, review: 1, confirmation: 2, result: 3, error: -1 }

export function TransferStepper({ current }: { current: TransferStep }) {
  if (current === 'error') return null
  const active = progression[current]
  return <ol className={styles.stepper} aria-label="Étapes du virement">
    {steps.map((step, index) => <li key={step.id} className={index < active ? styles.completeStep : index === active ? styles.activeStep : ''} aria-current={index === active ? 'step' : undefined}>
      <span>{index < active ? '✓' : step.number}</span><small>{step.label}</small>
    </li>)}
  </ol>
}
