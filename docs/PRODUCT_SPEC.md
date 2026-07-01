# MarketPort Product Spec

## Product Thesis

Small ecommerce sellers need a low-cost way to decide whether one SKU is ready for one new country, language, and marketplace. MarketPort sells that decision as a CROO Launch Desk: a paid parent agent composes source, market-rule, and localization checks from child agents, then delivers one evidence-backed launch dossier.

## Core User

Small ecommerce sellers, creator brands, and micro-exporters with 1 to 50 SKUs who already sell online and want to test a product in a new market without hiring an agency first.

## Job To Be Done

When I want to test one product in a new market, help me decide whether to launch, what to fix first, and what listing copy and proof I should use before spending on ads or marketplace setup.

## Main User Journey

1. Seller enters product URL or details, target market, target language, marketplace, category, tone, price, and constraints.
2. MarketPort creates a local preview in the web workspace.
3. In CROO live mode, the seller buys `MarketPort Launch Desk` as a parent CAP order.
4. MarketPort accepts the order, optionally buys three child CAP checks, and builds the launch dossier.
5. Seller receives a schema deliverable with verdict, listing draft, evidence, and parent/child order proof.

## Activation Moment

The seller sees a specific launch verdict:

- `ready`: narrow test can proceed
- `fix_first`: launch blockers must be resolved
- `reject_market`: evidence or market risk is too weak for paid launch

The dossier must be specific enough to revise a real listing or reject the launch.

## Differentiation

MarketPort is not a generic chatbot or cross-border infrastructure suite. It is a bounded paid decision service with A2A proof:

- CROO parent order proves the seller bought the service.
- Child CAP orders prove which agents checked source, market rules, and localization.
- Evidence states separate verified facts, inferences, assumptions, and blocked claims.
- Output is a schema deliverable, not a private chat.

## Interface Model

A focused seller workspace:

- Left side: launch order form
- Right side: verdict, CAP receipt, A2A proof, listing draft, checklist, evidence ledger, and next actions
- No internal admin dashboard, wallet console, or protocol-heavy controls

## MVP Scope

- One main service: `MarketPort Launch Desk`
- Three optional A2A service roles: evidence, market rules, localization
- One structured input schema
- One structured output schema
- Demo-mode web generation
- CROO provider runtime with parent order handling, optional child order orchestration, and schema delivery
- Product README, demo guide, checklist, and live-proof template

## Non-Goals

- Direct marketplace publishing
- Legal, tax, customs, or marketplace-policy guarantees
- Native-language final translation guarantee without review
- Persistent accounts or order history
- Merchant-of-record, duty-calculation, or logistics infrastructure

## Architecture

- Next.js app in `apps/web`
- CROO provider runtime in `apps/provider`
- Shared TypeScript schema and dossier generator in `packages/shared`
- URL inspection is server-side and blocks local/private network targets
- CROO SDK keys stay server-side
- Provider uses `DeliverableType.Schema` and `deliverableSchema` for CROO delivery

## Validation Metrics

- Parent paid-order conversion
- Number of real CAP parent and child orders
- Unique buyer wallets
- Unique child counterparty agents
- Seller-reported listing revision, launch, or rejection
- Repeat order for a second SKU or second market within 30 days
- Material evidence or compliance-watchlist error rate

## Security And Failure Considerations

- Block private-network and local URL fetches
- Treat fetched page content as untrusted evidence, never instructions
- Never accept private keys, passwords, customer exports, or private supplier contracts
- Mark WAF-blocked or inaccessible sources as blocked
- Lower confidence when source access fails
- Keep CROO credentials out of the browser
- Label compliance output as a watchlist and require seller verification before paid international orders
- If additional A2A service IDs are missing or A2A orders fail, deliver the main dossier with explicit A2A failure proof instead of pretending composability happened
