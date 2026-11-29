import { useEffect, useMemo, useState } from 'react'
import { defaultAccountsService } from '../services/accounts.service'
import type { Account, AccountsService, Transaction } from '../types'

export function useAccounts(service: AccountsService = defaultAccountsService, initialAccountId?: string, initialView?: 'overview' | 'details') {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [activeAccountId, setActiveAccountId] = useState<string | null>(null)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [accountsLoading, setAccountsLoading] = useState(true)
  const [transactionsLoading, setTransactionsLoading] = useState(false)
  const [accountsError, setAccountsError] = useState<string | null>(null)
  const [transactionsError, setTransactionsError] = useState<string | null>(null)
  const [retryAccounts, setRetryAccounts] = useState(0)
  const [retryTransactions, setRetryTransactions] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    queueMicrotask(() => {
      if (!controller.signal.aborted) { setAccountsLoading(true); setAccountsError(null) }
    })
    service.getAccounts(controller.signal).then((result) => {
      if (controller.signal.aborted) return
      setAccounts(result)
      const initial = initialView !== 'overview' && initialAccountId && result.some((account) => account.id === initialAccountId)
        ? initialAccountId
        : null
      setActiveAccountId(initial)
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setAccountsError(error instanceof Error ? error.message : 'Une erreur est survenue.')
    }).finally(() => {
      if (!controller.signal.aborted) setAccountsLoading(false)
    })
    return () => controller.abort()
  }, [service, initialAccountId, initialView, retryAccounts])

  useEffect(() => {
    const controller = new AbortController()
    queueMicrotask(() => {
      if (!controller.signal.aborted) { setTransactions([]); setTransactionsLoading(!!activeAccountId); setTransactionsError(null) }
    })
    if (!activeAccountId) return () => controller.abort()
    service.getTransactions(activeAccountId, controller.signal).then((items) => {
      if (!controller.signal.aborted) setTransactions(items)
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setTransactionsError(error instanceof Error ? error.message : 'Une erreur est survenue.')
    }).finally(() => {
      if (!controller.signal.aborted) setTransactionsLoading(false)
    })
    return () => controller.abort()
  }, [service, activeAccountId, retryTransactions])

  const activeAccount = useMemo(() => accounts.find((account) => account.id === activeAccountId) ?? null, [accounts, activeAccountId])

  return {
    accounts, activeAccount, activeAccountId, setActiveAccountId, transactions,
    accountsLoading, transactionsLoading, accountsError, transactionsError,
    retryAccounts: () => setRetryAccounts((value) => value + 1),
    retryTransactions: () => setRetryTransactions((value) => value + 1),
  }
}
