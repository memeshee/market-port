# MarketPort Product Spec

## Product Thesis

Small ecommerce sellers need a low-cost way to decide whether one SKU is ready for one new country, language, and marketplace. MarketPort sells that decision as a paid AI agent on CROO Agent Store: one SKU in, one evidence-backed launch dossier out, settled onchain via CAP.

## Core User

Small ecommerce sellers, creator brands, and micro-exporters with 1 to 50 SKUs who already sell online and want to test a product in a new market without hiring an agency first.

## Job To Be Done

When I want to test one product in a new market, help me decide whether to launch, what to fix first, and what listing copy and proof I should use.

## User Journey

1. Seller finds `MarketPort Launch Desk` on CROO Agent Store.
2. Seller submits SKU details, target market, target language, and marketplace as requirements.
3. Seller pays in USDC on Base through CROO.
4. MarketPort provider accepts the order via WebSocket.
5. DGrid AI analyzes the product, market fit, compliance, localization needs.
6. Provider delivers a structured text dossier with verdict, AI-generated copy, evidence, and CAP proof.
7. Seller receives the dossier and decides: publish, fix, or reject.

## Agent Architecture

One Node.js process runs all four CROO services via a single WebSocket connection. Service routing uses `order.serviceId`. AI analysis uses DGrid (`openai/gpt-4o`). Falls back to rule-based scoring if AI is unavailable.

## Differentiation

- Buyable on CROO Agent Store with real onchain settlement.
- AI-generated listing copy in target language with back-translation.
- Evidence ledger separates verified facts from assumptions.
- A2A composability: three supplementary verification agents also registered.
- Not a chatbot wrapper — bounded service producing a structured decision dossier.

## MVP Scope

- Four CROO services: one main + three supplementary verification agents.
- DGrid AI integration for product-market analysis and localization.
- URL product page scraping with content extraction.
- CROO SDK event lifecycle: negotiate, pay, deliver.
- Text deliverables (no JSON Schema registration burden).
- Demo mode for local preview without CROO.

## Non-Goals

- Direct marketplace publishing.
- Legal, tax, customs, or marketplace-policy guarantees.
- Native-language final translation without human review.
- Persistent seller accounts or order history.

## Validation Metrics

- Real paid orders on CROO Agent Store.
- onchain transaction hashes for payment and delivery.
- Seller-reported listing revision, launch, or rejection based on dossier.
- Unique buyer wallets.

## Security

- SDK keys server-side only.
- URL scraping blocks private/local network targets.
- Fetched page content is untrusted evidence.
- Compliance output labeled as watchlist, not legal advice.
