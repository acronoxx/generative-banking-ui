import {
  getMe,
  getAccounts,
  getCards,
  getCardDetails,
} from "../../../api/banking.api";

import type { UserProfile } from "../types";


export async function getUserProfile(
  token: string,
  signal?: AbortSignal
): Promise<UserProfile | null> {

  const [me, accounts, cards] = await Promise.all([
    getMe(token, signal),
    getAccounts(token, signal),
    getCards(token, signal),
  ]);

  const customer = me.customer;

  if (!customer) return null;

  const selectedCard =
    cards.find(card => card.status === "active")
    ?? cards[0];

  const card = selectedCard
    ? await getCardDetails(token, selectedCard.id, signal)
    : null;

  const advisor = customer.advisor;



  const accountNames: Record<string, string> = {
    current: "Compte courant",
    savings: "Compte épargne",
    joint: "Compte joint",
  };

  return {
    id: String(customer.id),

    clientReference: String(customer.id),

    agency: "Non renseignée",

    certified: false,

    personal: {
      firstName: customer.first_name,
      lastName: customer.last_name,

      legalName:
        `${customer.first_name} ${customer.last_name}`,

      birthDate: customer.date_of_birth ?? "",
      birthPlace: "Non renseigné",

      email: customer.email,
      emailVerified: false,

      phone: customer.phone ?? "Non renseigné",
      phoneVerified: false,

      address: customer.address ?? "",

      identityVerified: false,
      updatedAt: "",
    },

    accounts: accounts.map(account => ({
      id: String(account.id),

      kind: account.account_type === "savings"
        ? "savings"
        : "current",

      name:
        accountNames[account.account_type]
        ?? account.account_type,

      maskedNumber: account.masked_iban,

      description: new Intl.NumberFormat("fr-FR", {
        style: "currency",
        currency: account.currency,
      }).format(Number(account.balance)),
    })),

    card: card ? {
      id: String(card.id),
      name: card.card_type,
      lastFour: card.last_four_digits,

      expiresAt:
        `${String(card.expiry_month).padStart(2, "0")}/${String(card.expiry_year).slice(-2)}`,

      active: card.status === "active",
    } : null,

    paymentLimit: null,

    preferences: {
      contactless: false,
      contactlessLimit: 0,
      internationalZone: "Non renseigné",
      onlinePayments: false,
    },

    security: {
      deviceName: "Non renseigné",
      lastValidation: "",
      codeUpdatedAt: "",
      trustedContactName: null,
    },

    advisor: advisor ? {
      name: advisor.name,
      email: advisor.email,

      initials: advisor.name
        .split(" ")
        .filter(Boolean)
        .map(word => word[0])
        .slice(0, 2)
        .join("")
        .toUpperCase(),

      role:
        advisor.specialisation ?? "Conseiller bancaire",

      agency: "Non renseignée",

      available: advisor.status === "active",
    } : null,

    support: {
      name: "Assistance SoprIA",
      hours: "Horaires non renseignés",
    },
  };
}