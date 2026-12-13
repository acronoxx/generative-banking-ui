# Tests du backend

## Lancer les tests

Depuis la racine du dépôt, venv activé :

```bash
python -m pytest backend/tests tests -v
```

- **Tests unitaires** (`test_dependencies`, `test_permissions`, `test_input_validation`,
  `test_transfers_schema`) : aucune base de données nécessaire, ils tournent partout.
- **Tests d'intégration** (tous les autres) : ils appellent la vraie API sur une base
  PostgreSQL **de test**. Sans base de test, ils sont simplement ignorés (`skipped`).

## Base de test (pour les tests d'intégration)

Les tests vident la base qu'ils utilisent. Par sécurité, ils ne tournent **que** sur une
base **locale** dont le nom finit par `_test` (par défaut `generative_banking_ui_test`,
créée automatiquement). La base partagée de l'équipe n'est jamais touchée.

Le plus simple, avec Docker :

```bash
docker run -d --name pg-test -e POSTGRES_PASSWORD=test -p 5433:5432 postgres:16
export TEST_DB_HOST=localhost TEST_DB_PORT=5433 TEST_DB_USER=postgres TEST_DB_PASSWORD=test
python -m pytest backend/tests -v
```

Variables reconnues : `TEST_DB_HOST`, `TEST_DB_PORT`, `TEST_DB_USER`, `TEST_DB_PASSWORD`,
`TEST_DB_NAME`. À défaut, les valeurs du fichier `.env` sont utilisées (sauf le nom de la base).

## Ce qui est couvert

| Fichier | Sujet |
|---|---|
| `test_auth.py` | connexion, verrouillage, jetons expirés / révoqués, déconnexion, changement de PIN et de coordonnées |
| `test_dependencies.py` | contrôle du jeton (`get_current_user`), sans base |
| `test_permissions.py` | rôles client / conseiller / admin |
| `test_ownership.py` | un client ne voit jamais les données d'un autre |
| `test_transfers.py` | virements, fonds insuffisants, idempotence |
| `test_card_updates.py` | blocage et plafonds de carte |
| `test_advisor_access.py` | périmètre du conseiller, journal d'audit admin |
| `test_disputes.py` | contestations et remboursements |
| `test_subscriptions.py` | souscriptions et résiliations |
| `test_analytics.py` | statistiques de dépenses |
| `test_input_validation.py` | schémas d'entrée (valeurs absurdes refusées) |
| `test_mcp_server.py` | outils de l'agent IA : authentification, virement seulement *préparé*, aucune donnée sensible envoyée au modèle |

## Résultats spéciaux

- `skipped` : base de test absente (tests d'intégration ignorés).
- `xfailed` : **bug connu**, documenté dans la raison du test. Quand le bug est corrigé,
  le test passe et pytest le signale (`XPASS`) : il suffit alors de retirer le `xfail`.
