import { useEffect, useState, useRef } from "react";
import { useAuth } from "../auth/AuthContext";
import { apiRequest } from "../api/client";

import {
  createDispute,
  type DisputeReason,
  type DisputeResponse,
  type TransactionResponse,
} from "../api/operations.api";

import {
  type CatalogEntry,
  bindable,
  props,
  z,
} from "./schema";

import styles from "./BankingAction.module.css";


const reasons: Record<DisputeReason, string> = {
  unauthorized_transaction: "Transaction non autorisée",
  duplicate_payment: "Paiement en double",
  incorrect_amount: "Montant incorrect",
  service_not_received: "Service non reçu",
  other: "Autre motif",
};


export function DisputeView({
  props: data,
}: {
  props: { transactionId: number };
}) {

  const { token } = useAuth();

  const [transaction, setTransaction] =
    useState<TransactionResponse | null>(null);

  const [reason, setReason] =
    useState<DisputeReason>("unauthorized_transaction");

  const [description, setDescription] = useState("");

  const [result, setResult] =
    useState<DisputeResponse | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);


  useEffect(() => {

    if (!token) return;

    const controller = new AbortController();

    setTransaction(null);
    setResult(null);
    setError("");

    apiRequest<TransactionResponse>(
      `/transactions/${data.transactionId}`,
      token,
      { signal: controller.signal }
    )
      .then(value => {
        if (!controller.signal.aborted) {
          setTransaction(value);
        }
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setError(String(err));
        }
      });

    return () => controller.abort();

  }, [token, data.transactionId]);


  async function submitDispute() {

    if (
      !token ||
      !transaction ||
      busy.current ||
      result
    ) return;

    if (description.trim().length < 10) {
      setError(
        "Veuillez préciser le motif en au moins 10 caractères."
      );
      return;
    }

    if (!window.confirm(
      `Confirmer la contestation de la transaction n°${transaction.id} ?`
    )) return;

    busy.current = true;
    setLoading(true);
    setError("");

    try {

      const response = await createDispute(
        token,
        transaction.id,
        reason,
        description.trim()
      );

      setResult(response);

    } catch (err) {
      setError(String(err));
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }


  return (
    <section className={styles.card}>

      <span className={styles.eyebrow}>
        SOPRIA • CONTESTATION
      </span>

      <h3>Contester une transaction</h3>

      {transaction && (
        <dl className={styles.details}>
          <dt>Transaction</dt>
          <dd>#{transaction.id}</dd>

          <dt>Libellé</dt>
          <dd>
            {transaction.merchant ||
             transaction.description ||
             transaction.type}
          </dd>

          <dt>Montant</dt>
          <dd>
            {transaction.amount} {transaction.currency}
          </dd>
        </dl>
      )}

      {result ? (

        <div className={styles.success}>
          Contestation enregistrée.
          <p>Dossier n°{result.id}</p>
          <p>Statut : {result.status}</p>
        </div>

      ) : (

        <>

          <label className={styles.field}>
            Motif
            <select
              value={reason}
              disabled={loading}
              onChange={e =>
                setReason(e.target.value as DisputeReason)
              }
            >
              {Object.entries(reasons).map(
                ([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                )
              )}
            </select>
          </label>

          <label className={styles.field}>
            Description
            <textarea
              value={description}
              minLength={10}
              maxLength={2000}
              disabled={loading}
              onChange={e =>
                setDescription(e.target.value)
              }
              placeholder="Expliquez votre contestation..."
            />
          </label>

          <button
            className={styles.primary}
            disabled={loading || !transaction}
            onClick={submitDispute}
          >
            {loading
              ? "Envoi..."
              : "Envoyer la contestation"}
          </button>

        </>
      )}

      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

    </section>
  );
}


export const TransactionDispute: CatalogEntry = {

  definition: {

    description:
      "Displays a transaction dispute form. " +
      "Use when the customer wants to report a transaction. " +
      "The transaction ID must come from a real tool result. " +
      "Submitting requires explicit customer confirmation.",

    props: props({
      transactionId: bindable(z.number())
        .describe("Real transaction ID"),
    }),
  },

  render: DisputeView,
};