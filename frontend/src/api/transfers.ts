// Confirmation and cancellation of a transfer prepared by the agent (prepare_transfer).
// Called by the TransferConfirmation component only: the agent can never confirm a transfer.

import { post } from './client'

// Subset of TransferSimulationOut (backend/app/schemas/transfers.py) used by the page
export type TransferSimulation = { id: number; status: 'pending' | 'confirmed' | 'cancelled' }

export const confirmTransfer = (simulationId: number, password: string) =>
  post<TransferSimulation>(`/transfers/${simulationId}/confirm`, { password })

export const cancelTransfer = (simulationId: number) =>
  post<TransferSimulation>(`/transfers/${simulationId}/cancel`)
