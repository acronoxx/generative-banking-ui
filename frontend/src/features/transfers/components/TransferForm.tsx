import type { Account } from '../../accounts/types'
import type { Beneficiary, TransferDraft, TransferRules } from '../types'
import { formatCents, parseAmountToCents, tomorrowLocalDateInputValue } from '../utils/transferValidation'
import { SourceAccountSelector } from './SourceAccountSelector'
import { BeneficiarySelector } from './BeneficiarySelector'
import { TransferSummary } from './TransferSummary'
import styles from '../Transfers.module.css'

export function TransferForm({
  accounts, accountRules, beneficiaries, draft, amountInput, sourceAccount, beneficiary, feeCents,
  estimatedRemainingCents, maximumAmountCents, amountIsOverLimit, canEstimateRemainingBalance, scheduledDateValid,
  errors, onChange, onAmount, onType, onQuickAmount, onMaximum, onAddBeneficiary, onContinue,
}: {
  accounts: Account[]
  accountRules: Record<string, TransferRules | null>
  beneficiaries: Beneficiary[]
  draft: TransferDraft
  amountInput: string
  sourceAccount: Account | null
  beneficiary: Beneficiary | null
  feeCents: number
  estimatedRemainingCents: number
  maximumAmountCents: number
  amountIsOverLimit: boolean
  canEstimateRemainingBalance: boolean
  scheduledDateValid: boolean
  errors: string[]
  onChange: <K extends keyof TransferDraft>(key: K, value: TransferDraft[K]) => void
  onAmount: (value: string) => void
  onType: (type: TransferDraft['transferType']) => void
  onQuickAmount: (cents: number) => void
  onMaximum: () => void
  onAddBeneficiary: (input: Pick<Beneficiary, 'fullName' | 'iban'>) => Promise<unknown>
  onContinue: () => void
}) {
  const amountError = errors.find((error) => error.includes('montant') || error.includes('plafond') || error.includes('solde'))
  const parsedAmount = parseAmountToCents(amountInput)
  const visibleAmountError = amountError ?? (amountInput && (parsedAmount === null || parsedAmount <= 0) ? 'Saisissez un montant supérieur à zéro avec au plus deux décimales.' : undefined)
  return <div className={styles.formLayout}>
    <form className={styles.transferForm} onSubmit={(event) => { event.preventDefault(); onContinue() }} noValidate>
      <div className={styles.formSectionHeading}><span className={styles.eyebrow}>NOUVEAU VIREMENT</span><h2>Informations du virement</h2><p>Renseignez les détails de votre virement.</p></div>
      <SourceAccountSelector accounts={accounts} rules={accountRules} selectedId={draft.sourceAccountId} onSelect={(id) => onChange('sourceAccountId', id)} errors={errors} />
      <BeneficiarySelector beneficiaries={beneficiaries} selectedId={draft.beneficiaryId} sourceAccountId={draft.sourceAccountId} onSelect={(id) => onChange('beneficiaryId', id)} onAdd={onAddBeneficiary} errors={errors} />
      <fieldset className={styles.fieldset}>
        <legend><span>3</span>Montant du virement</legend>
        <label className={styles.amountLabel} htmlFor="transfer-amount">Montant en euros</label>
        <div className={styles.amountInputWrap}><input id="transfer-amount" type="text" inputMode="decimal" autoComplete="off" placeholder="0,00" value={amountInput} onChange={(event) => onAmount(event.target.value)} aria-invalid={Boolean(visibleAmountError || (amountIsOverLimit && draft.amountCents > 0))} aria-describedby={visibleAmountError || (amountIsOverLimit && draft.amountCents > 0) ? 'amount-help amount-error' : 'amount-help'} /><span>EUR</span></div>
        <div className={styles.amountTools}><span>Solde disponible : <strong>{sourceAccount ? formatCents(Math.round(sourceAccount.balance * 100)) : 'À sélectionner'}</strong></span><span>Maximum : {sourceAccount ? formatCents(maximumAmountCents) : 'À sélectionner'}</span></div>
        <div className={styles.amountQuick}><span>Ajouter</span>{[[2000, '+20 €'], [5000, '+50 €'], [10000, '+100 €']].map(([cents, label]) => <button key={cents} type="button" disabled={!maximumAmountCents} onClick={() => onQuickAmount(Number(cents))}>{label}</button>)}<button type="button" onClick={onMaximum} disabled={!maximumAmountCents}>Solde max</button></div>
        <p id="amount-help" className={styles.fieldHint}>Frais estimés : {sourceAccount ? formatCents(feeCents) : 'À calculer'}. Le plafond simulé dépend du compte choisi.</p>
        {(visibleAmountError || (amountIsOverLimit && draft.amountCents > 0)) && <p id="amount-error" className={styles.fieldError} role="alert">{visibleAmountError ?? 'Le montant dépasse le solde disponible ou le plafond simulé.'}</p>}
      </fieldset>
      <fieldset className={styles.fieldset}>
        <legend><span>4</span>Informations complémentaires</legend>
        <label className={styles.labelStack}>Motif du virement <span className={styles.optional}>Facultatif</span><input maxLength={140} value={draft.reason} onChange={(event) => onChange('reason', event.target.value)} placeholder="Ex. : Loyer, remboursement…" /></label>
        <span className={styles.characterCount}>{draft.reason.length}/140</span>
        <div className={styles.transferTypes} role="group" aria-label="Type de virement">
          {([['instant', 'Instantané'], ['standard', 'Standard'], ['scheduled', 'Programmé']] as const).map(([type, label]) => <button key={type} type="button" aria-pressed={draft.transferType === type} className={draft.transferType === type ? styles.selectedType : ''} onClick={() => onType(type)}><strong>{label}</strong><small>{type === 'instant' ? 'Exécution immédiate simulée' : type === 'standard' ? 'Virement standard simulé' : 'Choisir une date future'}</small></button>)}
        </div>
        {draft.transferType === 'scheduled' && <label className={styles.labelStack}>Date d’exécution programmée<input type="date" min={tomorrowLocalDateInputValue()} value={draft.scheduledDate} onChange={(event) => onChange('scheduledDate', event.target.value)} aria-invalid={!scheduledDateValid} />{!scheduledDateValid && <span className={styles.fieldError} role="alert">Choisissez une date future valide.</span>}</label>}
      </fieldset>
      {errors.filter((error) => !error.includes('montant') && !error.includes('plafond') && !error.includes('solde') && !error.includes('bénéficiaire') && !error.includes('compte') && !error.includes('éligible')).map((error) => <p key={error} className={styles.fieldError} role="alert">{error}</p>)}
      <div className={styles.formFooter}><span>Vous pourrez vérifier les informations avant la confirmation.</span><button className={styles.primaryButton} type="submit">Continuer vers la vérification <span aria-hidden="true">→</span></button></div>
    </form>
    <TransferSummary draft={draft} sourceAccount={sourceAccount} beneficiary={beneficiary} feeCents={feeCents} remainingCents={estimatedRemainingCents} amountIsOverLimit={amountIsOverLimit} canEstimateRemainingBalance={canEstimateRemainingBalance} />
  </div>
}
