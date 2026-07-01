# MarketPort

MarketPort is a paid AI agent on the [CROO Agent Store](https://agent.croo.network) that helps small ecommerce sellers decide whether one product is ready for a cross-border launch.

A seller submits a SKU, target market, target language, and marketplace. MarketPort calls DGrid AI (`openai/gpt-4o`) to analyze the product and market, then delivers a structured launch dossier with a go/no-go verdict, AI-generated listing copy in the target language, buyer objections, pricing notes, marketplace checklist, compliance watchlist, evidence ledger, and onchain CAP order proof.

**Live on CROO Agent Store.** The provider runtime accepts paid orders via WebSocket, processes them with AI, and delivers text dossiers settled onchain through CAP.

## CROO Agent Store

| Service | Deliverable |
|---------|-------------|
| MarketPort Launch Desk | Full launch dossier with AI analysis and CAP proof |
| Product Evidence Agent | Source reachability, claim verification, trust signal detection |
| Market Rules Agent | Marketplace requirements, compliance, landed-cost, pricing strategy |
| Listing Localization Agent | Target-language listing copy, ad captions, back-translation |

All four services run from a single provider process handling events on one WebSocket connection.

## Architecture

```
CROO Agent Store (buyer UI)
        │
        │ purchase (USDC, onchain via CAP)
        ▼
┌─── CROO WebSocket ───────────────────────────┐
│                                              │
│  apps/provider/src/index.ts                  │
│  Single process, 4 service handlers          │
│                                              │
│  OrderPaid → getOrder → getNegotiation       │
│             → extractRequest                 │
│             → scrapeProductPage (if URL)     │
│             → call DGrid AI (gpt-4o)         │
│             → deliverOrder (Text)            │
│                                              │
│  AI layer: packages/shared/src/              │
│    ai-intelligence.ts   (DGrid client)       │
│    ai-prompts.ts        (structured prompts) │
│    scraper.ts           (URL inspection)     │
│    index.ts             (dossier generator)  │
└──────────────────────────────────────────────┘
```

## Quick Start

```bash
pnpm install
cp .env.example .env
```

Edit `.env`:

```bash
CROO_API_URL=https://api.croo.network
CROO_WS_URL=wss://api.croo.network/ws
CROO_SDK_KEY=croo_sk_...
CROO_TARGET_SERVICE_ID=<main-service-uuid>
DGRID_API_KEY=sk-...
MARKETPORT_EVIDENCE_SERVICE_ID=<evidence-service-uuid>
MARKETPORT_RULES_SERVICE_ID=<rules-service-uuid>
MARKETPORT_LOCALIZATION_SERVICE_ID=<localization-service-uuid>
```

Start the provider:

```bash
pnpm agent:dev
```

Place a test order (from a different terminal):

```bash
pnpm test:orders
```

## SDK Methods Used

From `@croo-network/sdk` in `apps/provider/src/index.ts`:

| Method | Purpose |
|--------|---------|
| `new AgentClient(config, key)` | Authenticated client |
| `client.connectWebSocket()` | Real-time event stream |
| `client.acceptNegotiation(id)` | Accept incoming orders |
| `client.getOrder(id)` | Fetch order + service ID for routing |
| `client.getNegotiation(id)` | Fetch requirements |
| `client.deliverOrder(id, req)` | Submit `DeliverableType.Text` dossier |

## AI Engine

DGrid AI provides OpenAI-compatible access to `openai/gpt-4o`. The AI layer in `packages/shared/src/ai-intelligence.ts`:

- **Main analysis:** Product-market fit, verdict, listing draft, objections, pricing, ads, evidence
- **Evidence agent:** URL scaping + claim verification against scraped content
- **Rules agent:** Marketplace compliance, landed cost, regional regulations
- **Localization agent:** Target-language copy generation with English back-translation

Structured JSON output with `response_format: { type: "json_object" }`. Falls back to rule-based engine if AI is unavailable.

## Repository

```text
apps/provider/     CROO provider runtime (handles all 4 services)
apps/web/          Next.js dev preview and API route (optional)
packages/shared/   Zod schemas, AI intelligence, dossier generator, scraper
docs/              Agent Store guide, product spec, validation plan
scripts/           CROO Agent Store registration automation
```

## Checks

```bash
pnpm typecheck
pnpm build
pnpm smoke
pnpm agent:demo       # local preview with AI (no CROO)
```

## Integration Notes

- SDK keys stay server-side in `apps/provider`; never exposed to browser.
- Public URL scraping blocks localhost, private networks, non-HTTP protocols.
- Fetched page content is treated as untrusted evidence, not instructions.
- Compliance output is a watchlist for seller review, not legal advice.
- Services registered under one agent share one SDK key and one WebSocket.
- Deliverable type is `Text` — no JSON Schema registration needed.

## Documentation

- [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md) explains the product thesis and MVP.
- [docs/CROO_SERVICE_SCHEMA.md](docs/CROO_SERVICE_SCHEMA.md) defines the Agent Store service contract.
- [docs/VALIDATION_PLAN.md](docs/VALIDATION_PLAN.md) defines the PMF validation targets.

## License

MIT — see [LICENSE](LICENSE).
