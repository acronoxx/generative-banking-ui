import { mockAccounts, mockTransactions } from './accounts.mock.ts'
import type { Account, Transaction } from '../types'

let accounts = structuredClone(mockAccounts)
let transactions = structuredClone(mockTransactions)

export function readMockAccounts(): Account[] {
  return structuredClone(accounts)
}

export function readMockAccount(id: string): Account | null {
  const account = accounts.find((item) => item.id === id)
  return account ? structuredClone(account) : null
}

export function readMockTransactions(accountId: string): Transaction[] {
  return structuredClone(transactions.filter((item) => item.accountId === accountId))
}

export function applyMockAccountDelta(accountId: string, deltaCents: number, transaction: Transaction): Account | null {
  const account = accounts.find((item) => item.id === accountId)
  if (!account) return null
  const nextBalanceCents = Math.round(account.balance * 100) + deltaCents
  account.balance = nextBalanceCents / 100
  transactions = [structuredClone(transaction), ...transactions]
  return structuredClone(account)
}

export function resetMockBankingStore(): void {
  accounts = structuredClone(mockAccounts)
  transactions = structuredClone(mockTransactions)
}
