import type { Transaction, TransactionFilter } from '../types'

const euroFormatter = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })
const dateFormatter = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })

export const formatCurrency = (amount: number) => euroFormatter.format(amount)
export const formatDate = (date: string) => dateFormatter.format(new Date(date))
export const getConsolidatedBalance = (balances: number[]) => balances.reduce((total, balance) => total + balance, 0)

export function filterTransactions(transactions: Transaction[], filter: TransactionFilter, now = new Date()): Transaction[] {
  return transactions.filter((transaction) => {
    if (filter === 'income' && (transaction.type !== 'income' || transaction.amount <= 0)) return false
    if (filter === 'expense' && (transaction.type !== 'expense' || transaction.amount >= 0)) return false
    if (filter === 'this-month') {
      const date = new Date(transaction.date)
      return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear()
    }
    return true
  }).sort((left, right) => right.date.localeCompare(left.date))
}
