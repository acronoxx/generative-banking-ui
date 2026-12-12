export interface AdvisorResponse {
  id: number;
  name: string;
  email: string;
  phone: string;
  specialisation: string | null;
  status: string;
}

export interface CustomerResponse {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  date_of_birth: string | null;
  address: string | null;
  city: string | null;
  postal_code: string | null;
  country: string;
  status: string;
  advisor: AdvisorResponse | null;
}

export interface MeResponse {
  id: number;
  username: string;
  role: string;
  customer?: CustomerResponse;
}

export interface AccountResponse {
  id: number;
  account_type: string;
  masked_iban: string;
  balance: string;
  currency: string;
  status: string;
}

export interface CardResponse {
  id: number;
  account_id: number;
  last_four_digits: string;
  card_type: string;
  physical_type: string;
  status: string;
  currency: string;
}

export interface CardDetailResponse extends CardResponse {
  subscription_id: number | null;
  expiry_month: number;
  expiry_year: number;
  daily_payment_limit: string;
  monthly_payment_limit: string;
  daily_withdrawal_limit: string;
  valid_from: string;
  expires_at: string;
}