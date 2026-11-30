# Intégration : les fonctions

<!-- Gabarit à recopier sous chaque fonction :
- Ce qu'elle fait :
- Reçoit / renvoie :
- Appelée par :
- Pourquoi (choix, piège évité) :
-->

## 1. Agent (`agents/agent_01/`)

### tests/test_ui.py
Tests de show_interface sans modèle ni backend. Le runtime est remplacé par un simple objet avec un `state` (catalogue + résultats d'outils). Le catalogue utilisé est le vrai catalogue de la page (`tests/page_catalog.json`).
#### Aides : `runtime_with`, `result`, `bank_runtime`, `account_card`, `transaction_list`
Fabriquent un faux état : `bank_runtime` donne tool_result_1 = comptes et tool_result_2 = opérations ; `account_card` et `transaction_list` fabriquent des composants comme le modèle les écrirait.
#### `test_valid_interface_returns_envelope`
Interface valide → enveloppe A2UI, avec le vrai solde venant de l'outil (pas du modèle).
#### `test_unknown_component_returns_errors`
Composant absent du catalogue → erreurs renvoyées au modèle.
#### `test_missing_root_returns_errors`
Pas de composant d'id "root" → erreurs.
#### `test_binding_to_missing_result_returns_errors`
Chemin vers un résultat qui n'existe pas → erreurs. Le modèle ne peut pointer que vers de vrais résultats.
#### `test_transactions_bound_to_transactions_are_accepted`
TransactionList reliée aux opérations → acceptée, même avec des champs en plus (id...).
#### `test_transactions_bound_to_accounts_returns_errors`
TransactionList reliée aux comptes → refusée (il manque transaction_date). C'est le cas « Opération NaN € ».

### agent.py
#### `build_model()`
Crée le modèle ChatGPT
#### `load_prompt()`
Récupère le prompt.md
#### `generate_title(first_message)`
Génère un titre de conversation à partir du premier message. Fais appel à build_model() et pas build_agent() car le modèle suffit ici, on a pas besoin de ses outils.
#### `build_agent(tools)`
Crée l'agent. Serde (Serializer / Deserializer) permet d'accepter le type Context, certains objets sont de ce types.

### config.py
(pas de fonction : les variables lues dans le .env)

### main.py
#### `TitleRequest` (classe Pydantic)
Classe pour le titre de la converdsation
#### `read_session_token(request)`
Récupère la session client dans le header du message HTTP.
#### `create_app()`
Créer le serveur AG-UI en chargant les outiles, créant l'agent.
#### `run_agent(input_data, request)` : route POST /
Route pour parler à l'agent.
#### `events()` : générateur, à l'intérieur de run_agent
Fonction qui envoie la suite des évènements que l'agent fait. On ajoute le token dès le début pour que chaque outil que l'agent appelle puisse y accéder.
#### `conversation_title(body)` : route POST /title
Route pour générer le titre d'une conversation à partir de son premier message.

### prompt.md
Deux règles manquent par rapport aux règles de Chaimae. Celle sur les profils d'interface (standard / senior / compact), et celle sur le prepare_transfer. La partie virement de sa règle 11 (anti-contournement) manque aussi.

### tools.py
#### `SESSION_TOKEN` (ContextVar, pas une fonction mais central)
Variable de contexte pour garder la session token du client.
#### `add_session_token(request, handler)`
Ajoute le token dans le header de la requête HTTP que l'agent envoie au backend.
#### `load_backend_tools()`
Charge les outils du backend (Il manque la route \mcp dans le backend pour que ça marche réellement)

### ui.py
#### `page_catalog(state)`
Pour récupérer le catalogue A2UI (les interfaces) que le frontend propose.
#### `_parse_text(text)`
util
#### `tool_result_value(message)`
Quand un outil du back répond, LangChain renvoie un ToolMessage. Cette fonction le décompose pour récupérer les données.
#### `tool_results(messages)`
Pour renommer les données en tool_result_XX
#### `_resolve_pointer(data, path)`
Cherche une valeur précise à partir du chemin json vers la donnée.
#### `_property_schemas(component_schema)`
Récupère les propriétés dans le schéma, donc les types de données accepté.
#### `_is_binding(schema)`
Renvoie False quand l'option du schéma décrit une vraie valeur. (Pas un chemin)
#### `_allow_extra_fields(schema)`
Permet d'autoriser des données en plus.
#### `check_bound_data(components, data, catalog)`
Vérifie la forme des données.
#### `catalog_prompt(request)` : middleware @dynamic_prompt
Prompt dynamique, reconstruit avant chaque appel au modèle : prompt.md + les composants du catalogue + un aperçu des résultats d'outils nommés tool_result_N. Ce n'est pas la mémoire (ça c'est le checkpointer) : ça montre au modèle quoi afficher et vers quoi pointer.
#### `show_interface(components, runtime)` : outil du modèle
Outil du modèle qui reçoit les composants, les vérifie et renvoie un message A2UI si c'est ok


## 2. Runtime (`frontend/runtime.ts`)
#### `new CopilotRuntime({...})` (HttpAgent, a2ui)
Crée le runtime, qui relaie les messages de la page vers l'agent (HttpAgent, port 8001). `injectA2UITool: false` : on n'ajoute pas l'outil generate_a2ui de CopilotKit (un 2e modèle qui recopie les chiffres), on garde notre show_interface.
#### route `POST /api/title`
Route qui fait l'appel API vers l'agent pour qu'il génère le titre


## 3. Page : entrée et routage
### main.tsx
#### `devToken` / `headers` (TEMPORAIRE)
Fake session token for testing
#### `CopilotKitProvider` (ses props)
Contient l'addresse du runtime, l'activation ou non de l'inspecteur copilotKit, le catalogue a2UI et le header de la requête HTTP.

### App.tsx
#### `subscribeToNavigation(callback)`
Copié de Zeineb
#### `getRoute()`
Copié de Zeineb
#### `App()` (+ son useEffect, + le lien d'évitement)
Copié de Zeineb

### pages/HomePage.tsx
#### `HomePage({ hidden, onGuide })`
Écrite par nous (celle de Zeineb était branchée sur sa démo) : le bandeau de bienvenue de Zeineb + notre ChatWorkspace, qui contient le CopilotChat.

### pages/ProfilePage.tsx
#### `ProfilePage({ hidden, section, onInformation })`
Copié + Ajouts de sections qui scroll mieux dans la page profile.

## 4. Page : le chat (`features/assistant/`)
### hooks/useConversations.ts
#### `newConversation()`
Fonction qui crée une nouvelle conversaiton avec l'id de celle ci et son titre initialement null.
#### `textOf(message)`
Récupère le texte d'un message de CopilotKit.
#### `titleOf(text)`
Titre provisoire affiché en attendant le titre généré : le premier message nettoyé et coupé à 80 caractères. (La génération utilise le texte complet, pas titleOf.)
#### `useConversations()` (le hook, et ses fonctions internes :)
Le hook React qui gère les conversations.
Relis l'état en mémoire, la conversation active. Déduit un titre provisoire en attendan tque la requête POST /title soit effectuée. Construit la liste de conversations à afficher. Fournis les actions quand un utilisateur agit avec une conversaiton
##### `leaveActive()`
Ne touche que la conversation qu'on quitte : garde son titre (déjà enregistré, sinon le provisoire), ou la retire de la mémoire si elle n'en a aucun.
##### `select(id)`
explicite
##### `create()`
explicite
##### `remove(id)`
explicite
##### l'effet qui demande le titre (useEffect + titleRequested)
Dès que le premier message est connu, demande une seule fois le titre au modèle (requestTitle). Le Set dans un useRef retient les conversations déjà demandées.

### data/conversationTitle.ts
#### `requestTitle(message)`
Fonction qui fait l'appel API pour récupérer le titre à afficher.

### promptPrefill.ts
#### `PromptPrefillContext` (`registerInput`, `fillInput`)
#### `usePromptPrefill()`
Type et hook pour pré-remplir la zone de saisie quand on clique sur une opération rapide. La phrase est écrite dans la saisie, pas envoyée.

### components/ChatWorkspace.tsx
#### `AssistantMessage(props)`
Message de l'agent de CopilotKit, avec notre style. Cache la barre de boutons (copier...) quand le message n'a pas de texte (sinon une ligne vide à chaque appel d'outil).
#### `ChatWorkspace({ onGuide })` (+ `prefill`, `messageView`, `chatLabels`)
Assemble la sidebar et le CopilotChat. Donne au chat le threadId de la conversation active. `prefill` = le pont pour les opérations rapides, `messageView` = le style des messages, `chatLabels` = les textes en français.

### components/ChatInput.tsx
#### `ChatInputComponent(props)`
La zone de saisie de CopilotKit, inchangée. Elle accroche son onChange au pont promptPrefill (registerInput) pour que les opérations rapides puissent écrire dedans. Bouton d'envoi en violet.

### components/ChatWelcome.tsx
#### `ChatWelcome({ input })`
Écran d'accueil du chat (conversation vide) : AgentWelcome, puis les opérations rapides branchées sur fillInput, puis la zone de saisie.

### components/AgentWelcome.tsx, QuickActions.tsx (Zeineb)
#### `AgentWelcome()`
Copié de Zeineb : le message de bienvenue de SoprIA.
#### `QuickActions({ onChoose })`
Copié de Zeineb : les boutons d'opérations rapides. Au clic, appelle onChoose avec la phrase.

### components/ConversationSidebar.tsx
#### `ConversationSidebar({...})`
Copié de Zeineb (retouché) : la liste des conversations, la recherche, « Nouvelle conversation » et la croix pour supprimer. Boutons désactivés pendant que l'agent répond (busy).

### components/DeleteConversationDialog.tsx
#### `DeleteConversationDialog({ conversation, onConfirm, onClose })`
Repris de l'ancienne intégration : fenêtre de confirmation avant de supprimer. « Annuler » a le focus par défaut.

## 5. Page : le profil (`features/profile/`)
### hooks/useActiveSection.ts
#### `useActiveSection(ids, enabled)` (+ `update()` interne)
À nous. Renvoie la section que le client est en train de lire (scroll spy) : la dernière dont le haut a passé 40 % de la fenêtre, ou la dernière section tout en bas de la page. Écoute le défilement seulement si la page est visible et chargée.
### scrollToSection.ts
#### `scrollToSection(id)`
À nous. Fait défiler jusqu'à une section et lui donne le focus. Défilement doux, sauf si le système demande de réduire les animations.
### hooks/useProfile.ts (Zeineb)
#### `useProfile()` (+ `retry()`, `updateContact()`)
Copié de Zeineb. Charge le profil (chargement / erreur / prêt). retry = recharger, updateContact = modifier les coordonnées en mémoire seulement.
### data/profile.repository.ts
#### `getUserProfile(signal)` (renvoie le mock pour l'instant)
Copié de Zeineb. Renvoie les données fictives. À remplacer par l'appel à l'API quand le back aura une route profil.
### format.ts
#### `formatDate(value, long)`, `formatMoney(value, currency)`
Copié de Zeineb : dates et montants au format français.
### Composants de Zeineb (juste leur rôle)
#### ProfileOverview, PersonalInformation, BankingPreferences, SecuritySettings, ProfileSidebar, EditProfileDialog
Copiés de Zeineb : les blocs de la page profil (résumé, coordonnées, carte et préférences, sécurité, colonne de gauche, fenêtre de modification).

## 6. Catalogue A2UI (`frontend/src/catalog/`)
### schema.ts
#### `props(shape)`
Transforme la liste des propriétés d'un composant en schéma zod au type attendu par CopilotKit.
#### `bindable(schema)`
Une propriété qui accepte une vraie valeur OU un chemin {"path": ...}. Sans ça, le modèle ne pourrait pas pointer vers les résultats d'outils.
#### `amountValue` / `amount`
Un montant : nombre ou texte numérique (le back peut envoyer ses Decimal en texte). amount = la version qui accepte aussi un chemin.
#### `accountTypeLabel(code)` / `productTypeLabel(code)`
Traduisent les codes du back en libellés (current → « Compte courant »). Un code inconnu est affiché tel quel.
#### `formatEuros(value)`
Montant en euros au format français. Affiche « — » si ce n'est pas un nombre (jamais « NaN € »).
#### `formatDate(value)`
Date ISO → « 10/11/2026 ».
#### `formatSlot(value)`
Créneau → « jeudi 19/11 à 10h00 ».

### index.ts
#### `catalog` (`createCatalog` + `filterCatalog`, BANKING / BASIC)
Le catalogue de la page : nos 5 composants bancaires + 5 composants de base (Column, Row, Card, Text, Divider). On ne garde pas tout le catalogue de base, il pèserait ~54 Ko dans le prompt.

### Chaque composant : `definition` (ce que lit le modèle) + `render` (ce que dessine la page)
#### AccountCard
Un compte : type, IBAN masqué, solde. Une AccountCard par compte, reliée au résultat de list_accounts.
#### TransactionList
Liste d'opérations : date, commerçant, catégorie, montant (rouge si négatif). Reliée au résultat de get_recent_transactions.
#### SpendingChart
Barres horizontales des dépenses par catégorie, proportionnelles à la plus grande. Reliée au résultat de get_spending_by_category.
#### ProductCard
Un produit bancaire et ses frais mensuels (« Gratuit » si 0). Reliée au résultat de list_products.
#### AppointmentPicker (+ `Picker()`)
Le conseiller et des boutons de créneaux. Choisir un créneau ne réserve rien (pas de route dans le back).

### scripts/export-catalog.mjs
#### le script (ce qu'il produit, quand le relancer)
Écrit le catalogue de la page tel que CopilotKit l'envoie à l'agent, dans `agents/agent_01/tests/page_catalog.json` (utilisé par les tests). À relancer après chaque modification d'un composant : `cd frontend` puis `node scripts/export-catalog.mjs`.

## 7. Ce qu'il manque

### Backend
- La route /mcp : son back n'expose plus les outils en MCP, seulement en REST. Sans ça, l'agent n'a pas de vrais outils (on utilise le faux serveur MCP).
- Le CORS : sans ça, la page ne peut pas appeler son back (bloque la connexion).
- Une route profil client (GET /customers/me) : /auth/me ne renvoie que id, username et role.
- Des champs dans les résultats : account_type, IBAN masqué, devise pour les comptes ; le nom de la catégorie pour les opérations.
- Le conseiller visible par le client, les créneaux de rendez-vous, les bénéficiaires : pas de route.
- Le virement : son POST /transfers exécute directement, pas d'étape « préparer puis confirmer ».

### Connexion
- La connexion n'est pas faite (en attente du CORS et du .env de Yassine).
- À ENLEVER avec la connexion : le jeton de dev « TEMPORARY (dev token) » (main.tsx, vite-env.d.ts, .env.example, .env).

### Agent et catalogue
- TransferConfirmation retiré (5 composants au lieu de 6), et les règles du prompt sur le virement.
- Profils d'interface de Chaimae : à décider avec l'équipe.
- La date du prompt : à figer sur la dernière date des données du back.
- Remesurer le prompt (le 99/100 de Chaimae a été mesuré avec son prompt, pas le nôtre).
- check_bound_data ne vérifie pas les propriétés dont toutes les options sont des $ref (ex. maskedIban).

### Tests et git
- Pas encore testé dans le navigateur : check_bound_data et « — » (note 28), AppointmentPicker.
- Pas commité : tout le catalogue A2UI (ui.py, tests, agent.py, prompt.md, catalog/, runtime.ts, main.tsx, scripts/).

### Limites acceptées (prototype)
- Historique perdu au redémarrage de l'agent ou du runtime (tout est en mémoire).
- Supprimer une conversation ne la supprime que dans la page.

### Document d'architecture à corriger
- ContextVar pour le jeton au lieu de config["configurable"].
- Routes /title (agent) et /api/title (runtime) ajoutées.
- 5 composants au lieu de 6.
- Back sans MCP.
