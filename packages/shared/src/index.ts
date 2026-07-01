import { z } from "zod";

export { type ScrapedPage, scrapeProductPage } from "./scraper.js";
export { type AILaunchAnalysis, analyzeLaunch, analyzeEvidence, analyzeMarketRules, analyzeLocalization } from "./ai-intelligence.js";
import { analyzeLaunch } from "./ai-intelligence.js";
import type { ScrapedPage } from "./scraper.js";

export const launchPackRequestSchema = z.object({
  productUrl: z.string().url("Enter a valid public product URL.").optional().or(z.literal("")),
  productName: z.string().min(2, "Name the product.").max(120),
  productDescription: z.string().min(30, "Describe the product, buyer, materials, use case, and proof.").max(2200),
  targetMarket: z.string().min(2, "Choose a target market.").max(80),
  targetLanguage: z.string().min(2, "Choose a target language.").max(80),
  marketplace: z.string().min(2, "Choose a marketplace or storefront.").max(80),
  category: z.string().min(2, "Choose a product category.").max(80),
  brandTone: z.string().min(2, "Describe the selling tone.").max(80),
  priceUsd: z.preprocess(
    (value) => (value === "" || value === null ? undefined : value),
    z.coerce.number().min(0).max(100_000).optional()
  ),
  constraints: z.string().max(1000).optional().or(z.literal(""))
});

export type LaunchPackRequest = z.infer<typeof launchPackRequestSchema>;

export type EvidenceStatus = "verified" | "inference" | "assumption" | "blocked";

export type EvidenceItem = {
  status: EvidenceStatus;
  label: string;
  detail: string;
  sourceUrl?: string;
};

export type LocalizedListing = {
  title: string;
  subtitle: string;
  description: string;
  bullets: string[];
  searchKeywords: string[];
};

export type PublishableListing = LocalizedListing & {
  adHook: string;
  backTranslation: string;
  reviewRequired: string[];
};

export type ChecklistPriority = "launch_blocker" | "recommended" | "nice_to_have";

export type MarketplaceChecklistItem = {
  priority: ChecklistPriority;
  label: string;
  detail: string;
};

export type ComplianceWarning = {
  severity: "watch" | "action";
  item: string;
  rationale: string;
};

export type AdCaption = {
  channel: string;
  text: string;
};

export type LaunchVerdict = "ready" | "fix_first" | "reject_market";

export type A2AAgentRole = "product_evidence" | "market_rules" | "listing_localization";

export type A2AAgentTarget = {
  role: A2AAgentRole;
  serviceName: string;
  envVar: string;
  summary: string;
};

export type A2AChildOrderStatus = "planned" | "simulated" | "negotiated" | "paid" | "delivered" | "failed";

export type A2AChildOrderProof = {
  role: A2AAgentRole;
  serviceName: string;
  status: A2AChildOrderStatus;
  evidenceStatus: EvidenceStatus;
  summary: string;
  price?: string;
  serviceId?: string;
  negotiationId?: string;
  orderId?: string;
  paymentTxHash?: string;
  deliveryTxHash?: string;
  deliverableType?: "schema" | "text";
  error?: string;
};

export type CapOrderProof = {
  status: string;
  orderId?: string;
  negotiationId?: string;
  chainOrderId?: string;
  price?: string;
  paymentToken?: string;
  createTxHash?: string;
  payTxHash?: string;
  deliverTxHash?: string;
};

export type A2AProof = {
  mode: "preview" | "demo" | "live";
  summary: string;
  requiredCounterparties: number;
  realCounterpartyCount: number;
  realOrderCount: number;
  rewardEligibilityFlags: string[];
  childOrders: A2AChildOrderProof[];
  parentOrder?: CapOrderProof;
};

export type LaunchPack = {
  id: string;
  createdAt: string;
  productUrl: string;
  productName: string;
  targetMarket: string;
  targetLanguage: string;
  marketplace: string;
  readinessScore: number;
  confidence: "low" | "medium" | "high";
  launchVerdict: LaunchVerdict;
  verdictReason: string;
  headline: string;
  positioning: string;
  localizedListing: LocalizedListing;
  publishableListing: PublishableListing;
  buyerObjections: string[];
  pricingNotes: string[];
  adCaptions: AdCaption[];
  marketplaceChecklist: MarketplaceChecklistItem[];
  complianceWarnings: ComplianceWarning[];
  evidence: EvidenceItem[];
  marketEvidence: EvidenceItem[];
  nextActions: string[];
  a2aProof: A2AProof;
  capOrder?: CapOrderProof;
  capService: {
    serviceName: string;
    priceUsd: number;
    slaMinutes: number;
    deliverableType: "text" | "schema";
    currency: "USDC";
    network: "Base";
    childAgentBudgetUsd: number;
  };
};

