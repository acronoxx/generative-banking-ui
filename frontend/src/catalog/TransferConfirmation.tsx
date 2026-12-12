import { useState, useRef } from "react";
import { useAuth } from "../auth/AuthContext";
import { getAccounts } from "../api/banking.api";

import {
  executeTransfer,
  type TransferResponse,
} from "../api/operations.api";

import {
  type CatalogEntry,
  bindable,
  props,
  z,
} from "./schema";

import styles from "./BankingAction.module.css";


type Props = {
  sourceAccountId: number;
  destinationAccountId: number;
  amount: string | number;
  description: string;
  idempotencyKey: string;
};


function TransferView({
  props: data,
}: {
  props: Props;
}) {

  const { token } = useAuth();

  const [status, setStatus] = useState<
    "idle" | "loading" | "success" | "error" | "cancelled"
  >("idle");

  const [result, setResult] =
    useState<TransferResponse | null>(null);

  const [error, setError] = useState("");
  const busy = useRef(false);

  async function confirmTransfer() {

    if (!token || busy.current) return;

    busy.current = true;
    setStatus("loading");
    setError("");

    try {

      const accounts = await getAccounts(token);

      const source = accounts.find(
        a => a.id === data.sourceAccountId
      );

      const destination = accounts.find(
        a => a.id === data.destinationAccountId
      );

      if (!source || !destination) {
        throw new Error(
          "Les deux comptes doivent vous appartenir."
        );
      }

      if (
        source.status !== "active" ||
        destination.status !== "active" ||
        source.currency !== destination.currency ||
        source.id === destination.id ||
        !Number.isFinite(Number(data.amount)) ||
        Number(data.amount) <= 0 ||
        Number(data.amount) > Number(source.balance)
      ) {
        throw new Error("Virement non autorisé.");
      }

      const confirmed = window.confirm(
        `Confirmer le virement de ${data.amount} ${source.currency}\n` +
        `Depuis : ${source.masked_iban}\n` +
        `Vers : ${destination.masked_iban}\n` +
        `Motif : ${data.description}`
      );

      if (!confirmed) {
        setStatus("idle");
        return;
      }

      const response = await executeTransfer(
        token,
        {
          source_account_id: data.sourceAccountId,
          destination_account_id: data.destinationAccountId,
          amount: String(data.amount),
          description: data.description,
        },
        data.idempotencyKey
      );

      setResult(response);
      setStatus("success");

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : "Virement impossible."
      );

      setStatus("error");

    } finally {
      busy.current = false;
    }
  }


  return (
    <section className={styles.card}>

      <span className={styles.eyebrow}>
        SOPRIA • VIREMENT
      </span>

      <h3>Confirmation de virement</h3>

      <div className={styles.amount}>
        {data.amount}
      </div>

      <dl className={styles.details}>
        <dt>Compte émetteur</dt>
        <dd>Compte n°{data.sourceAccountId}</dd>

        <dt>Compte destinataire</dt>
        <dd>Compte n°{data.destinationAccountId}</dd>

        <dt>Motif</dt>
        <dd>{data.description}</dd>
      </dl>

      {status === "success" && result && (
        <div className={styles.success}>
          Virement exécuté avec succès.
          <p>Référence : {result.reference}</p>
          <p>Montant : {result.amount} {result.currency}</p>
        </div>
      )}

      {status === "cancelled" && (
        <p>Virement annulé.</p>
      )}

      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      {status !== "success" &&
       status !== "cancelled" && (

        <div className={styles.actions}>

          <button
            className={styles.secondary}
            disabled={status === "loading"}
            onClick={() => setStatus("cancelled")}
          >
            Annuler
          </button>

          <button
            className={styles.primary}
            disabled={status === "loading" || !token}
            onClick={confirmTransfer}
          >
            {status === "loading"
              ? "Vérification..."
              : "Confirmer le virement"}
          </button>

        </div>
      )}

    </section>
  );
}


export const TransferConfirmation: CatalogEntry = {

  definition: {

    description:
      "Displays a prepared bank transfer requiring explicit " +
      "customer confirmation. Only use after prepare_transfer. " +
      "Bind every property to the real tool result. " +
      "Never invent account IDs, amount or idempotency key.",

    props: props({

      sourceAccountId: bindable(z.number())
        .describe("Bind to source_account_id"),

      destinationAccountId: bindable(z.number())
        .describe("Bind to destination_account_id"),

      amount: bindable(z.union([z.string(), z.number()]))
        .describe("Bind to amount"),

      description: bindable(z.string())
        .describe("Bind to description"),

      idempotencyKey: bindable(z.string())
        .describe("Bind to idempotency_key"),

    }),
  },

  render: TransferView,
};