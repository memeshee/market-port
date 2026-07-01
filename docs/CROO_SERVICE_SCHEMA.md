# CROO Service Schema

## Main Service

Name: `MarketPort Launch Desk`

Price: `0.01 USDC`

SLA: `20 minutes`

Deliverable: `Schema`

Track fit: `Research & Intelligence Agents` and `Open - Any A2A Agents`

## Optional A2A Service Roles

MarketPort can call these additional CROO services when their service IDs are configured:

| Role | Env var | Expected output |
| --- | --- | --- |
| Product Evidence Agent | `MARKETPORT_EVIDENCE_SERVICE_ID` | source reachability, claim checks, visible proof, blocked claims |
| Market Rules Agent | `MARKETPORT_RULES_SERVICE_ID` | marketplace, compliance, landed-cost, returns, launch-blocker checks |
| Listing Localization Agent | `MARKETPORT_LOCALIZATION_SERVICE_ID` | target-language copy, English back-translation, review notes |

## Requirements Schema

```json
{
  "type": "object",
  "required": [
    "productName",
    "productDescription",
    "targetMarket",
    "targetLanguage",
    "marketplace",
    "category",
    "brandTone"
  ],
  "properties": {
    "productUrl": {
      "type": "string",
      "format": "url",
      "description": "Optional public product, storefront, or marketplace URL."
    },
    "productName": {
      "type": "string",
      "description": "Product name or SKU label."
    },
    "productDescription": {
      "type": "string",
      "description": "Materials, buyer, use case, proof, packaging, fulfillment, and constraints."
    },
    "targetMarket": {
      "type": "string",
      "description": "Country or region for the launch."
    },
    "targetLanguage": {
      "type": "string",
      "description": "Language expected on the listing and support path."
    },
    "marketplace": {
      "type": "string",
      "description": "Marketplace or storefront such as Shopify, Amazon, Etsy, or TikTok Shop."
    },
    "category": {
      "type": "string",
      "description": "Product category."
    },
    "brandTone": {
      "type": "string",
      "description": "Selling tone such as premium practical, playful, minimalist, technical, or giftable."
    },
    "priceUsd": {
      "type": "number",
      "description": "Optional current item price in USD."
    },
    "constraints": {
      "type": "string",
      "description": "Optional claims to avoid, fulfillment limits, proof requirements, support constraints, or compliance concerns."
    }
  }
}
```

## Deliverable Schema

The provider returns the `LaunchPack` object from `packages/shared/src/index.ts`, including:

- `launchVerdict`
- `verdictReason`
- `readinessScore`
- `confidence`
- `publishableListing`
- `buyerObjections`
- `pricingNotes`
- `adCaptions`
- `marketplaceChecklist`
- `complianceWarnings`
- `marketEvidence`
- `nextActions`
- `capService`
- `capOrder`
- `a2aProof`

## Provider Delivery Contract

The provider uses the SDK schema deliverable shape:

```ts
await client.deliverOrder(orderId, {
  deliverableType: DeliverableType.Schema,
  deliverableSchema: JSON.stringify(launchPack)
});
```

Do not use the older snake_case shape `{ deliverable_type, data }`; it does not match the installed CROO SDK contract.
