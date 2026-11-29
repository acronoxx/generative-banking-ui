import type { BankCard, CardLimits, CardSettings, CardsService, CardsSnapshot } from '../types'

// One reactive snapshot per service, shared by the profile and card management.
const stores = new WeakMap<CardsService, ReturnType<typeof createCardsStore>>()

export function getCardsStore(service: CardsService) {
  let store = stores.get(service)
  if (!store) {
    store = createCardsStore(service)
    stores.set(service, store)
  }
  return store
}

function createCardsStore(service: CardsService) {
  let snapshot: CardsSnapshot = { cards: [], loading: true, error: null }
  let version = 0
  let disconnect: (() => void) | undefined
  const listeners = new Set<() => void>()
  const publish = (next: CardsSnapshot) => {
    snapshot = next
    listeners.forEach((listener) => listener())
  }
  const reload = async () => {
    const request = ++version
    publish({ ...snapshot, loading: true, error: null })
    try {
      const cards = await service.getCards()
      if (request === version) publish({ cards, loading: false, error: null })
    } catch (reason) {
      if (request === version) publish({ ...snapshot, loading: false, error: reason instanceof Error ? reason.message : 'Impossible de charger les cartes.' })
    }
  }
  const save = async (operation: Promise<BankCard>) => {
    const updated = await operation
    // A successful mutation supersedes any older read still in flight.
    version += 1
    publish({ cards: snapshot.cards.map((card) => card.id === updated.id ? updated : card), loading: false, error: null })
    return updated
  }
  return {
    getSnapshot: () => snapshot,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      if (listeners.size === 1) {
        disconnect = service.subscribe?.(() => { void reload() })
        void reload()
      }
      return () => {
        listeners.delete(listener)
        if (!listeners.size) { disconnect?.(); disconnect = undefined }
      }
    },
    reload,
    setBlocked: (id: string, blocked: boolean) => save(service.setCardBlocked(id, blocked)),
    updateLimits: (id: string, limits: CardLimits) => save(service.updateCardLimits(id, limits)),
    updateSettings: (id: string, settings: CardSettings) => save(service.updateCardSettings(id, settings)),
  }
}
