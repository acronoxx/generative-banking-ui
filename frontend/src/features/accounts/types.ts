export type AccountKind = 'current' | 'savings' | 'regulated-savings'
export type AccountActionId = 'transfer' | 'limits' | 'schedule-savings' | 'advisor'

export interface AccountAction {
  id: AccountActionId
  label: string
  description: string
}

export interface Account {
  id: string
  name: string
  kind: AccountKind
  typeLabel: string
  status: string
  balance: number
  currency: 'EUR'
  maskedIban: string
  demoIban: string
  description: string
  actions: AccountAction[]
}

export type TransactionType = 'income' | 'expense'
export type TransactionStatus = 'completed' | 'pending'

export interface Transaction {
  id: string
  accountId: string
  label: string
  amount: number
  date: string
  category: string
  type: TransactionType
  status: TransactionStatus
}

export interface AccountsService {
  getAccounts(signal?: AbortSignal): Promise<Account[]>
  getAccountById(id: string, signal?: AbortSignal): Promise<Account | null>
  getTransactions(accountId: string, signal?: AbortSignal): Promise<Transaction[]>
}

export type TransactionFilter = 'all' | 'income' | 'expense' | 'this-month'
export type AccountUICommand = {
  type: 'account-consultation'
  props?: {
    initialAccountId?: string
    initialView?: 'overview' | 'details'
  }
}

export interface AccountConsultationProps {
  initialAccountId?: string
  initialView?: 'overview' | 'details'
  onBack?: () => void
  onAction?: (action: AccountActionId, account: Account, view: 'overview' | 'details') => void
  service?: AccountsService
}