type UrlInspection = {
  title?: string;
  description?: string;
  reachable: boolean;
  blockedReason?: string;
};

type BuildLaunchPackOptions = {
  urlInspection?: UrlInspection;
  now?: Date;
  a2aProof?: A2AProof;
  capOrder?: CapOrderProof;
};

type NormalizedRequest = {
  productUrl: string;
  productName: string;
  productDescription: string;
  targetMarket: string;
  targetLanguage: string;
  marketplace: string;
  category: string;
  brandTone: string;
  priceUsd: number | undefined;
  constraints: string;
};

type MarketProfile = {
  deliveryExpectation: string;
  trustSignals: string[];
  compliance: ComplianceWarning[];
};

export const MARKETPORT_A2A_TARGETS: A2AAgentTarget[] = [
  {
    role: "product_evidence",
    serviceName: "Product Evidence Agent",
    envVar: "MARKETPORT_EVIDENCE_SERVICE_ID",
    summary: "Checks URL reachability, seller claims, and visible proof signals."
  },
  {
    role: "market_rules",
    serviceName: "Market Rules Agent",
    envVar: "MARKETPORT_RULES_SERVICE_ID",
    summary: "Reviews target-market, marketplace, landed-cost, return, and compliance watchouts."
  },
  {
    role: "listing_localization",
    serviceName: "Listing Localization Agent",
    envVar: "MARKETPORT_LOCALIZATION_SERVICE_ID",
    summary: "Creates target-language listing copy, ad hooks, and English back-translation."
  }
];

export const A2A_CHILD_PRICE: Record<string, string> = {
  product_evidence: "0.001 USDC",
  market_rules: "0.001 USDC",
  listing_localization: "0.001 USDC"
};

const regulatedCategoryTerms = ["beauty", "cosmetic", "food", "supplement", "health", "electronic", "toy", "baby"];

const marketplaceRules: Record<string, MarketplaceChecklistItem[]> = {
  amazon: [
    {
      priority: "launch_blocker",
      label: "Main image",
      detail: "Prepare a clean white-background main image and marketplace-safe gallery shots."
    },
    {
      priority: "recommended",
      label: "Search terms",
      detail: "Keep backend keywords specific and avoid repeating the exact title."
    }
  ],
  shopify: [
    {
      priority: "launch_blocker",
      label: "Shipping promise",
      detail: "Show landed shipping cost, return window, duties responsibility, and support language before checkout."
    },
    {
      priority: "recommended",
      label: "Landing page proof",
      detail: "Add review snippets, creator usage photos, or material/process proof near the buy button."
    }
  ],
  etsy: [
    {
      priority: "launch_blocker",
      label: "Variation clarity",
      detail: "Make size, color, personalization, processing time, and handmade/manufactured status explicit."
    },
    {
      priority: "recommended",
      label: "Occasion tags",
      detail: "Use purchase-intent tags tied to gift moments, recipient, material, and style."
    }
  ],
  tiktok: [
    {
      priority: "launch_blocker",
      label: "Creator hook",
      detail: "Prepare one short demo angle that shows the product solving the problem in the first three seconds."
    },
    {
      priority: "recommended",
      label: "Fulfillment confidence",
      detail: "Avoid launch until inventory, delivery time, and return handling can survive a demand spike."
    }
  ]
};

