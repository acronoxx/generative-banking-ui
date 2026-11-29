import type { BankCard } from '../types'

export const initialMockCards: BankCard[] = [
  {
    id: 'visa-premier', brand: 'Visa Premier', holder: 'Claire Laurent', lastFour: '4829', expiresAt: '08/28', blocked: false,
    accountReference: 'Compte Débit immédiat · FR12 6700 0000 0000 4829 01', debitType: 'Immédiat', guarantees: ['Assurance Voyage'],
    limits: { payment: 2250, cash: 850 }, usage: { payment: 1150, cash: 200 },
    settings: { contactless: true, international: true, atm: true }, demoPin: '4289', demoCvv: '842',
  },
  {
    id: 'visa-classic', brand: 'Visa Classic', holder: 'Claire Laurent', lastFour: '7351', expiresAt: '04/28', blocked: true,
    accountReference: 'Compte joint · FR76 3000 6000 0112 0000 7351 01', debitType: 'Différé', guarantees: [],
    limits: { payment: 1200, cash: 300 }, usage: { payment: 350, cash: 50 },
    settings: { contactless: true, international: false, atm: true }, demoPin: '7351', demoCvv: '319',
  },
]
