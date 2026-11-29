# SoprIA / Gen-UI Bank

SoprIA is an academic team project exploring an AI-native banking application. Its intended interaction model combines natural-language requests with dynamic interfaces selected by an AI agent. The current repository implements the React and TypeScript frontend, including a local Generative UI (GenUI) renderer and banking workflows backed by mock services.

The frontend can be developed and tested independently. The current chatbot returns predefined demo messages; it does not invoke an AI agent or automatically select banking components from natural-language requests. No real banking operation is performed.

## Project Responsibilities

| Area | Current scope |
| --- | --- |
| Frontend | Implemented here as a Vite SPA with React, TypeScript, CSS Modules, mock services and a local GenUI registry. |
| AI agent | Developed separately; agent connectivity and agent-generated UI commands are future integration work. |
| Banking backend | Developed separately; authenticated banking APIs, real transactions and durable storage are not integrated here. |

CopilotKit is not installed or integrated in this repository. The existing GenUI mechanism is local React code.

## Frontend Features

The application includes Home and Profile, account consultation, transfers, beneficiary management, card management, insurance management, and advisor messaging and appointments. These modules implement forms, validation, loading/error states and confirmations using fictional data. The Profile and Card Management views share reactive card data.

The global Header and Footer are shared across views. Business modules render within the main content through GenUI, without adding public business routes or global navigation links. Transactional mock workflows and the test benches are restricted to development. See the [frontend feature details](frontend/README.md#frontend-features) for individual capabilities and limitations.

## Getting Started

Install Git, npm and **Node.js 22.19 or later**. Node.js 22.19.0 and npm 10.9.3 were used for local verification. The project does not declare a Node.js version in an `engines` field or version file; the recommendation covers the installed Vite requirement and the TypeScript test runner.

```bash
git clone https://github.com/acronoxx/generative-banking-ui.git
cd generative-banking-ui/frontend
npm ci
npm run dev
```

Open the URL printed by Vite, normally [http://localhost:5173/](http://localhost:5173/). To test business components directly in development, open the [GenUI test bench](http://localhost:5173/?genui-demo) and use the [documented JSON commands](frontend/README.md#testing-components-with-genui).

No environment variables, API keys or backend credentials are required. On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`. `npm ci` installs the committed lockfile; use `npm install` when intentionally updating dependencies.

Run these commands from `frontend/`:

```bash
npm test
npm run lint
npm run build
npm run preview
```

The build runs TypeScript checks and creates `frontend/dist/`. Preview serves that production build; development-only test benches are unavailable there.

## Repository Structure

```text
generative-banking-ui/
├── README.md                   # Project overview and entry point
└── frontend/
    ├── README.md               # Frontend architecture, modules and GenUI reference
    ├── package.json
    ├── package-lock.json
    ├── vite.config.ts
    ├── tsconfig*.json
    ├── eslint.config.js
    ├── public/
    └── src/
        ├── components/         # Shared layout, branding and UI
        ├── pages/              # Home and Profile assembly
        ├── features/           # Banking modules and assistant demo
        ├── generative/         # Registry, command validation, renderer and test bench
        ├── data/               # Shared informational content
        ├── styles/             # Design tokens and global layout
        ├── App.tsx
        └── main.tsx
```

## Project Status

| Category | Status |
| --- | --- |
| Frontend workflows | Implemented with mocks for accounts, transfers, beneficiaries, cards, insurance and advisor interactions. |
| Conversational integration | Partial: chat history, composer and prompt shortcuts work; replies remain predefined and do not launch business workflows. |
| Development tools | GenUI JSON test bench, dedicated module previews, unit/service tests, server-rendered component tests, lint and production build. |
| Production banking | Not operational. Mock transactions, policies and appointments have no real-world effect. |
| Future integrations | AI-agent command delivery, authenticated backend services, persistence, official documents and real security verification. |

Mock data lives in browser memory and resets on a full reload. No backend, agent implementation or deployment pipeline is included in this repository. More detail is available in the [frontend status and limitations](frontend/README.md#project-status).

## Collaboration and Documentation

SoprIA is developed collaboratively as an academic project. The **`frontend_dev`** branch is dedicated to frontend development. Team members can use separate feature branches and submit changes for review.

The [frontend README](frontend/README.md) is the technical reference for architecture, services, testing, development URLs and accepted GenUI commands. Follow its [development guidelines](frontend/README.md#development-guidelines) when extending the application.
