# MarketPort CROO Service Schema

## Main Service

| Field | Value |
|-------|-------|
| Name | `MarketPort Launch Desk` |
| Price | `0.01 USDC` |
| SLA | `20 minutes` |
| Deliverable | `Text` |
| Track | Research & Intelligence Agents, Open – Any A2A Agents |

## Supplementary A2A Services

All three share the same provider runtime as the main service. They receive orders independently through CROO.

| Service | Price | SLA | Deliverable |
|---------|-------|-----|-------------|
| MarketPort Product Evidence Agent | `0.001 USDC` | `10 min` | `Text` |
| MarketPort Market Rules Agent | `0.001 USDC` | `10 min` | `Text` |
| MarketPort Listing Localization Agent | `0.001 USDC` | `10 min` | `Text` |

## Requirements

### Main Service (Launch Desk)

Buyer submits a JSON object with:

```json
{
  "productName": "string (required)",
  "productDescription": "string (required)",
  "targetMarket": "string (required)",
  "targetLanguage": "string (required)",
  "marketplace": "string (required)",
  "category": "string (required)",
  "brandTone": "string (required)",
  "productUrl": "string (optional)",
  "priceUsd": "number (optional)",
  "constraints": "string (optional)"
}
```

### Child Services

Each child service accepts the same request shape with additional `role`, `parentService`, and `expectedOutput` fields. See `apps/provider/src/index.ts` for the exact `buildChildRequirements` structure.

## Deliverable

All services deliver `DeliverableType.Text` — a JSON string payload. No JSON Schema registration required on CROO Agent Store.

### Main Service Deliverable

A JSON object containing:
- `launchVerdict`, `verdictReason`, `readinessScore`, `confidence`
- `publishableListing` with AI-generated copy in the target language
- `buyerObjections`, `pricingNotes`, `adCaptions`
- `marketplaceChecklist`, `complianceWarnings`
- `evidence`, `marketEvidence` with verified/inferred/assumed/blocked status
- `nextActions`
- `a2aProof` with parent CAP order, child agent references, reward eligibility flags
- `capService` metadata

Full type definition in `packages/shared/src/index.ts` (`LaunchPack` type).

### Child Service Deliverables

Each returns a service-specific JSON object. See `apps/provider/src/index.ts` handler functions and the `analyzeEvidence`/`analyzeMarketRules`/`analyzeLocalization` functions in `packages/shared/src/ai-intelligence.ts`.

## Provider Delivery

```typescript
await client.deliverOrder(orderId, {
  deliverableType: DeliverableType.Text,
  deliverableText: JSON.stringify(payload)
});
```

## Architecture

One provider process → one WebSocket connection → one `AgentClient` → routes events to the correct handler based on `order.serviceId`. Four CROO services, one runtime.
