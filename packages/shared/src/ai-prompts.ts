import type { LaunchPackRequest } from "./index.js";
import type { ScrapedPage } from "./scraper.js";

const SYSTEM_PROMPT = `You are MarketPort, a cross-border ecommerce launch analyst. Your job is to evaluate one product SKU for one target market and produce a structured launch dossier. You analyze product descriptions, scraped page content, seller constraints, and market context to produce specific, actionable output.

## Rules
- Be specific to this product and market. Never use generic filler.
- Base your analysis on the seller's actual product description, the scraped page content, and the target market context.
- Identify real risks and gaps. Do not sugarcoat.
- If scraped page content is available, cross-reference seller claims against what is actually on the page.
- Generate output in the target language when it is not English, with English back-translation.
- Format all output as valid JSON matching the specified schema exactly.`;

export function buildSystemPrompt(): string {
  return SYSTEM_PROMPT;
}

export function buildUserPrompt(request: LaunchPackRequest, scrapedPage?: ScrapedPage): string {
  const sections: string[] = [];

  sections.push("## Seller Input");
  sections.push(`Product: ${request.productName}`);
  sections.push(`Description: ${request.productDescription}`);
  sections.push(`Target Market: ${request.targetMarket}`);
  sections.push(`Target Language: ${request.targetLanguage}`);
  sections.push(`Marketplace: ${request.marketplace}`);
  sections.push(`Category: ${request.category}`);
  sections.push(`Brand Tone: ${request.brandTone}`);
  if (request.priceUsd) sections.push(`Price: $${request.priceUsd}`);
  if (request.constraints) sections.push(`Constraints: ${request.constraints}`);
  if (request.productUrl) sections.push(`Product URL: ${request.productUrl}`);

  if (scrapedPage?.reachable) {
    sections.push("\n## Scraped Page Content");
    if (scrapedPage.title) sections.push(`Page Title: ${scrapedPage.title}`);
    if (scrapedPage.description) sections.push(`Page Meta Description: ${scrapedPage.description}`);
    if (scrapedPage.bodyText) sections.push(`Page Body Text: ${scrapedPage.bodyText.slice(0, 4000)}`);
    if (scrapedPage.imageCount > 0) sections.push(`Image Count: ${scrapedPage.imageCount}`);
    if (scrapedPage.priceHints.length > 0) sections.push(`Price Hints Found: ${scrapedPage.priceHints.join(", ")}`);
    if (scrapedPage.claimPhrases.length > 0) sections.push(`Claims Detected: ${scrapedPage.claimPhrases.join(" | ")}`);
    if (scrapedPage.trustSignals.length > 0) sections.push(`Trust Signals: ${scrapedPage.trustSignals.join(", ")}`);
  } else if (scrapedPage) {
    sections.push(`\n## Scraped Page: UNREACHABLE (${scrapedPage.blockedReason ?? "unknown"})`);
  } else {
    sections.push("\n## Scraped Page: Not available (no URL provided)");
  }

  sections.push("\n## Task");
  sections.push("Analyze this product for launch in " + request.targetMarket + " via " + request.marketplace + ".");
  sections.push("Return a JSON object with the following fields:");

  sections.push(`
{
  "launchVerdict": "ready" | "fix_first" | "reject_market",
  "verdictReason": "Concise, product-specific reason for the verdict (2-3 sentences)",
  "confidence": "low" | "medium" | "high",
  "headline": "One-line dossier headline",
  "positioning": "2-3 sentence market positioning strategy specific to this product in this market",
  "publishableListing": {
    "title": "Listing title for the target marketplace",
    "subtitle": "One-line subtitle with key selling point",
    "description": "2-3 sentence product description for the listing",
    "bullets": ["5 bullet points highlighting features, proof, and purchase confidence"],
    "searchKeywords": ["8-12 search keywords for the target market"],
    "adHook": "One attention-grabbing ad hook sentence",
    "backTranslation": "English back-translation of the listing if target language is not English, otherwise empty string",
    "reviewRequired": ["Items requiring native-speaker or compliance review before publication"]
  },
  "localizedListing": {
    "title": "Same as publishableListing.title",
    "subtitle": "Same as publishableListing.subtitle",
    "description": "Same as publishableListing.description",
    "bullets": ["Same as publishableListing.bullets"],
    "searchKeywords": ["Same as publishableListing.searchKeywords"]
  },
  "buyerObjections": ["5 specific buyer objections this product will face in this market, with guidance on how to address each"],
  "pricingNotes": ["4 specific pricing, landed-cost, discount, and offer strategy notes"],
  "adCaptions": [
    { "channel": "TikTok / Reels", "text": "Short-form video ad caption" },
    { "channel": "Search ad", "text": "Search ad copy" },
    { "channel": "Marketplace intro", "text": "Marketplace product introduction" }
  ],
  "marketEvidence": [
    { "status": "verified|inference|assumption|blocked", "label": "Short label", "detail": "Detailed evidence description" }
  ],
  "nextActions": ["3-5 concrete next steps the seller should take before launching"]
}`);

  return sections.join("\n");
}

