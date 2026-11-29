import type { AccountsService, Account, Transaction } from '../types'
import { readMockAccount, readMockAccounts, readMockTransactions } from '../data/mockBankingStore.ts'

export interface MockAccountsServiceOptions {
  delayMs?: number
  failAccounts?: boolean
  failTransactions?: boolean
  emptyTransactions?: boolean
}

const wait = (delayMs: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
  if (signal?.aborted) return reject(signal.reason)
  const timeout = setTimeout(resolve, delayMs)
  signal?.addEventListener('abort', () => {
    clearTimeout(timeout)
    reject(signal.reason)
  }, { once: true })
})

export class MockAccountsService implements AccountsService {
  private readonly options: MockAccountsServiceOptions

  constructor(options: MockAccountsServiceOptions = {}) {
    this.options = options
  }

  private async respond<T>(value: T, error: string | null, signal?: AbortSignal): Promise<T> {
    await wait(this.options.delayMs ?? 350, signal)
    if (error) throw new Error(error)
    return structuredClone(value)
  }

  getAccounts(signal?: AbortSignal): Promise<Account[]> {
    return this.respond(readMockAccounts(), this.options.failAccounts ? 'Les comptes ne sont pas disponibles pour le moment.' : null, signal)
  }

  async getAccountById(id: string, signal?: AbortSignal): Promise<Account | null> {
    return this.respond(readMockAccount(id), this.options.failAccounts ? 'Les comptes ne sont pas disponibles pour le moment.' : null, signal)
  }

  getTransactions(accountId: string, signal?: AbortSignal): Promise<Transaction[]> {
    const transactions = this.options.emptyTransactions ? [] : readMockTransactions(accountId)
    return this.respond(transactions, this.options.failTransactions ? 'Les opérations ne sont pas disponibles pour le moment.' : null, signal)
  }
}

export const defaultAccountsService: AccountsService = new MockAccountsService()
