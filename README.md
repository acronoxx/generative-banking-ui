# SoprIA — Frontend

SoprIA est une application bancaire monopage (Single Page Application, SPA) développée avec React et TypeScript. Son frontend rassemble des interfaces bancaires interactives et un mécanisme local de Generative UI (GenUI) permettant d'afficher des modules métier à partir de commandes JSON validées.

Les parcours sont testables grâce à des services mockés. Le frontend fonctionne de manière autonome pour le développement et les démonstrations ; aucune opération bancaire réelle n'est exécutée.

## Fonctionnalités

| Module | Fonctionnalités frontend |
| --- | --- |
| Accueil et profil | Interface de conversation, historique, raccourcis, consultation et édition locale de certaines informations du profil, préférences liées aux cartes. |
| Consultation des comptes | Vue d'ensemble, détails, soldes, opérations et filtres de transactions. |
| Virements bancaires | Sélection des comptes et bénéficiaires, virements immédiats, standards ou programmés, saisie, validation et récapitulatif. |
| Gestion des bénéficiaires | Liste, recherche, filtres, ajout, modification et suppression avec confirmation. |
| Cartes bancaires | Consultation des cartes, plafonds, options d'usage, blocage et déblocage, parcours de consultation PIN/CVV en développement. |
| Assurances | Catalogue, détails des offres et contrats, souscription, modification et résiliation dans des parcours interactifs. |
| Conseiller bancaire | Profil du conseiller, messagerie, calendrier, prise de rendez-vous, modification, annulation et historique. |

Le Header et le Footer sont communs aux vues de l'application. Les modules métier s'affichent dans la zone principale de la SPA, sans ajout de liens métier à la navigation globale.

## Technologies

- React 19 et React DOM : composants et interfaces utilisateur.
- TypeScript 6 : typage des composants, modèles et contrats de services.
- Vite 8 : serveur de développement et construction de l'application.
- CSS Modules et styles communs : isolation des styles et identité visuelle SoprIA.
- GenUI local : registre de composants, validation des commandes et moteur de rendu React.
- ESLint et Node.js Test Runner : vérifications de qualité et tests.

Le mécanisme GenUI est implémenté dans le frontend. Il n'utilise pas CopilotKit dans la version documentée.

## Architecture du frontend

```text
frontend/
├── public/
├── src/
│   ├── components/     # Header, Footer, identité visuelle et composants partagés
│   ├── pages/          # Accueil et Profil
│   ├── features/       # Modules bancaires et interface de conversation
│   │   ├── assistant/
│   │   ├── profile/
│   │   ├── accounts/
│   │   ├── transfers/
│   │   ├── beneficiaries/
│   │   ├── cards/
│   │   ├── insurance/
│   │   └── advisor/
│   ├── generative/     # Validation JSON, registre, renderer et banc d'essai
│   ├── data/           # Contenus d'information partagés
│   ├── styles/         # Styles globaux et tokens de design
│   ├── App.tsx         # Composition de la SPA et layout partagé
│   └── main.tsx        # Point d'entrée React
├── package.json
├── package-lock.json
├── vite.config.ts
└── README.md            # Documentation technique détaillée
```

## Installation et lancement

Prérequis : Git, npm et Node.js 22.19 ou version ultérieure (version recommandée pour l'environnement décrit).

```bash
git clone --branch frontend_dev https://github.com/acronoxx/generative-banking-ui.git
cd generative-banking-ui/frontend
npm ci
npm run dev
```

Ouvrir l'adresse indiquée par Vite, généralement http://localhost:5173/. Si ce port est occupé, utiliser celui affiché dans le terminal.

## Commandes utiles

À exécuter depuis frontend/ :

```bash
npm test          # Exécuter les suites de tests déclarées
npm run lint      # Vérifier les règles ESLint
npm run build     # Vérifier TypeScript et générer dist/
npm run preview   # Prévisualiser le build de production
```

Sous Windows, npm.cmd peut remplacer npm si PowerShell bloque l'exécution de npm.ps1.

## Tester les composants avec GenUI

En mode développement, ouvrir http://localhost:5173/?genui-demo. Saisir une commande JSON, puis cliquer sur « Afficher le composant ».

Exemple — consultation des comptes :

```json
{
  "type": "account-consultation",
  "props": {
    "initialView": "overview"
  }
}
```

Types de commandes enregistrés :

| Type | Module affiché |
| --- | --- |
| account-consultation | Consultation des comptes |
| bank-transfer | Virement bancaire |
| beneficiary-management | Gestion des bénéficiaires |
| card-management | Gestion des cartes |
| insurance-management | Gestion des assurances |
| advisor-management | Conseiller et rendez-vous |

Les commandes sont validées avant le rendu et ne peuvent invoquer que des composants autorisés. Le banc d'essai est réservé au développement.

## Services mockés et tests

Les services mockés permettent d'essayer les formulaires, validations, changements d'état et confirmations sans connexion à un service bancaire. Certaines données sont partagées entre modules, notamment les bénéficiaires et les virements, ainsi que les cartes et leurs résumés dans le profil.

Les modifications sont conservées en mémoire pendant la session et réinitialisées lors du rechargement complet de l'application. Le frontend ne fournit pas de persistance serveur.

Les commandes npm test, npm run lint et npm run build permettent de vérifier respectivement les suites déclarées, les règles de code et la compilation. Les résultats dépendent de l'état local du dépôt et doivent être contrôlés avant chaque livraison.

Pour le détail de chaque module, les propriétés GenUI acceptées et les conventions de développement, consulter [la documentation technique du frontend](frontend/README.md).
