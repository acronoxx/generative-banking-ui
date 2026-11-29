export type CardBrand = 'Visa Premier' | 'Visa Classic'
export type CardView = 'overview' | 'details' | 'pin' | 'limits'
export type VerificationTarget = 'pin' | 'cvv'

export interface CardManagementUICommand {
  type: 'card-management'
  props?: {
    initialCardId?: string
    initialView?: 'overview' | 'details' | 'limits' | 'block'
  }
}

export interface CardLimits {
  payment: number
  cash: number
}

export interface CardUsage {
  payment: number
  cash: number
}

export interface CardSettings {
  contactless: boolean
  international: boolean
  atm: boolean
}

export interface BankCard {
  id: string
  brand: CardBrand
  holder: string
  lastFour: string
  expiresAt: string
  blocked: boolean
  accountReference: string
  debitType: string
  guarantees: string[]
  limits: CardLimits
  usage: CardUsage
  settings: CardSettings
  /** Fictitious demonstration values, held only in memory. */
  demoPin: string
  demoCvv: string
}

export interface CardsService {
  subscribe?(listener: () => void): () => void
  getCards(): Promise<BankCard[]>
  getCardById(id: string): Promise<BankCard>
  setCardBlocked(id: string, blocked: boolean): Promise<BankCard>
  updateCardLimits(id: string, limits: CardLimits): Promise<BankCard>
  updateCardSettings(id: string, settings: CardSettings): Promise<BankCard>
  verifySecurityCode(code: string): Promise<boolean>
}

export interface CardsSnapshot {
  cards: BankCard[]
  loading: boolean
  error: string | null
}