export function buildLaunchPack(input: LaunchPackRequest, options: BuildLaunchPackOptions = {}): LaunchPack {
  const now = options.now ?? new Date();
  const normalized = normalizeRequest(input);
  const marketProfile = profileMarket(normalized.targetMarket);
  const productTraits = extractProductTraits(normalized);
  const evidence = buildEvidence(normalized, options.urlInspection);
  const readinessScore = scoreReadiness(normalized, options.urlInspection);
  const confidence = scoreConfidence(normalized, options.urlInspection);
  const localizedListing = buildLocalizedListing(normalized, productTraits, marketProfile);
  const publishableListing = buildPublishableListing(normalized, localizedListing, productTraits, marketProfile);
  const complianceWarnings = buildComplianceWarnings(normalized, marketProfile);
  const launchVerdict = scoreLaunchVerdict(readinessScore, confidence, complianceWarnings, options.urlInspection);
  const capOrder = options.capOrder;
  const a2aProof = options.a2aProof ?? buildPreviewA2AProof("preview", capOrder);

  return {
    id: `pack_${now.getTime().toString(36)}`,
    createdAt: now.toISOString(),
    productUrl: normalized.productUrl,
    productName: normalized.productName,
    targetMarket: normalized.targetMarket,
    targetLanguage: normalized.targetLanguage,
    marketplace: normalized.marketplace,
    readinessScore,
    confidence,
    launchVerdict,
    verdictReason: buildVerdictReason(launchVerdict, confidence, complianceWarnings, options.urlInspection),
    headline: `${normalized.productName} launch dossier for ${normalized.targetMarket}`,
    positioning: buildPositioning(normalized, productTraits, marketProfile),
    localizedListing,
    publishableListing,
    buyerObjections: buildBuyerObjections(normalized, marketProfile),
    pricingNotes: buildPricingNotes(normalized, marketProfile),
    adCaptions: buildAdCaptions(normalized, publishableListing),
    marketplaceChecklist: buildMarketplaceChecklist(normalized),
    complianceWarnings,
    evidence,
    marketEvidence: evidence,
    nextActions: buildNextActions(normalized, complianceWarnings, options.urlInspection),
    a2aProof,
    ...(capOrder ? { capOrder } : {}),
    capService: {
      serviceName: "MarketPort Launch Desk",
      priceUsd: 9,
      slaMinutes: 20,
      deliverableType: "text",
      currency: "USDC",
      network: "Base",
      childAgentBudgetUsd: 6
    }
  };
}

export function buildPreviewA2AProof(mode: A2AProof["mode"] = "preview", parentOrder?: CapOrderProof): A2AProof {
  const status: A2AChildOrderStatus = mode === "demo" ? "simulated" : "planned";
  const evidenceStatus: EvidenceStatus = mode === "demo" ? "inference" : "assumption";
  const childOrders: A2AChildOrderProof[] = MARKETPORT_A2A_TARGETS.map((target) => {
    const syntheticId = `${mode}_${target.role.replaceAll("_", "-")}`;
    const base: A2AChildOrderProof = {
      role: target.role,
      serviceName: target.serviceName,
      price: A2A_CHILD_PRICE[target.role] ?? "USDC",
      status,
      evidenceStatus,
      summary: mode === "demo" ? `${target.summary} Demo proof; no live CAP counterparty was paid.` : target.summary,
      deliverableType: "text" as const
    };

    return mode === "demo"
      ? {
          ...base,
          serviceId: syntheticId,
          negotiationId: `${syntheticId}_negotiation`,
          orderId: `${syntheticId}_order`
        }
      : base;
  });

  return buildA2AProof({
    mode,
    childOrders,
    ...(parentOrder ? { parentOrder } : {}),
    summary:
      mode === "demo"
        ? "Demo mode shows the intended three-agent CAP order graph. Live judging proof requires real counterparty orders."
        : "Preview mode shows the A2A services MarketPort will buy after a paid parent order."
  });
}

export function buildA2AProof(input: {
  mode: A2AProof["mode"];
  childOrders: A2AChildOrderProof[];
  parentOrder?: CapOrderProof;
  summary: string;
}): A2AProof {
  const realChildOrders = input.childOrders.filter((order) => ["paid", "delivered"].includes(order.status));
  const realCounterpartyCount = new Set(realChildOrders.map((order) => order.serviceId).filter(Boolean)).size;
  const realOrderCount =
    realChildOrders.length + (input.parentOrder?.orderId && ["paid", "completed", "delivered"].includes(input.parentOrder.status) ? 1 : 0);
  const rewardEligibilityFlags = buildRewardEligibilityFlags(realCounterpartyCount, realOrderCount);

  return {
    mode: input.mode,
    summary: input.summary,
    requiredCounterparties: MARKETPORT_A2A_TARGETS.length,
    realCounterpartyCount,
    realOrderCount,
    rewardEligibilityFlags,
    childOrders: input.childOrders,
    ...(input.parentOrder ? { parentOrder: input.parentOrder } : {})
  };
}

