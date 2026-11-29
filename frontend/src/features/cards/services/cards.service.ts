import { initialMockCards } from '../data/cards.mock.ts'
import type { BankCard, CardLimits, CardSettings, CardsService } from '../types'

export interface MockCardsServiceOptions {
  delayMs?: number
  failReads?: boolean
  failMutations?: boolean
  securityCode?: string
  lockoutMs?: number
}

const wait = (delay: number) => new Promise<void>((resolve) => setTimeout(resolve, delay))

export class MockCardsService implements CardsService {
  private cards = structuredClone(initialMockCards)
  private readonly options: MockCardsServiceOptions
  private failedVerificationCount = 0
  private lockedUntil = 0
  private readonly listeners = new Set<() => void>()

  constructor(options: MockCardsServiceOptions = {}) { this.options = options }

  subscribe(listener: () => void) {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  private notify() { this.listeners.forEach((listener) => listener()) }

  reset() {
    this.cards = structuredClone(initialMockCards)
    this.failedVerificationCount = 0
    this.lockedUntil = 0
    this.notify()
  }

  private async respond<T>(value: T, fail: boolean) {
    await wait(this.options.delayMs ?? 250)
    if (fail) throw new Error('Le service de démonstration des cartes est temporairement indisponible.')
    return structuredClone(value)
  }

  getCards() { return this.respond(this.cards, this.options.failReads ?? false) }

  async getCardById(id: string) {
    const card = this.cards.find((item) => item.id === id)
    if (!card) return this.respond<BankCard>(undefined as never, true)
    return this.respond(card, this.options.failReads ?? false)
  }

  async setCardBlocked(id: string, blocked: boolean) {
    return this.mutateCard(id, (card) => { card.blocked = blocked })
  }

  async updateCardLimits(id: string, limits: CardLimits) {
    if (!Number.isFinite(limits.payment) || limits.payment < 500 || limits.payment > 5000 || !Number.isFinite(limits.cash) || limits.cash < 100 || limits.cash > 1500) {
      throw new Error('Les plafonds doivent respecter les limites de démonstration autorisées.')
    }
    return this.mutateCard(id, (card) => {
      if (card.blocked) throw new Error('Les plafonds d’une carte bloquée ne peuvent pas être modifiés.')
      card.limits = structuredClone(limits)
    })
  }

  async updateCardSettings(id: string, settings: CardSettings) {
    return this.mutateCard(id, (card) => {
      if (card.blocked) throw new Error('Les préférences d’une carte bloquée ne peuvent pas être modifiées.')
      card.settings = structuredClone(settings)
    })
  }

  async verifySecurityCode(code: string) {
    await wait(this.options.delayMs ?? 250)
    if (Date.now() < this.lockedUntil) throw new Error('Vérification suspendue temporairement après trois tentatives incorrectes.')
    if (code === (this.options.securityCode ?? '123456')) {
      this.failedVerificationCount = 0
      return true
    }
    this.failedVerificationCount += 1
    if (this.failedVerificationCount >= 3) {
      this.failedVerificationCount = 0
      this.lockedUntil = Date.now() + (this.options.lockoutMs ?? 30_000)
    }
    return false
  }

  private findForMutation(id: string) {
    const card = this.cards.find((item) => item.id === id)
    if (!card) throw new Error('Carte introuvable dans les données de démonstration.')
    return card
  }

  private async mutateCard(id: string, mutate: (card: BankCard) => void) {
    await wait(this.options.delayMs ?? 250)
    if (this.options.failMutations) throw new Error('Le service de démonstration des cartes est temporairement indisponible.')
    const card = this.findForMutation(id)
    mutate(card)
    this.notify()
    return structuredClone(card)
  }
}

export const defaultCardsService: CardsService = new MockCardsService()
