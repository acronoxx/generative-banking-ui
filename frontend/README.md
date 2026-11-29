# SoprIA Frontend

This document is the technical reference for the frontend. The [root README](../README.md) describes the academic project, team workflow and separation from the independently developed AI agent and banking backend.

## Technologies

The installed stack is defined in [package.json](package.json) and [package-lock.json](package-lock.json):

- React 19 and React DOM for components, local state and shared subscriptions.
- TypeScript 6 for feature models and service contracts.
- Vite 8 and the React plugin for development, bundling and server-side module loading in tests.
- CSS Modules, shared CSS design tokens and local SVG branding/icons.
- ESLint with TypeScript, React Hooks and React Refresh rules.
- Node.js's built-in test runner, `node:assert/strict`, and React DOM server rendering for tests.

CopilotKit, an AI SDK, a router library and an external state-management library are not installed. GenUI is implemented locally. Card state is shared through `useSyncExternalStore`.

## Getting Started

### Prerequisites and installation

Use Git, npm and **Node.js 22.19 or later**. Local verification uses Node.js 22.19.0 and npm 10.9.3. There is no project-level `engines` field or Node version file. The installed Vite package declares `^20.19.0 || >=22.12.0`; the recommended version also supports the test script's `--experimental-strip-types` flag.

From a fresh checkout:

```bash
git clone https://github.com/acronoxx/generative-banking-ui.git
cd generative-banking-ui/frontend
npm ci
npm run dev
```