export function buildCapOrderProof(input: {
  status?: string;
  orderId?: string;
  negotiationId?: string;
  chainOrderId?: string;
  price?: string;
  paymentToken?: string;
  createTxHash?: string;
  payTxHash?: string;
  deliverTxHash?: string;
}): CapOrderProof {
  const proof: CapOrderProof = { status: input.status ?? "unknown" };
  if (input.orderId) proof.orderId = input.orderId;
  if (input.negotiationId) proof.negotiationId = input.negotiationId;
  if (input.chainOrderId) proof.chainOrderId = input.chainOrderId;
  if (input.price) proof.price = input.price;
  if (input.paymentToken) proof.paymentToken = input.paymentToken;
  if (input.createTxHash) proof.createTxHash = input.createTxHash;
  if (input.payTxHash) proof.payTxHash = input.payTxHash;
  if (input.deliverTxHash) proof.deliverTxHash = input.deliverTxHash;
  return proof;
}

function normalizeRequest(input: LaunchPackRequest): NormalizedRequest {
  return {
    productUrl: (input.productUrl || "").trim(),
    productName: input.productName.trim(),
    productDescription: input.productDescription.trim(),
    targetMarket: input.targetMarket.trim(),
    targetLanguage: input.targetLanguage.trim(),
    marketplace: input.marketplace.trim(),
    category: input.category.trim(),
    brandTone: input.brandTone.trim(),
    priceUsd: input.priceUsd,
    constraints: (input.constraints || "").trim()
  };
}

function buildEvidence(input: NormalizedRequest, inspection?: UrlInspection): EvidenceItem[] {
  const items: EvidenceItem[] = [];

  if (input.productUrl) {
    items.push({
      status: inspection?.reachable ? "verified" : "blocked",
      label: "Product page",
      detail: inspection?.reachable
        ? `The submitted URL was reachable${inspection.title ? ` and identified as "${inspection.title}"` : ""}.`
        : inspection?.blockedReason ?? "The product URL could not be verified automatically.",
      sourceUrl: input.productUrl
    });
  } else {
    items.push({
      status: "assumption",
      label: "Product page",
      detail: "No public product URL was supplied, so the pack relies on seller-provided product details."
    });
  }

  items.push(
    {
      status: "verified",
      label: "Seller input",
      detail: `The seller supplied a ${input.productDescription.length}-character product description for ${input.category}.`
    },
    {
      status: "verified",
      label: "Target channel",
      detail: `${input.marketplace} listing for ${input.targetMarket} in ${input.targetLanguage}.`
    },
    {
      status: "inference",
      label: "Market fit",
      detail:
        "Positioning, objections, and checklist items are inferred from category, marketplace, market profile, and seller constraints."
    },
    {
      status: "assumption",
      label: "Native copy review",
      detail:
        "Draft copy is structured for the requested market and language, but final publication should receive native-speaker and compliance review."
    }
  );

  if (input.constraints) {
    items.push({
      status: "verified",
      label: "Seller constraints",
      detail: input.constraints
    });
  }

  return items;
}

function scoreReadiness(input: NormalizedRequest, inspection?: UrlInspection): number {
  const categoryRisk = regulatedCategoryTerms.some((term) => input.category.toLowerCase().includes(term)) ? -8 : 0;
  const descriptionScore = input.productDescription.length >= 260 ? 16 : input.productDescription.length >= 120 ? 10 : 4;
  const urlScore = input.productUrl ? (inspection?.reachable ? 10 : -6) : -3;
  const priceScore = typeof input.priceUsd === "number" && input.priceUsd > 0 ? 8 : 0;
  const constraintsScore = input.constraints.length >= 20 ? 6 : 0;
  const marketplaceScore = input.marketplace.length >= 4 ? 5 : 0;

  const raw = 50 + descriptionScore + urlScore + priceScore + constraintsScore + marketplaceScore + categoryRisk;
  const capped = inspection?.reachable === false ? Math.min(raw, 78) : raw;
  return Math.max(30, Math.min(96, capped));
}

function scoreConfidence(input: NormalizedRequest, inspection?: UrlInspection): LaunchPack["confidence"] {
  if (inspection?.reachable && input.productDescription.length >= 180 && input.constraints.length >= 12) return "high";
  if (inspection?.reachable || input.productDescription.length >= 180) return "medium";
  return "low";
}