export function buildEvidencePrompt(request: LaunchPackRequest, scrapedPage?: ScrapedPage): string {
  const sections: string[] = [];

  sections.push("You are a Product Evidence Analyst. Verify the seller's product claims against the scraped page content and available evidence.");
  sections.push("\n## Seller Claims");
  sections.push(`Product: ${request.productName}`);
  sections.push(`Description: ${request.productDescription}`);
  if (request.productUrl) sections.push(`URL: ${request.productUrl}`);

  if (scrapedPage?.reachable) {
    sections.push("\n## Page Evidence");
    if (scrapedPage.title) sections.push(`Title: ${scrapedPage.title}`);
    if (scrapedPage.description) sections.push(`Meta: ${scrapedPage.description}`);
    sections.push(`Body: ${scrapedPage.bodyText.slice(0, 3000)}`);
    if (scrapedPage.claimPhrases.length > 0) sections.push(`Claims on page: ${scrapedPage.claimPhrases.join(" | ")}`);
    if (scrapedPage.trustSignals.length > 0) sections.push(`Trust signals: ${scrapedPage.trustSignals.join(", ")}`);
  }

  sections.push("\nReturn JSON:");
  sections.push(`{
  "sourceReachable": boolean,
  "urlBlockedReason": "string or empty",
  "claims": [
    { "claim": "string", "status": "verified|contradicted|unverifiable", "evidence": "string" }
  ],
  "trustSignals": ["string"],
  "evidence": [
    { "status": "verified|inference|assumption|blocked", "label": "string", "detail": "string" }
  ],
  "summary": "2-3 sentence summary of findings"
}`);

  return sections.join("\n");
}

export function buildRulesPrompt(request: LaunchPackRequest): string {
  const sections: string[] = [];

  sections.push("You are a Market Rules and Compliance Analyst. Review this SKU for a specific target market and marketplace.");
  sections.push(`Market: ${request.targetMarket}`);
  sections.push(`Marketplace: ${request.marketplace}`);
  sections.push(`Product: ${request.productName} (${request.category})`);
  sections.push(`Price: $${request.priceUsd ?? "unspecified"}`);
  if (request.constraints) sections.push(`Constraints: ${request.constraints}`);

  sections.push("\nReturn JSON:");
  sections.push(`{
  "marketplaceChecklist": [
    { "priority": "launch_blocker|recommended|nice_to_have", "label": "string", "detail": "string" }
  ],
  "complianceWarnings": [
    { "severity": "watch|action", "item": "string", "rationale": "string" }
  ],
  "pricingNotes": ["4 specific pricing and landed-cost strategy notes"],
  "landedCostSummary": "Summary of estimated landed cost considerations",
  "evidence": [
    { "status": "verified|inference|assumption|blocked", "label": "string", "detail": "string" }
  ],
  "summary": "Overall market readiness assessment"
}`);

  return sections.join("\n");
}

export function buildLocalizationPrompt(request: LaunchPackRequest): string {
  const sections: string[] = [];

  sections.push("You are a Listing Localization Specialist. Create target-language listing content for one SKU.");
  sections.push(`Product: ${request.productName}`);
  sections.push(`Description: ${request.productDescription}`);
  sections.push(`Target Market: ${request.targetMarket}`);
  sections.push(`Target Language: ${request.targetLanguage}`);
  sections.push(`Brand Tone: ${request.brandTone}`);
  sections.push(`Marketplace: ${request.marketplace}`);
  sections.push(`Category: ${request.category}`);

  sections.push(`\nIMPORTANT: Generate the listing in ${request.targetLanguage}. Then provide an English back-translation.`);

  sections.push("\nReturn JSON:");
  sections.push(`{
  "listing": {
    "title": "Listing title in target language",
    "subtitle": "One-line subtitle in target language",
    "description": "Full product description in target language",
    "bullets": ["5 bullets in target language"],
    "searchKeywords": ["8-12 keywords in target language"]
  },
  "adCaptions": [
    { "channel": "TikTok / Reels", "text": "Ad caption in target language" },
    { "channel": "Search ad", "text": "Search ad in target language" },
    { "channel": "Marketplace intro", "text": "Marketplace intro in target language" }
  ],
  "backTranslation": "Complete English back-translation of the full listing",
  "reviewNotes": ["Items that need native-speaker review"],
  "summary": "Localization assessment summary"
}`);

  return sections.join("\n");
}
