# CROO Service Schema

## Service

Name: `Cross-Border Listing Pack`

Price: `3 USDC`

SLA: `20 minutes`

Deliverable: `Schema`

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

- `readinessScore`
- `confidence`
- `headline`
- `positioning`
- `localizedListing`
- `buyerObjections`
- `pricingNotes`
- `adCaptions`
- `marketplaceChecklist`
- `complianceWarnings`
- `evidence`
- `nextActions`
- `capService`