function scoreLaunchVerdict(
  readinessScore: number,
  confidence: LaunchPack["confidence"],
  warnings: ComplianceWarning[],
  inspection?: UrlInspection
): LaunchVerdict {
  if (readinessScore < 50 || warnings.length >= 4) return "reject_market";
  if (inspection?.reachable === false || confidence !== "high" || warnings.some((warning) => warning.severity === "action")) {
    return "fix_first";
  }
  return "ready";
}

function buildVerdictReason(
  verdict: LaunchVerdict,
  confidence: LaunchPack["confidence"],
  warnings: ComplianceWarning[],
  inspection?: UrlInspection
): string {
  if (verdict === "ready") {
    return "Enough source, marketplace, and compliance signals are present to run a narrow paid market test.";
  }

  if (verdict === "reject_market") {
    return "The current evidence is too thin or risky for paid launch activity; validate product proof and market constraints first.";
  }

  if (inspection?.reachable === false) {
    return "Fix source verification before launch; MarketPort could not confirm the product page automatically.";
  }

  if (warnings.some((warning) => warning.severity === "action")) {
    return "Resolve action-level compliance and marketplace requirements before accepting international orders.";
  }

  return `Proceed only after improving confidence from ${confidence} with product-page proof, native review, and landed-cost details.`;
}

function buildLocalizedListing(
  input: NormalizedRequest,
  traits: string[],
  marketProfile: MarketProfile
): LocalizedListing {
  const coreTrait = traits[0] ?? "practical";
  const secondTrait = traits[1] ?? "giftable";
  const languageNote = input.targetLanguage.toLowerCase().includes("english")
    ? "English market draft"
    : `${input.targetLanguage} publishing draft with native review required`;

  return {
    title: `${input.productName}: ${capitalize(coreTrait)} ${input.category} for ${input.targetMarket}`,
    subtitle: `${languageNote}. ${capitalize(input.brandTone)} positioning with visible proof, delivery, and return clarity.`,
    description: [
      `${input.productName} is a ${input.brandTone} ${input.category.toLowerCase()} for buyers in ${input.targetMarket} who want ${coreTrait} utility without cross-border uncertainty.`,
      `The listing should lead with the product's ${secondTrait} proof, then show how it is used, what is included, and why it is safe to buy from abroad.`,
      `Before checkout, state ${deliveryExpectationPhrase(marketProfile)} and provide a direct support path.`
    ].join(" "),
    bullets: [
      `Built for ${input.targetMarket} buyers who need ${coreTrait} everyday use and clear purchase terms.`,
      `Proof to show: materials, dimensions, packaging, process photos, reviews, or certifications that support the claim.`,
      `Delivery promise: publish shipping range, duties responsibility, return window, and support language before checkout.`,
      `Use case: position the product for a specific moment, buyer, or gift scenario instead of broad lifestyle claims.`,
      `Trust signal: place one real photo, review, creator demo, or process artifact near the buy button.`
    ],
    searchKeywords: buildKeywords(input, traits)
  };
}

function buildPublishableListing(
  input: NormalizedRequest,
  localizedListing: LocalizedListing,
  traits: string[],
  marketProfile: MarketProfile
): PublishableListing {
  const coreTrait = traits[0] ?? "practical";
  const proofTrait = traits[1] ?? "trustworthy";
  const reviewRequired = ["Native-language copy review", "Marketplace policy review", "Landed-cost and return-policy confirmation"];

  if (!input.targetLanguage.toLowerCase().includes("english")) {
    reviewRequired.push(`${input.targetLanguage} idiom, units, and support-language review`);
  }

  return {
    ...localizedListing,
    title: `${input.productName} for ${input.targetMarket} buyers`,
    subtitle: `${capitalize(input.brandTone)} ${input.category.toLowerCase()} with clear proof, shipping, duties, and returns.`,
    description: [
      `Meet ${input.productName}, a ${input.brandTone} ${input.category.toLowerCase()} made for buyers who want ${coreTrait} quality and a low-risk cross-border purchase.`,
      `Use the page to show the product in real use, explain the ${proofTrait} details, and make the buying terms visible before checkout.`,
      `For ${input.targetMarket}, lead with ${formatList(marketProfile.trustSignals)} so the buyer can decide quickly.`
    ].join(" "),
    bullets: [
      `${capitalize(coreTrait)} everyday value for buyers in ${input.targetMarket}.`,
      `${capitalize(proofTrait)} proof through materials, process, packaging, photos, or reviews.`,
      `Transparent delivery: shipping range, duties, returns, and support path stated before checkout.`,
      `Designed for a specific use case, gift moment, or routine instead of generic marketplace copy.`,
      `Ready for one controlled test listing after source, language, and compliance checks are complete.`
    ],
    adHook: `The ${input.category.toLowerCase()} detail international buyers usually cannot verify before checkout.`,
    backTranslation: `English back-translation: ${input.productName} is positioned as a ${input.brandTone} ${input.category.toLowerCase()} for ${input.targetMarket}, with proof, delivery, duties, returns, and support made visible before checkout.`,
    reviewRequired
  };
}

