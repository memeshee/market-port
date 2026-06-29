# MarketPort

MarketPort is a CROO-powered Launch Desk for small ecommerce sellers testing one product in one new market. A seller submits a SKU, target market, target language, and marketplace. MarketPort returns a structured launch dossier with a go/no-go verdict, publishable listing draft, buyer objections, pricing notes, marketplace checks, compliance watchouts, evidence ledger, and CROO A2A order proof.

The product is built for sellers, creator brands, and micro-exporters who want to validate a cross-border launch before spending on ads, agencies, translation, or marketplace setup.

## Why It Exists

Small sellers usually get stuck before launch:

- Localized product copy is hard to trust without native and marketplace review.
- Shipping, duties, returns, and local proof signals are easy to miss.
- Generic AI chat does not prove sources, settlement, or who checked what.
- Full-service cross-border platforms are too heavy for testing one SKU.

MarketPort turns the first launch decision into a bounded paid service: one SKU in, one evidence-backed launch dossier out.

## CROO Fit

CROO judges care about paid callable agents, CAP order lifecycle, A2A composability, real payment state, and clear demos. MarketPort is now shaped around that:

- Parent service: `MarketPort Launch Desk`
- Validation price: `9 USDC`
- SLA: `20 minutes`
- Deliverable: CROO schema deliverable
- Child agent budget: `6 USDC`
- A2A checks:
  - `Product Evidence Agent`
  - `Market Rules Agent`
  - `Listing Localization Agent`

In live mode, MarketPort accepts a paid parent order, optionally negotiates and pays the three child services through CAP, then delivers one final schema dossier with parent and child order proof. If child service IDs are missing, the provider still delivers honestly and marks A2A proof as incomplete.

## What The Seller Gets

Each launch dossier includes:

- launch verdict: `ready`, `fix_first`, or `reject_market`
- readiness score and reason
- publishable listing draft with back-translation and review requirements
- buyer objections the listing must answer before checkout
- pricing and landed-cost notes
- ad captions for marketplace, search, and short-form tests
- marketplace checklist with launch blockers
- compliance watchlist for seller review
- evidence ledger with verified, inferred, assumed, and blocked claims
- parent CAP order proof
- child A2A order proof when configured

## Repository Structure

```text
apps/web          Next.js seller workspace and API route
apps/provider     CROO provider runtime and smoke check
packages/shared   Zod schemas, shared types, and launch-dossier generator
docs/             Product spec, CROO service schema, and validation plan
```

## Local Setup

Requirements:

- Node.js 20+
- pnpm 11+

Install dependencies:

```bash
pnpm install
```

Run the web app:

```bash
pnpm dev
```

Open:

```text
http://localhost:3000
```

Run the provider in demo mode:

```bash
pnpm agent:demo
```

Run checks:

```bash
pnpm typecheck
pnpm lint
pnpm build
pnpm smoke
```

## CROO Provider Setup

Create an environment file:

```bash
cp .env.example .env
```

Set the parent provider credentials:

```bash
export CROO_API_URL="https://api.croo.network"
export CROO_WS_URL="wss://api.croo.network/ws"
export CROO_SDK_KEY="croo_sk_..."
```

Optional live A2A child services:

```bash
export MARKETPORT_REQUESTER_SDK_KEY="croo_sk_..."
export MARKETPORT_EVIDENCE_SERVICE_ID="svc_..."
export MARKETPORT_RULES_SERVICE_ID="svc_..."
export MARKETPORT_LOCALIZATION_SERVICE_ID="svc_..."
```

Register `MarketPort Launch Desk` in CROO Agent Store using [docs/CROO_SERVICE_SCHEMA.md](docs/CROO_SERVICE_SCHEMA.md), then start the provider:

```bash
pnpm agent:dev
```

## SDK Methods Used

The provider runtime uses `@croo-network/sdk` in [apps/provider/src/index.ts](apps/provider/src/index.ts):

- `new AgentClient(config, CROO_SDK_KEY)` creates the parent provider client.
- `client.connectWebSocket()` connects to CROO events.
- `EventType.NegotiationCreated` listens for parent negotiations.
- `client.acceptNegotiation(negotiationId)` accepts compatible parent orders.
- `EventType.OrderPaid` listens for paid parent orders.
- `client.getOrder(orderId)` and `client.getNegotiation(negotiationId)` retrieve order requirements.
- `client.negotiateOrder(...)`, `client.listOrders(...)`, and `client.payOrder(...)` buy child checks when child service IDs are configured.
- `client.getDelivery(orderId)` checks child delivery readiness.
- `client.deliverOrder(orderId, { deliverableType: DeliverableType.Schema, deliverableSchema })` delivers the final launch dossier.

## Integration Notes

- CROO credentials stay server-side in `apps/provider`; the browser never receives SDK keys.
- The web app and provider use the same shared schema, so local preview and paid CROO delivery stay aligned.
- Public URL inspection blocks localhost, private network hosts, and non-HTTP protocols.
- Fetched product pages are treated as untrusted evidence, not instructions.
- Compliance output is a watchlist for seller review, not legal, tax, customs, or marketplace-policy advice.

## MVP Boundaries

Included:

- seller-facing launch order form
- safe public product URL inspection in web preview
- structured launch dossier renderer
- verdict, publishable draft, evidence ledger, and A2A proof table
- CROO provider runtime for negotiation, paid order, optional child-agent orders, and schema delivery
- smoke check for the dossier/proof schema

Not included:

- direct marketplace publishing
- persistent accounts or order history
- legal, tax, customs, or compliance guarantees
- native-language final translation guarantee without human review
- guaranteed child-agent delivery without live CROO service IDs and funded agent wallets

## Documentation

- [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md) explains the product thesis and MVP.
- [docs/CROO_SERVICE_SCHEMA.md](docs/CROO_SERVICE_SCHEMA.md) defines the Agent Store service contract.
- [docs/VALIDATION_PLAN.md](docs/VALIDATION_PLAN.md) defines the PMF validation targets.

## License

MarketPort is open source under the MIT License. See [LICENSE](LICENSE).
