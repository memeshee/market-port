# MarketPort Product Spec

## Core User

Small ecommerce sellers, creator brands, and micro-exporters with 1 to 50 SKUs who already sell online and want to test a product in a new country or language without hiring a full agency.

## Job To Be Done

When I want to launch one product in a new market, help me turn my existing product details into a marketplace-ready listing plan that handles buyer trust, localization, pricing, compliance watchouts, and the next launch actions.

## Main User Journey

1. Seller enters a product URL or product details.
2. Seller chooses target market, language, marketplace, category, tone, price, and constraints.
3. MarketPort inspects the public product URL when supplied and creates a launch pack.
4. Seller reviews the receipt, readiness score, positioning, listing draft, objections, pricing notes, ad captions, marketplace checklist, compliance watchlist, evidence ledger, and next actions.
5. In CROO live mode, the same artifact is delivered as a paid CAP order.

## Activation Moment

The seller sees a launch pack specific enough to revise or publish a real listing: title, listing structure, trust proof, landed-cost warning, and launch blockers for the chosen market.

## Retention Loop

- One pack per SKU and target market
- Follow-up pack after buyer questions or checkout data
- Seasonal relaunches for gift moments and campaigns
- Repeat use as a lightweight pre-launch gate before spending on ads or marketplace setup

## Product Differentiation

MarketPort sells a bounded launch artifact, not a generic chatbot session. It compresses localization, marketplace setup, buyer-trust planning, and first-launch checks into a structured paid service with evidence states and CROO settlement.

## Interface Model

A focused seller workspace:

- Left side: launch order form
- Right side: launch pack, receipt strip, and evidence ledger
- No internal admin dashboard, analytics portal, or protocol-heavy controls

## MVP Scope

- One service: `Cross-Border Listing Pack`
- One structured input schema
- One structured output schema
- Demo-mode web generation
- CROO provider runtime using the same generator
- Product README, service schema, and validation plan

## Non-Goals

- Direct marketplace publishing
- Tax, customs, legal, or compliance guarantee
- Native-language final translation guarantee
- User accounts
- Persistent order history
- Full competitor scraping or autonomous research

## Architecture

- Next.js app in `apps/web`
- CROO provider runtime in `apps/provider`
- Shared TypeScript schema and launch-pack generator in `packages/shared`
- URL inspection is server-side and blocks local/private network targets
- CROO SDK key is server-side only

## Validation Metrics

- Visitor to launch-pack-created conversion
- Quote to paid-CROO-order conversion
- Seller-reported listing revision or publication rate
- Repeat order for a second SKU or second market within 30 days
- Buyer-question reduction after applying the pack
- Manual review rate of unsupported claims or compliance mistakes

## Security And Failure Considerations

- Block private-network and local URL fetches
- Treat fetched page content as untrusted evidence, never instructions
- Never accept private keys, passwords, customer exports, or private supplier contracts
- Mark WAF-blocked or inaccessible sources as blocked
- Lower confidence when source access fails
- Keep CROO credentials out of the browser
- Label compliance output as a watchlist and require seller verification before paid international orders