function buildPositioning(input: NormalizedRequest, traits: string[], marketProfile: MarketProfile): string {
  const traitList = traits.slice(0, 3).join(", ");
  return `${input.productName} should be positioned as a ${input.brandTone} ${input.category.toLowerCase()} for buyers who want ${traitList || "clear utility"} without cross-border uncertainty. The page should make trust concrete through ${formatList(marketProfile.trustSignals)}. It should explain delivery, returns, and duties before checkout.`;
}

function buildBuyerObjections(input: NormalizedRequest, marketProfile: MarketProfile): string[] {
  return [
    `Will this arrive reliably in ${input.targetMarket}? Answer with shipping range, carrier, duties handling, and return path.`,
    "Is the product authentic and worth buying from an overseas seller? Answer with proof photos, source details, reviews, or maker/process evidence.",
    `Will the listing make sense in ${input.targetLanguage}? Use native review for title, units, idioms, sizing, and support language.`,
    "What happens if it does not fit, break, or match the photo? Put the refund and support promise beside the buy button.",
    `Does it match local expectations? Emphasize ${marketProfile.trustSignals[0] ?? "clear product proof"} instead of generic lifestyle claims.`
  ];
}

function buildPricingNotes(input: NormalizedRequest, marketProfile: MarketProfile): string[] {
  const basePrice = typeof input.priceUsd === "number" && input.priceUsd > 0 ? `$${input.priceUsd.toFixed(2)}` : "the current product price";
  return [
    `Anchor ${basePrice} against landed cost, not only item cost. Cross-border buyers compare product price plus shipping, duties, delivery time, and return risk.`,
    `If shipping is slow or expensive, bundle proof, warranty, or exclusive design detail into the offer instead of discounting first.`,
    `Test one intro offer for ${input.targetMarket}: free-shipping threshold, first-order bundle, or creator code. Track add-to-cart rate before lowering base price.`,
    `Show tax, duties, and return responsibility early; hidden charges will destroy conversion even when the headline price is attractive.`
  ];
}

function buildAdCaptions(input: NormalizedRequest, listing: PublishableListing): AdCaption[] {
  return [
    {
      channel: "TikTok / Reels",
      text: `Hook: "${listing.adHook}" Show the product in use, then cut to proof and delivery promise.`
    },
    {
      channel: "Search ad",
      text: `${listing.title}. Clear shipping, simple returns, and product proof before checkout.`
    },
    {
      channel: "Marketplace intro",
      text: `Built for ${input.targetMarket}: ${input.productName} with transparent delivery, support, and buyer-protection details.`
    }
  ];
}

function buildMarketplaceChecklist(input: NormalizedRequest): MarketplaceChecklistItem[] {
  const key = Object.keys(marketplaceRules).find((name) => input.marketplace.toLowerCase().includes(name));
  const channelRules = key ? marketplaceRules[key] ?? [] : [];

  return [
    ...channelRules,
    {
      priority: "launch_blocker",
      label: "Localized title and units",
      detail: `Review title, dimensions, materials, variants, and care instructions in ${input.targetLanguage}.`
    },
    {
      priority: "launch_blocker",
      label: "Landed-cost clarity",
      detail: `State shipping cost, duty/VAT responsibility, return window, and support language for ${input.targetMarket}.`
    },
    {
      priority: "recommended",
      label: "Proof gallery",
      detail: "Add close-up product proof, packaging, scale reference, and one real-use photo."
    },
    {
      priority: "nice_to_have",
      label: "Post-purchase message",
      detail: "Prepare an order confirmation note that repeats delivery timing and support instructions."
    }
  ];
}

