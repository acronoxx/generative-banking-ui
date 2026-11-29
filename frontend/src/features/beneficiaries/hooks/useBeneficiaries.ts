import { useCallback, useEffect, useState } from 'react'
import { defaultBeneficiariesService } from '../../transfers/services/transfers.service'
import type { BeneficiaryManagementService } from '../../transfers/types'
import type { BeneficiaryInput, ManagedBeneficiary } from '../types'

export function useBeneficiaries(service: BeneficiaryManagementService = defaultBeneficiariesService) {
  const [beneficiaries, setBeneficiaries] = useState<ManagedBeneficiary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const reload = useCallback(() => setReloadKey((key) => key + 1), [])
  useEffect(() => {
    let active = true
    queueMicrotask(() => { if (active) setLoading(true) })
    service.getBeneficiaries().then((items) => {
      if (active) { setBeneficiaries(items); setError(null) }
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : 'Impossible de charger les bénéficiaires.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [service, reloadKey])

  const add = async (input: BeneficiaryInput) => { const item = await service.addManagedBeneficiary(input); setBeneficiaries((current) => [...current, item]); return item }
  const update = async (id: string, input: BeneficiaryInput) => { const item = await service.updateBeneficiary(id, input); setBeneficiaries((current) => current.map((existing) => existing.id === id ? item : existing)); return item }
  const remove = async (id: string) => { await service.deleteBeneficiary(id); setBeneficiaries((current) => current.filter((item) => item.id !== id)) }
  return { beneficiaries, loading, error, reload, add, update, remove }
}

