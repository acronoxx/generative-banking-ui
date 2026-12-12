import { apiRequest } from "./client";

import type {
  MeResponse,
  AccountResponse,
  CardResponse,
  CardDetailResponse,
} from "./types";


export function getMe(
  token: string,
  signal?: AbortSignal
) {
  return apiRequest<MeResponse>(
    "/auth/me", token, { signal }
  );
}


export function getAccounts(
  token: string,
  signal?: AbortSignal
) {
  return apiRequest<AccountResponse[]>(
    "/accounts", token, { signal }
  );
}


export function getCards(
  token: string,
  signal?: AbortSignal
) {
  return apiRequest<CardResponse[]>(
    "/cards", token, { signal }
  );
}


export function getCardDetails(
  token: string,
  cardId: number,
  signal?: AbortSignal
) {
  return apiRequest<CardDetailResponse>(
    `/cards/${cardId}`, token, { signal }
  );
}