function buildComplianceWarnings(input: NormalizedRequest, marketProfile: MarketProfile): ComplianceWarning[] {
  const warnings = [...marketProfile.compliance];
  const category = input.category.toLowerCase();

  if (regulatedCategoryTerms.some((term) => category.includes(term))) {
    warnings.unshift({
      severity: "action",
      item: "Category review",
      rationale: `${input.category} can trigger labeling, certification, age, safety, ingredient, or import restrictions. Verify before taking paid orders.`
    });
  }

  if (!input.targetLanguage.toLowerCase().includes("english")) {
    warnings.push({
      severity: "watch",
      item: "Native-language review",
      rationale: `Drafts should be checked by a native ${input.targetLanguage} speaker for idiom, legal claims, measurements, and support expectations.`
    });
  }

  return dedupeWarnings(warnings);
}

function buildNextActions(input: NormalizedRequest, warnings: ComplianceWarning[], inspection?: UrlInspection): string[] {
  const actions = [
    `Publish one ${input.marketplace} test listing for ${input.targetMarket} only after the A2A proof table shows source, rules, and localization checks.`,
    "Run 25 targeted clicks or one creator micro-test before expanding SKUs.",
    "Track add-to-cart rate, buyer questions, checkout drop-off, and refund/support tickets for the first seven days."
  ];

  if (input.productUrl && inspection?.reachable === false) {
    actions.unshift("Manually verify the product page because automatic URL inspection was blocked.");
  }

  if (warnings.some((warning) => warning.severity === "action")) {
    actions.unshift("Resolve launch-blocking compliance checks before accepting international orders.");
  }

  return actions;
}

function profileMarket(market: string): MarketProfile {
  const normalized = market.toLowerCase();

  if (/(uae|emirates|dubai|saudi|qatar|kuwait|gcc)/.test(normalized)) {
    return {
      deliveryExpectation: "Show duties responsibility, delivery range, Arabic support path, and premium packaging.",
      trustSignals: ["clear import cost", "premium packaging", "Arabic support", "authenticity proof"],
      compliance: [
        {
          severity: "watch",
          item: "Customs and VAT",
          rationale: "GCC buyers need a clear landed-cost promise and duty/VAT responsibility before checkout."
        }
      ]
    };
  }

  if (/(germany|france|spain|italy|netherlands|europe|eu\b|european)/.test(normalized)) {
    return {
      deliveryExpectation: "Show VAT, return address, warranty language, and product safety proof.",
      trustSignals: ["EU returns", "VAT clarity", "material certification", "warranty language"],
      compliance: [
        {
          severity: "action",
          item: "EU consumer and product rules",
          rationale: "Listings may need VAT clarity, right-of-withdrawal terms, GPSR/product-safety contact, and translated instructions."
        }
      ]
    };
  }

  if (/(united states|usa|us\b|america)/.test(normalized)) {
    return {
      deliveryExpectation: "Show fast delivery options, sales-tax handling, warranty, and claim substantiation.",
      trustSignals: ["reviews", "warranty", "fast delivery", "clear returns"],
      compliance: [
        {
          severity: "watch",
          item: "Advertising claims",
          rationale: "Avoid unsupported performance, health, origin, or eco claims in US ads and marketplace copy."
        }
      ]
    };
  }

  if (/(japan|tokyo)/.test(normalized)) {
    return {
      deliveryExpectation: "Show precise specifications, packaging condition, delivery range, and Japanese support expectations.",
      trustSignals: ["precise specs", "packaging quality", "seller responsiveness", "authentic photos"],
      compliance: [
        {
          severity: "watch",
          item: "Labeling and units",
          rationale: "Japanese buyers expect precise units, care instructions, warranty details, and support clarity."
        }
      ]
    };
  }

  return {
    deliveryExpectation: "Show shipping range, duties responsibility, return path, and support language.",
    trustSignals: ["product proof", "shipping clarity", "return policy", "support language"],
    compliance: [
      {
        severity: "watch",
        item: "Local marketplace rules",
        rationale: "Verify category, labeling, claims, duties, and consumer-protection requirements for the target market."
      }
    ]
  };
}

