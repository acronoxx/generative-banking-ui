import { apiRequest } from "./client";

export interface TransferPayload {
  source_account_id: number;
  destination_account_id: number;
  amount: string;
  description: string;
}

export interface TransferResponse {
  reference: string;
  source_account_id: number;
  destination_account_id: number;
  amount: string;
  currency: string;
  status: string;
  created_at: string;
}

export interface CardLimits {
  daily_payment_limit?: string;
  monthly_payment_limit?: string;
  daily_withdrawal_limit?: string;
}

export interface CardUpdateResponse {
  id: number;
  account_id: number;
  last_four_digits: string;
  card_type: string;
  status: string;
  currency: string;
  daily_payment_limit: string;
  monthly_payment_limit: string;
  daily_withdrawal_limit: string;
}

export interface TransactionResponse {
  id: number;
  type: string;
  amount: string;
  currency: string;
  description: string | null;
  merchant: string | null;
  transaction_date: string;
  status: string;
  account_id: number;
}

export type DisputeReason =
  | "unauthorized_transaction"
  | "duplicate_payment"
  | "incorrect_amount"
  | "service_not_received"
  | "other";

export interface DisputeResponse {
  id: number;
  transaction_id: number;
  refund_transaction_id: number | null;
  reason: string;
  description: string;
  status: string;
  advisor_comment: string | null;
  created_at: string;
}

export interface ProductResponse {
  id: number;
  name: string;
  description: string;
  product_type: string;
  monthly_fee: string;
  status: string;
}

export interface SubscriptionResponse {
  id: number;
  customer_id: number;
  product_id: number;
  status: string;
  start_date: string;
  end_date: string | null;
  product: ProductResponse;
}


// ================= VIREMENTS =================

export function executeTransfer(
  token: string,
  payload: TransferPayload,
  idempotencyKey: string
) {
  return apiRequest<TransferResponse>(
    "/transfers",
    token,
    {
      method: "POST",
      headers: {
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(payload),
    }
  );
}


// ================= CARTES =================

export function updateCardStatus(
  token: string,
  cardId: number,
  status: "active" | "blocked"
) {
  return apiRequest<CardUpdateResponse>(
    `/cards/${cardId}/status`,
    token,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );
}

export function updateCardLimits(
  token: string,
  cardId: number,
  limits: CardLimits
) {
  return apiRequest<CardUpdateResponse>(
    `/cards/${cardId}/limits`,
    token,
    {
      method: "PATCH",
      body: JSON.stringify(limits),
    }
  );
}


// ================= TRANSACTIONS =================

export function getTransactions(
  token: string,
  accountId: number,
  signal?: AbortSignal
) {
  return apiRequest<TransactionResponse[]>(
    `/accounts/${accountId}/transactions`,
    token,
    { signal }
  );
}


// ================= CONTESTATIONS =================

export function createDispute(
  token: string,
  transactionId: number,
  reason: DisputeReason,
  description: string
) {
  return apiRequest<DisputeResponse>(
    `/transactions/${transactionId}/disputes`,
    token,
    {
      method: "POST",
      body: JSON.stringify({
        reason,
        description,
      }),
    }
  );
}

export function getDisputes(
  token: string,
  signal?: AbortSignal
) {
  return apiRequest<DisputeResponse[]>(
    "/disputes",
    token,
    { signal }
  );
}


// ================= PRODUITS =================

export function getProducts(
  token: string,
  signal?: AbortSignal
) {
  return apiRequest<ProductResponse[]>(
    "/banking-products",
    token,
    { signal }
  );
}

export function getSubscriptions(
  token: string,
  signal?: AbortSignal
) {
  return apiRequest<SubscriptionResponse[]>(
    "/subscriptions",
    token,
    { signal }
  );
}