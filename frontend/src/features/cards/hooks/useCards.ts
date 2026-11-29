import { useSyncExternalStore } from 'react'
import { getCardsStore } from '../data/cards.store'
import { defaultCardsService } from '../services/cards.service'
import type { CardsService } from '../types'

export function useCards(service: CardsService = defaultCardsService) {
  const store = getCardsStore(service)
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
  return { ...snapshot, reload: store.reload, setBlocked: store.setBlocked, updateLimits: store.updateLimits, updateSettings: store.updateSettings }
}