function extractProductTraits(input: NormalizedRequest): string[] {
  const text = `${input.productName} ${input.productDescription} ${input.category} ${input.brandTone}`.toLowerCase();
  const traits = [
    ["portable", /portable|travel|compact|lightweight|carry/],
    ["premium", /premium|luxury|crafted|artisan|signature/],
    ["durable", /durable|steel|waterproof|rugged|long-lasting/],
    ["sustainable", /recycled|organic|eco|sustainable|refillable/],
    ["giftable", /gift|occasion|personalized|custom|limited/],
    ["time-saving", /fast|quick|automatic|easy|simple|convenient/],
    ["wellness-focused", /health|wellness|safe|skin|clean|non-toxic/],
    ["design-led", /design|minimal|modern|aesthetic|style/]
  ]
    .filter(([, pattern]) => (pattern as RegExp).test(text))
    .map(([trait]) => trait as string);

  return traits.length > 0 ? [...new Set(traits)] : ["practical", "trustworthy", "easy-to-buy"];
}

function buildKeywords(input: NormalizedRequest, traits: string[]): string[] {
  const raw = [
    input.productName,
    input.category,
    `${input.category} ${input.targetMarket}`,
    `${input.productName} ${input.targetMarket}`,
    input.brandTone,
    ...traits,
    "international shipping",
    "gift",
    "official store"
  ];

  return [...new Set(raw.map((value) => value.trim()).filter(Boolean))].slice(0, 12);
}

function buildRewardEligibilityFlags(realCounterpartyCount: number, realOrderCount: number): string[] {
  const flags: string[] = [];
  if (realCounterpartyCount < 3) flags.push("< 3 unique counterparty agents");
  if (realOrderCount < 10) flags.push("< 10 real CAP orders shown in this artifact");
  return flags;
}

function dedupeWarnings(warnings: ComplianceWarning[]): ComplianceWarning[] {
  const seen = new Set<string>();
  return warnings.filter((warning) => {
    const key = `${warning.item}:${warning.rationale}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function capitalize(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

function deliveryExpectationPhrase(profile: MarketProfile): string {
  return profile.deliveryExpectation.replace(/^Show\s+/i, "").replace(/\.$/, "");
}

function formatList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  const last = items[items.length - 1] ?? "";
  return `${items.slice(0, -1).join(", ")}, and ${last}`;
}

type BuildIntelLaunchPackOptions = {
  scrapedPage?: ScrapedPage;
  now?: Date;
  a2aProof?: A2AProof;
  capOrder?: CapOrderProof;
};

export async function buildIntelLaunchPack(input: LaunchPackRequest, options: BuildIntelLaunchPackOptions = {}): Promise<LaunchPack> {
  const now = options.now ?? new Date();
  const ruleBased = buildLaunchPack(input, options as BuildLaunchPackOptions);

  try {
    const analysis = await analyzeLaunch(input, options.scrapedPage);
    const normalized = {
      productUrl: (input.productUrl || "").trim(),
      productName: input.productName.trim(),
      targetMarket: input.targetMarket.trim(),
      targetLanguage: input.targetLanguage.trim(),
      marketplace: input.marketplace.trim(),
      category: input.category.trim(),
      brandTone: input.brandTone.trim(),
      priceUsd: input.priceUsd ?? 0,
      constraints: (input.constraints || "").trim()
    };

    return {
      id: ruleBased.id,
      createdAt: ruleBased.createdAt,
      productUrl: normalized.productUrl,
      productName: normalized.productName,
      targetMarket: normalized.targetMarket,
      targetLanguage: normalized.targetLanguage,
      marketplace: normalized.marketplace,
      readinessScore: ruleBased.readinessScore,
      confidence: analysis.confidence,
      launchVerdict: analysis.launchVerdict,
      verdictReason: analysis.verdictReason,
      headline: analysis.headline,
      positioning: analysis.positioning,
      localizedListing: analysis.localizedListing,
      publishableListing: analysis.publishableListing,
      buyerObjections: analysis.buyerObjections,
      pricingNotes: analysis.pricingNotes,
      adCaptions: analysis.adCaptions,
      marketplaceChecklist: analysis.marketplaceChecklist,
      complianceWarnings: analysis.complianceWarnings,
      evidence: analysis.marketEvidence,
      marketEvidence: analysis.marketEvidence,
      nextActions: analysis.nextActions,
      a2aProof: ruleBased.a2aProof,
      ...(options.capOrder ? { capOrder: options.capOrder } : {}),
      capService: ruleBased.capService
    };
  } catch (error) {
    console.warn("[marketport] AI analysis unavailable, using rule-based dossier:", error instanceof Error ? error.message : error);
    return ruleBased;
  }
}
