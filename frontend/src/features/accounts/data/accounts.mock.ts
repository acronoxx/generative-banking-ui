import type { Account, Transaction } from '../types'

const sharedActions = [
  { id: 'transfer', label: 'Effectuer un virement', description: 'Parcours frontend avec données fictives.' },
  { id: 'advisor', label: 'Prendre rendez-vous', description: 'Parcours frontend avec données fictives.' },
] as const

export const mockAccounts: Account[] = [
  {
    id: 'courant', name: 'Compte Courant', kind: 'current', typeLabel: 'Compte courant',
    status: 'Actif', balance: 2450.75, currency: 'EUR', maskedIban: 'FR76 •••• •••• 1234',
    demoIban: 'FR76 3000 4000 1200 0000 1234 567', description: 'Votre compte pour les opérations du quotidien.',
    actions: [...sharedActions, { id: 'limits', label: 'Gérer les plafonds', description: 'Parcours frontend avec données fictives.' }],
  },
  {
    id: 'epargne', name: 'Compte Épargne', kind: 'savings', typeLabel: 'Compte épargne',
    status: 'Rémunéré', balance: 8750, currency: 'EUR', maskedIban: 'FR76 •••• •••• 5678',
    demoIban: 'FR76 3000 4000 1200 0000 5678 901', description: 'Une réserve disponible pour vos projets.',
    actions: [...sharedActions, { id: 'schedule-savings', label: 'Programmer un versement', description: 'Parcours frontend avec données fictives.' }],
  },
  {
    id: 'livret-a', name: 'Livret A', kind: 'regulated-savings', typeLabel: 'Livret réglementé',
    status: 'Épargne réglementée', balance: 5320.4, currency: 'EUR', maskedIban: 'FR76 •••• •••• 9012',
    demoIban: 'FR76 3000 4000 1200 0000 9012 345', description: 'Votre épargne réglementée, disponible à tout moment.',
    actions: [...sharedActions, { id: 'schedule-savings', label: 'Programmer un versement', description: 'Parcours frontend avec données fictives.' }],
  },
]

const today = new Date()
const dateInMonth = (day: number) => new Date(today.getFullYear(), today.getMonth(), day, 12).toISOString()
const dateLastMonth = (day: number) => new Date(today.getFullYear(), today.getMonth() - 1, day, 12).toISOString()

export const mockTransactions: Transaction[] = [
  { id: 'cc-1', accountId: 'courant', label: 'Salaire Sopra Steria', amount: 3250, date: dateInMonth(2), category: 'Revenus', type: 'income', status: 'completed' },
  { id: 'cc-2', accountId: 'courant', label: 'Marché des Halles', amount: -68.45, date: dateInMonth(8), category: 'Alimentation', type: 'expense', status: 'completed' },
  { id: 'cc-3', accountId: 'courant', label: 'Abonnement transports', amount: -42.8, date: dateInMonth(11), category: 'Transport', type: 'expense', status: 'completed' },
  { id: 'cc-4', accountId: 'courant', label: 'Électricité', amount: -96.3, date: dateLastMonth(24), category: 'Logement', type: 'expense', status: 'completed' },
  { id: 'cc-5', accountId: 'courant', label: 'Remboursement pharmacie', amount: 18.7, date: dateLastMonth(19), category: 'Santé', type: 'income', status: 'completed' },
  { id: 'ep-1', accountId: 'epargne', label: 'Virement depuis compte courant', amount: 300, date: dateInMonth(5), category: 'Épargne', type: 'income', status: 'completed' },
  { id: 'ep-2', accountId: 'epargne', label: 'Retrait pour projet vacances', amount: -450, date: dateInMonth(9), category: 'Retrait', type: 'expense', status: 'completed' },
  { id: 'ep-3', accountId: 'epargne', label: 'Intérêts versés', amount: 12.36, date: dateLastMonth(1), category: 'Intérêts', type: 'income', status: 'completed' },
  { id: 'la-1', accountId: 'livret-a', label: 'Versement mensuel', amount: 100, date: dateInMonth(3), category: 'Épargne', type: 'income', status: 'completed' },
  { id: 'la-2', accountId: 'livret-a', label: 'Intérêts versés', amount: 8.24, date: dateLastMonth(1), category: 'Intérêts', type: 'income', status: 'completed' },
]
