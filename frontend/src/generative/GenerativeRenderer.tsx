import { useEffect, useMemo, useRef, useState } from 'react'
import { componentRegistry } from './componentRegistry'
import type { AccountConsultationProps } from '../features/accounts/types'
import type { BankTransferProps, TransfersService } from '../features/transfers/types'
import { MockBeneficiariesService, MockTransfersService, defaultBeneficiariesService } from '../features/transfers/services/transfers.service'
import type { BeneficiaryManagementProps } from '../features/beneficiaries/BeneficiaryManagement'
import type { CardManagementProps } from '../features/cards'
import type { InsuranceManagementProps } from '../features/insurance'
import type { AdvisorManagementProps } from '../features/advisor'
import { defaultAdvisorService } from '../features/advisor'
import { parseGenerativeUICommand } from './validation'
import type { GenerativeUICommand } from './types'
import styles from './GenerativeRenderer.module.css'
// eslint-disable-next-line react-refresh/only-export-components
export { parseAccountUICommand, parseBankTransferUICommand, parseBeneficiaryManagementUICommand, parseCardManagementUICommand, parseInsuranceManagementUICommand, parseAdvisorManagementUICommand, parseGenerativeUICommand } from './validation'

export function GenerativeRenderer({ command, onBack, className, transferService }: { command: unknown; onBack?: () => void; className?: string; transferService?: TransfersService }) {
  const validated = parseGenerativeUICommand(command)
  if (!validated || (!import.meta.env.DEV && validated.type !== 'account-consultation')) return null
  return <GenerativeSession key={JSON.stringify(validated)} command={validated} onBack={onBack} className={className} transferService={transferService} />
}

function GenerativeSession({ command, onBack, className, transferService }: { command: GenerativeUICommand; onBack?: () => void; className?: string; transferService?: TransfersService }) {
  const [history, setHistory] = useState<GenerativeUICommand[]>([command])
  const validated = history[history.length - 1]
  const content = useRef<HTMLDivElement>(null)
  const navigate = (next: GenerativeUICommand, origin?: GenerativeUICommand) => setHistory((current) => [...current.slice(0, -1), origin ?? current[current.length - 1], next])
  const back = history.length > 1 ? () => setHistory((current) => current.slice(0, -1)) : onBack
  useEffect(() => {
    content.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [history])
  const beneficiaryService = useMemo(() => transferService instanceof MockTransfersService
    ? new MockBeneficiariesService(transferService)
    : defaultBeneficiariesService, [transferService])
  let view
  if (validated.type === 'account-consultation') {
    const Component = componentRegistry['account-consultation']
    const safeProps: AccountConsultationProps = { ...validated.props, onBack: back, onAction: import.meta.env.DEV ? (action, account, initialView) => {
      const origin: GenerativeUICommand = { type: 'account-consultation', props: { initialAccountId: initialView === 'details' ? account.id : undefined, initialView } }
      if (action === 'transfer') navigate({ type: 'bank-transfer', props: { sourceAccountId: account.id } }, origin)
      if (action === 'limits') navigate({ type: 'card-management', props: { initialCardId: 'visa-premier', initialView: 'limits' } }, origin)
      if (action === 'advisor') navigate({ type: 'advisor-management', props: { initialView: 'booking' } }, origin)
      if (action === 'schedule-savings') navigate({ type: 'bank-transfer', props: { sourceAccountId: 'courant', beneficiaryId: `internal-${account.id}`, transferType: 'scheduled' } }, origin)
    } : undefined }
    view = <Component {...safeProps} />
  } else if (validated.type === 'bank-transfer') {
    const Component = componentRegistry['bank-transfer']
    const safeProps: BankTransferProps = { ...validated.props, onBack: back, service: transferService }
    view = <Component {...safeProps} />
  } else if (validated.type === 'card-management') {
    const Component = componentRegistry['card-management']
    const safeProps: CardManagementProps = { ...validated.props }
    view = <Component {...safeProps} />
  } else if (validated.type === 'insurance-management') {
    const Component = componentRegistry['insurance-management']
    const safeProps: InsuranceManagementProps = { ...validated.props }
    view = <Component {...safeProps} />
  } else if (validated.type === 'advisor-management') {
    const Component = componentRegistry['advisor-management']
    const safeProps: AdvisorManagementProps = { ...validated.props, service: defaultAdvisorService }
    view = <Component {...safeProps} />
  } else {
    const Component = componentRegistry['beneficiary-management']
    // Internal transitions may target beneficiaries just created in the mock store.
    const safeProps: BeneficiaryManagementProps = { ...validated.props, service: beneficiaryService, onTransfer: (beneficiary) => navigate({ type: 'bank-transfer', props: { beneficiaryId: beneficiary.id } }, { type: 'beneficiary-management', props: { initialBeneficiaryId: beneficiary.id } }) }
    view = <Component {...safeProps} />
  }
  return <div className={`${styles.session} ${className ?? ''}`} ref={content} tabIndex={-1}>
    {import.meta.env.DEV && <div className={styles.toolbar}><span>Démonstration · Données fictives · Aucune opération bancaire réelle</span>{back && <button type="button" onClick={back}>← Retour à la vue précédente</button>}</div>}
    <div key={`${history.length}-${JSON.stringify(validated)}`}>{view}</div>
  </div>
}
