import { useCallback, useEffect, useMemo, useState } from 'react'
import { BeneficiaryDetails } from './components/BeneficiaryDetails'
import { BeneficiaryForm } from './components/BeneficiaryForm'
import { BeneficiaryOverview } from './components/BeneficiaryOverview'
import { DeleteBeneficiaryDialog } from './components/DeleteBeneficiaryDialog'
import { useBeneficiaries } from './hooks/useBeneficiaries'
import type { BeneficiaryManagementService } from '../transfers/types'
import type { BeneficiaryView, ManagedBeneficiary } from './types'
import styles from './Beneficiaries.module.css'

export interface BeneficiaryManagementProps {
  service?: BeneficiaryManagementService
  initialBeneficiaryId?: string
  onTransfer?: (beneficiary: ManagedBeneficiary) => void
}

export function BeneficiaryManagement({ service, initialBeneficiaryId, onTransfer }: BeneficiaryManagementProps) {
  const manager = useBeneficiaries(service)
  const [view, setView] = useState<BeneficiaryView>(initialBeneficiaryId ? 'details' : 'overview')
  const [selectedId, setSelectedId] = useState<string | null>(initialBeneficiaryId ?? null)
  const [pendingDelete, setPendingDelete] = useState<ManagedBeneficiary | null>(null)
  const [notice, setNotice] = useState('')
  const selected = manager.beneficiaries.find((item) => item.id === selectedId) ?? null
  const banks = useMemo(() => [...new Set(manager.beneficiaries.map((item) => item.bankName))], [manager.beneficiaries])
  const toast = setNotice
  useEffect(() => {
    if (!notice) return
    const timeout = window.setTimeout(() => setNotice(''), 4200)
    return () => window.clearTimeout(timeout)
  }, [notice])
  const closeDialog = useCallback(() => setPendingDelete(null), [])
  const saveNew = async (input: Parameters<typeof manager.add>[0]) => { const item = await manager.add(input); setSelectedId(item.id); setView('overview'); toast(`« ${item.fullName} » a été ajouté.`) }
  const saveEdit = async (input: Parameters<typeof manager.update>[1]) => { if (!selectedId) return; const item = await manager.update(selectedId, input); setView('details'); toast(`Les coordonnées de « ${item.fullName} » ont été mises à jour.`) }
  const deleteSelected = async () => { if (!pendingDelete) return; const name = pendingDelete.fullName; await manager.remove(pendingDelete.id); setPendingDelete(null); setSelectedId(null); setView('overview'); toast(`« ${name} » a été supprimé de la liste.`) }

  if (manager.loading && !manager.beneficiaries.length) return <main className={styles.statePage} aria-live="polite"><div className={styles.spinner} /><p>Chargement des bénéficiaires…</p></main>
  if (manager.error && !manager.beneficiaries.length) return <main className={styles.statePage}><h1>Les bénéficiaires ne sont pas disponibles</h1><p role="alert">{manager.error}</p><button className={styles.primaryButton} onClick={manager.reload}>Réessayer</button></main>

  return <div className={styles.module}>
    {manager.error && <div className={styles.inlineError} role="alert">{manager.error}<button onClick={manager.reload}>Réessayer</button></div>}
    {view === 'overview' && <BeneficiaryOverview beneficiaries={manager.beneficiaries} onAdd={() => { setSelectedId(null); setView('add') }} onDetails={(item) => { setSelectedId(item.id); setView('details') }} onEdit={(item) => { setSelectedId(item.id); setView('edit') }} onDelete={setPendingDelete} />}
    {view === 'add' && <BeneficiaryForm availableBanks={banks} onSave={saveNew} onCancel={() => setView('overview')} />}
    {view === 'edit' && selected && <BeneficiaryForm key={selected.id} beneficiary={selected} availableBanks={banks} onSave={saveEdit} onCancel={() => setView('details')} />}
    {view === 'details' && selected && <BeneficiaryDetails beneficiary={selected} onBack={() => setView('overview')} onEdit={() => setView('edit')} onDelete={() => setPendingDelete(selected)} onTransfer={onTransfer} />}
    {view !== 'overview' && !selected && view !== 'add' && <BeneficiaryOverview beneficiaries={manager.beneficiaries} onAdd={() => setView('add')} onDetails={(item) => { setSelectedId(item.id); setView('details') }} onEdit={(item) => { setSelectedId(item.id); setView('edit') }} onDelete={setPendingDelete} />}
    {pendingDelete && <DeleteBeneficiaryDialog beneficiary={pendingDelete} onCancel={closeDialog} onConfirm={deleteSelected} />}
    {notice && <div className={styles.toast} role="status">✓ &nbsp;{notice}<button onClick={() => setNotice('')} aria-label="Fermer la notification">×</button></div>}
  </div>
}