Open the URL printed by Vite, normally [http://localhost:5173/](http://localhost:5173/). Vite may choose another port when the default is occupied. Adjust the development URLs below to match.

`npm ci` uses the committed lockfile. Use `npm install` when intentionally adding or updating dependencies, and include the lockfile change in the same review. On Windows, replace `npm` with `npm.cmd` if PowerShell blocks `npm.ps1`.

### Commands

Run all commands in `frontend/`:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server. |
| `npm test` | Run the explicitly listed `*.test.mjs` suites with Node's test runner and TypeScript stripping. |
| `npm run lint` | Run ESLint over the project; configured source rules target TypeScript/TSX. |
| `npm run build` | Run `tsc -b`, then build with Vite into `dist/`. |
| `npm run preview` | Serve an existing production build locally, normally on port 4173. |

No environment variables, API keys or banking credentials are required. The code uses Vite's built-in `import.meta.env.DEV` flag to gate development previews and transactional simulations. No custom `VITE_*` variables or `.env` setup are currently required.

## Frontend Features

All banking data is fictional. The following describes implemented frontend behavior; it does not imply that the application is connected to a bank, insurer or advisor.

### Home, assistant and profile

- Home contains the conversation sidebar, searchable history, prompt shortcuts, message composer and predefined assistant replies.
- Users can create/select conversations, send with Enter or the Send button, and insert newlines with Shift+Enter.
- Chat attachments retain their filename; file contents are not read or uploaded.
- Quick actions prefill the composer. Sending a request does **not** automatically open a banking module or call an AI agent.
- Profile displays personal information, account summaries, security information and advisor details. Email, phone and postal address can be edited locally. Changed email/phone values lose their verification indicators.
- Banking preferences display each card's payment limit over 30 days, withdrawal limit over 7 days, usage, status and NFC/international/ATM options.
- Profile and Card Management subscribe to the same card snapshot. Loading, read errors and a genuinely empty card list have separate displays.
- The assistant toolbar displays a static “Assistant bancaire” label.

### Account consultation

[AccountConsultation](src/features/accounts/AccountConsultation.tsx) provides an account overview, aggregate balance, account details, account switching, masked IBAN display and copying of a fictional IBAN. Transactions can be filtered by income, expenses or the current month.

Development actions open transfers, card limits or advisor booking through GenUI. Savings accounts also offer a scheduled deposit prefilled from the current account. Account data and transactions are loaded through the accounts service.

### Bank transfers

[BankTransfer](src/features/transfers/BankTransfer.tsx) implements source-account and beneficiary selection, an inline new-beneficiary form, amount/reason entry, and `instant`, `standard` and `scheduled` transfer modes.

The flow includes validation, a review, simulated code confirmation, cancellation and a result screen. Amounts, fees, account eligibility, balances, limits, IBANs and future scheduled dates are checked. The default **fictional transfer confirmation code is `246810`**, also shown in the UI.

Successful immediate simulations update the shared account balances and transaction history; internal transfers update both accounts. Scheduled transfers create pending mock entries without debiting balances. There is no background scheduler to execute them later.

### Beneficiary management

[BeneficiaryManagement](src/features/beneficiaries/BeneficiaryManagement.tsx) supports listing, accent-insensitive search, bank filters, details, creation, editing and confirmed deletion. Forms validate required values, IBAN checksums and duplicates.

The beneficiary service adapts the transfer mock, so changes are available to transfer forms. The GenUI renderer connects a beneficiary's transfer action with the selected recipient, including recipients created during the session.

### Card management

[CardManagement](src/features/cards/CardManagement.tsx) implements card overviews and details, temporary blocking/unblocking confirmations, payment/withdrawal limit changes and per-card NFC, international-payment and ATM settings. Blocked cards cannot have their limits or settings changed.

Fictional PIN/CVV values can be revealed after a simulated verification. The default **fictional card verification code is `123456`**. Revealed values are hidden after 20 seconds or when the tab becomes hidden; verification has a temporary lockout after repeated failures. These controls demonstrate UI behavior, not production authentication.

### Insurance management

[InsuranceManagement](src/features/insurance/InsuranceManagement.tsx) provides a catalogue with category/search filters, product details, contract summaries and status filters. The subscription wizard includes formula/options selection, product-specific fields, price calculation, review and confirmation.

Existing mock contracts can have their formula/options changed, be scheduled for cancellation after confirmation, or have a scheduled cancellation withdrawn. No policy is issued, no premium is collected and no insurance coverage changes. Official insurance document downloads are not implemented.

### Advisor and appointments

[AdvisorManagement](src/features/advisor/AdvisorManagement.tsx) displays advisor details, a contact form, conversation history, unread/sent filters and replies. Messages remain local; no advisor or generated agent reply is contacted. The contact form validates PDF/JPG/PNG attachment metadata and a 5 MiB limit without uploading contents.

Booking supports agency, video and telephone formats, a calendar with generated availability, slot selection, review and confirmation. Users can view, reschedule and cancel mock appointments and export an iCalendar (`.ics`) file. Dates and availability use Europe/Paris calendar logic. No actual meeting, call or video session is arranged.

## Architecture

```text
frontend/
├── public/                         # Static favicon
├── src/
│   ├── App.tsx                     # Hash navigation and shared application shell
│   ├── main.tsx                    # React root, StrictMode and global styles
│   ├── components/
│   │   ├── brand/                  # Local SVG branding
│   │   ├── layout/                 # Single shared Header and Footer
│   │   ├── ui/                     # Icon and Dialog primitives
│   │   └── InformationDialog.tsx   # Help and informational content
│   ├── pages/                      # HomePage and ProfilePage assembly
│   ├── features/
│   │   ├── assistant/              # Conversation demo and composer
│   │   ├── profile/                # Personal information and read-only summaries
│   │   ├── accounts/               # Accounts and transactions
│   │   ├── transfers/              # Transfer flow and beneficiary data service
│   │   ├── beneficiaries/          # Recipient management
│   │   ├── cards/                  # Card workflows and reactive shared store
│   │   ├── insurance/              # Products, contracts and subscription flow
│   │   └── advisor/                # Messaging, availability and appointments
│   ├── generative/                 # Registry, validators, renderer and JSON bench
│   ├── data/                       # Informational dialog text
│   └── styles/                     # Tokens, global styles and layout
├── eslint.config.js
├── tsconfig.json                   # References app and Vite config projects
├── tsconfig.app.json
├── tsconfig.node.json
├── vite.config.ts
├── package.json
└── package-lock.json
```

Feature folders contain their applicable components, `types.ts`, fixtures, services, hooks and validation/formatting utilities. React components assemble views; hooks coordinate state and service calls; services own mock reads and mutations. Not every feature has every subfolder.

[App.tsx](src/App.tsx) renders the global Header and Footer once. Hashes such as `#/accueil`, `#/profil` and `#/profil/securite` control Home/Profile navigation and profile sections without a full reload. Home/Profile normally stay mounted while hidden. GenUI transitions replace the business content and use an in-memory return history; they do not create public business routes.

CSS Modules provide component styling. `main.tsx` imports the global stylesheet, which loads the shared layout and design tokens. TypeScript project references check both application code and Vite configuration; the configs enable unused-symbol and fallthrough checks.

## Testing Components with GenUI

### Development test bench

With `npm run dev` running, open:

[http://localhost:5173/?genui-demo](http://localhost:5173/?genui-demo)

1. Enter a JSON command.
2. Optionally select normal behavior, a mock validation error or a mock execution failure for transfers.
3. Select **Afficher le composant**.
4. Use the return controls to navigate back through modules and ultimately to the JSON form.

The bench parses JSON and calls [parseGenerativeUICommand](src/generative/validation.ts). Accepted commands are rendered through [componentRegistry](src/generative/componentRegistry.ts) and [GenerativeRenderer](src/generative/GenerativeRenderer.tsx). Unsupported types and component properties are rejected. Callback functions and service instances are supplied by React, not accepted as JSON properties. This mechanism renders existing registered components; it does not generate component source code or call an agent.

The bench requires development mode. Open the URL without a `#/accueil` or `#/profil` hash: those hashes select the regular application views. Header navigation to Home/Profile exits a preview.

### Accepted commands and properties

Every command has a registered `type` and optional `props`. Omitting props opens the module with its defaults.

| Type | Optional properties in `props` |
| --- | --- |
| `account-consultation` | `initialAccountId`: string, at most 80 characters; `initialView`: `overview` or `details`. |
| `bank-transfer` | `sourceAccountId`, `beneficiaryId`, `amount` in EUR, `reason` up to 140 characters, `transferType`: `instant`, `standard` or `scheduled`, and `scheduledDate`. |
| `beneficiary-management` | `initialBeneficiaryId`: string, at most 80 characters. |
| `card-management` | `initialCardId`: an existing fixture card ID; `initialView`: `overview`, `details`, `limits` or `block`. The `block` entry opens a block/unblock confirmation according to the current status. |
| `insurance-management` | `initialView`: `catalog` or `contracts`. |
| `advisor-management` | `initialView`: `overview`, `booking`, `messages`, `contact` or `appointments`. |

Existing fixture account IDs are `courant`, `epargne` and `livret-a`; card IDs are `visa-premier` and `visa-classic`. Transfer commands accept those source accounts and the seeded recipients `paul`, `marie`, `sophie`, plus `internal-courant`, `internal-epargne` and `internal-livret-a`.

Transfer JSON amounts must be finite, nonnegative numbers with at most two decimal places; completing the form requires a positive amount and valid account rules. A supplied scheduled date must be a valid future local `YYYY-MM-DD` date for `scheduled` transfers. Omit it to choose a date in the UI. Do not supply a nonempty scheduled date for another transfer type. JSON prefill is checked again by the form/service.

The transfer JSON validator accepts seeded IDs. Newly created recipient IDs are connected through trusted internal transitions from Beneficiary Management, rather than arbitrary external JSON commands.

### Verified command examples

Account details:

```json
{
  "type": "account-consultation",
  "props": { "initialAccountId": "courant", "initialView": "details" }
}
```

Transfer form with prefilled values:

```json
{
  "type": "bank-transfer",
  "props": {
    "sourceAccountId": "courant",
    "beneficiaryId": "paul",
    "amount": 120,
    "reason": "Demo transfer",
    "transferType": "standard"
  }
}
```

Beneficiary details:

```json
{
  "type": "beneficiary-management",
  "props": { "initialBeneficiaryId": "paul" }
}
```

Card limits:

```json
{
  "type": "card-management",
  "props": { "initialCardId": "visa-premier", "initialView": "limits" }
}
```

Insurance catalogue:

```json
{
  "type": "insurance-management",
  "props": { "initialView": "catalog" }
}
```

Advisor booking:

```json
{
  "type": "advisor-management",
  "props": { "initialView": "booking" }
}
```

### Dedicated previews and production behavior

| Development URL | Entry point |
| --- | --- |
| [`?beneficiaries-demo`](http://localhost:5173/?beneficiaries-demo) | Beneficiary management. |
| [`?cards-demo`](http://localhost:5173/?cards-demo) | Card management. |
| [`?insurance-demo`](http://localhost:5173/?insurance-demo) | Insurance management. |

Accounts, transfers and advisor views can be tested through the common GenUI bench. There is no dedicated advisor query flag.

The query-driven benches and Profile's business shortcuts are gated by `import.meta.env.DEV`. In production, `GenerativeRenderer` rejects transactional module commands and retains only account consultation without its transactional action callbacks. This is a demo availability rule, not authentication or backend authorization.

## Mock Services and Persistence

| Area | Data ownership and behavior |
| --- | --- |
| Accounts | `features/accounts/data/mockBankingStore.ts` owns in-memory balances and transactions. The accounts service reads this shared store. |
| Transfers and beneficiaries | `MockTransfersService` owns recipient and simulated-operation data. `MockBeneficiariesService` adapts that same transfer service for recipient management. The GenUI bench shares its selected transfer service with its beneficiary view. |
| Cards and profile summaries | `MockCardsService` owns card data. `cards/data/cards.store.ts` exposes one reactive snapshot per service; `useCards` connects both views. Mutations notify subscribers and component mounting does not reset fixture values. |
| Insurance and advisor | Their mock service instances hold contracts, messages and appointments. UI actions call these services and refresh the relevant displayed data. |
| Chat and personal profile edits | React state holds conversations, composer state and local contact edits. |

Mocks simulate delays and expose configurable failures for tests. They allow frontend work without fake API requests or a banking backend. The transfer bench's test-mode selector creates a fresh transfer service instance when changed; its recipient and operation state is separate from the default service.

Data remains in memory for the current application session and resets on full reload. There is no `localStorage`, `sessionStorage`, server persistence or cross-tab synchronization. Do not assume that unfinished forms or individual module views survive module unmounting.

Mock transfers move no money, insurance requests create no real policy or coverage, advisor messages are not delivered, and appointments reserve no real slot. Fictional PINs, CVVs and demo verification codes are not credentials for a banking system.

## Project Status

| Area | Implemented frontend | Remaining integration or limitation |
| --- | --- | --- |
| Home and Profile | Conversation UI, local contact edits and reactive per-card summaries. | Generated chat replies, authenticated identity and persistent profile updates. |
| Accounts and transfers | Consultation, transaction filters, validated multi-step simulations and shared mock balance updates. | Banking APIs, real execution and scheduled-transfer processing. |
| Beneficiaries and cards | Recipient CRUD, card details, settings, limits and simulated security confirmations. | Server persistence, authorization and real card/security operations. |
| Insurance | Catalogue, contracts and simulated subscription/change/cancellation flows. | Insurer integration, real policy issuance, billing and official documents. |
| Advisor | Local message history, replies, booking calendar, rescheduling, cancellation and calendar export. | Message delivery, real availability, appointment reservations and call/video services. |
| GenUI | Local allowlisted registry, JSON validation, rendering and return transitions. | Delivery of commands from the separately developed AI agent. |

Photo changes, RIB/bank-certificate downloads, identity-document actions, device management, login-code changes, trusted-contact setup, notification settings and official insurance-document downloads are not implemented. Their former placeholder action buttons are removed. Security information in the Profile is informational.

No AI agent, bank backend or CopilotKit connection is implemented here. Production readiness, authentication, authorization, regulatory checks, official documents and deployment configuration remain separate work.

## Quality and Tests

`npm test` runs the suites explicitly listed in `package.json`; adding a new test file requires updating that script. Coverage includes conversation state, account formatting/filters, transfer amounts/IBANs/dates and execution, beneficiary CRUD, card mutations and shared-store synchronization, profile card rendering/states, insurance operations, advisor validation/availability, calendar export, GenUI command validation and production rendering restrictions.

Some component tests use Vite's server-side module loader and `react-dom/server`. The package does not install a browser-test runner or provide a coverage script. These suites do not replace browser interaction, accessibility or backend integration testing.

Before submitting a change:

```bash
npm test
npm run lint
npm run build
```

Also check relevant development workflows, error states, return controls and responsive layouts. Keep useful confirmations and make mock behavior explicit.

## Development Guidelines

- Keep domain logic in the corresponding feature and reuse shared UI components.
- Keep service contracts and TypeScript models separate from presentation.
- Reuse the existing GenUI registry and transitions for business views. Do not add business links to the global Header.
- Keep the shared Header and Footer in `App.tsx`; replace main content when switching business views.
- Reuse card and beneficiary service/store instances rather than copying their data into another feature.
- Use CSS Modules and shared design tokens. Do not add backend calls or imply real operations while working against mocks.

The academic team's frontend integration branch is `frontend_dev`. Start feature work from the agreed team base:

```bash
git switch <agreed-base-branch>
git switch -c feature/short-description
```

After validation, commit the intended files and push the feature branch:

```bash
git add <changed-files>
git commit -m "Describe the change"
git push -u origin feature/short-description
```

Open a pull request against the team's agreed target branch.
