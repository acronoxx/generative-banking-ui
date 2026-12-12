import { useState, useEffect, useRef } from "react";
import { useAuth } from "../auth/AuthContext";
import { getCardDetails } from "../api/banking.api";

import {
  updateCardStatus,
  updateCardLimits,
} from "../api/operations.api";

import type { CardDetailResponse } from "../api/types";

import {
  type CatalogEntry,
  bindable,
  props,
  z,
} from "./schema";

import styles from "./BankingAction.module.css";


export function CardManagementView({
  props: data,
}: {
  props: { cardId: number };
}) {

  const { token } = useAuth();

  const [card, setCard] =
    useState<CardDetailResponse | null>(null);

  const [daily, setDaily] = useState("");
  const [monthly, setMonthly] = useState("");
  const [withdrawal, setWithdrawal] = useState("");

  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const busy = useRef(false);


  function applyCard(value: CardDetailResponse) {
    setCard(value);
    setDaily(String(value.daily_payment_limit));
    setMonthly(String(value.monthly_payment_limit));
    setWithdrawal(String(value.daily_withdrawal_limit));
  }


  useEffect(() => {

    if (!token) return;

    const controller = new AbortController();

    setCard(null);
    setLoading(true);
    setError("");
    setMessage("");

    getCardDetails(
      token,
      data.cardId,
      controller.signal
    )
      .then(value => {
        if (!controller.signal.aborted) {
          applyCard(value);
        }
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setError(String(err));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();

  }, [token, data.cardId]);


  async function changeStatus() {

    if (!token || !card || busy.current) return;

    const nextStatus =
      card.status === "active"
        ? "blocked"
        : "active";

    if (!window.confirm(
      nextStatus === "blocked"
        ? `Bloquer la carte •••• ${card.last_four_digits} ?`
        : `Débloquer la carte •••• ${card.last_four_digits} ?`
    )) return;

    busy.current = true;
    setLoading(true);
    setError("");
    setMessage("");

    try {

      const updated = await updateCardStatus(
        token,
        card.id,
        nextStatus
      );

      setCard(previous =>
        previous ? { ...previous, ...updated } : null
      );

      setMessage(
        nextStatus === "blocked"
          ? "Votre carte est bloquée."
          : "Votre carte est réactivée."
      );

    } catch (err) {
      setError(String(err));
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }


  async function saveLimits() {

    if (!token || !card || busy.current) return;

    const values = [daily, monthly, withdrawal];

    if (values.some(
      value => !/^\d+(\.\d{1,2})?$/.test(value)
    )) {
      setError("Les plafonds doivent être des montants valides.");
      return;
    }

    if (Number(daily) > Number(monthly)) {
      setError(
        "Le plafond journalier ne peut pas dépasser le plafond mensuel."
      );
      return;
    }

    if (!window.confirm(
      `Confirmer les nouveaux plafonds ?\n` +
      `Paiement journalier : ${daily} ${card.currency}\n` +
      `Paiement mensuel : ${monthly} ${card.currency}\n` +
      `Retrait journalier : ${withdrawal} ${card.currency}`
    )) return;

    busy.current = true;
    setLoading(true);
    setError("");
    setMessage("");

    try {

      const updated = await updateCardLimits(
        token,
        card.id,
        {
          daily_payment_limit: daily,
          monthly_payment_limit: monthly,
          daily_withdrawal_limit: withdrawal,
        }
      );

      applyCard({ ...card, ...updated });
      setMessage("Vos plafonds ont été modifiés.");

    } catch (err) {
      setError(String(err));
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }


  if (!card) {
    return (
      <section className={styles.card}>
        {error || "Chargement de la carte..."}
      </section>
    );
  }


  return (
    <section className={styles.card}>

      <span className={styles.eyebrow}>
        SOPRIA • CARTE BANCAIRE
      </span>

      <div className={styles.bankCard}>
        <strong>{card.card_type}</strong>
        <p>•••• •••• •••• {card.last_four_digits}</p>
        <span>
          {card.status === "active"
            ? "Carte active"
            : card.status === "blocked"
              ? "Carte bloquée"
              : card.status}
        </span>
      </div>

      <h3>Gestion des plafonds ({card.currency})</h3>

      <label className={styles.field}>
        Paiement journalier
        <input
          type="number"
          min="0"
          step="0.01"
          value={daily}
          onChange={e => setDaily(e.target.value)}
          disabled={loading || card.status !== "active"}
        />
      </label>

      <label className={styles.field}>
        Paiement mensuel
        <input
          type="number"
          min="0"
          step="0.01"
          value={monthly}
          onChange={e => setMonthly(e.target.value)}
          disabled={loading || card.status !== "active"}
        />
      </label>

      <label className={styles.field}>
        Retrait journalier
        <input
          type="number"
          min="0"
          step="0.01"
          value={withdrawal}
          onChange={e => setWithdrawal(e.target.value)}
          disabled={loading || card.status !== "active"}
        />
      </label>

      <button
        className={styles.primary}
        onClick={saveLimits}
        disabled={loading || card.status !== "active"}
      >
        Enregistrer les plafonds
      </button>

      <hr />

      <h3>Sécurité de la carte</h3>

      <button
        className={
          card.status === "active"
            ? styles.danger
            : styles.secondary
        }
        onClick={changeStatus}
        disabled={
          loading ||
          !["active", "blocked"].includes(card.status)
        }
      >
        {card.status === "active"
          ? "Bloquer temporairement la carte"
          : "Débloquer la carte"}
      </button>

      {message && (
        <p role="status" className={styles.success}>
          {message}
        </p>
      )}

      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

    </section>
  );
}


export const CardManagement: CatalogEntry = {

  definition: {

    description:
      "Interactive bank card management interface. " +
      "Allows the authenticated customer to view limits, " +
      "modify limits, block and unblock their card. " +
      "Use only a card ID obtained from a banking tool.",

    props: props({
      cardId: bindable(z.number())
        .describe("Real card ID returned by a banking tool"),
    }),
  },

  render: CardManagementView,
};