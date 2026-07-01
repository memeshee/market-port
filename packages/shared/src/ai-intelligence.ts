import OpenAI from "openai";
import type {
  AdCaption,
  ComplianceWarning,
  EvidenceItem,
  EvidenceStatus,
  LaunchPack,
  LaunchPackRequest,
  LaunchVerdict,
  LocalizedListing,
  MarketplaceChecklistItem,
  PublishableListing
} from "./index.js";
import type { ScrapedPage } from "./scraper.js";
import { buildSystemPrompt, buildUserPrompt, buildEvidencePrompt, buildRulesPrompt, buildLocalizationPrompt } from "./ai-prompts.js";

type AIAnalysisResult = {
  launchVerdict: "ready" | "fix_first" | "reject_market";
  verdictReason: string;
  confidence: "low" | "medium" | "high";
  headline: string;
  positioning: string;
  publishableListing: {
    title: string;
    subtitle: string;
    description: string;
    bullets: string[];
    searchKeywords: string[];
    adHook: string;
    backTranslation: string;
    reviewRequired: string[];
  };
  localizedListing: {
    title: string;
    subtitle: string;
    description: string;
    bullets: string[];
    searchKeywords: string[];
  };
  buyerObjections: string[];
  pricingNotes: string[];
  adCaptions: Array<{ channel: string; text: string }>;
  marketEvidence: Array<{ status: string; label: string; detail: string }>;
  nextActions: string[];
};

type EvidenceResult = {
  sourceReachable: boolean;
  urlBlockedReason?: string;
  claims: Array<{ claim: string; status: "verified" | "contradicted" | "unverifiable"; evidence: string }>;
  trustSignals: string[];
  evidence: Array<{ status: string; label: string; detail: string; sourceUrl?: string }>;
  summary: string;
};

type RulesResult = {
  marketplaceChecklist: Array<{ priority: string; label: string; detail: string }>;
  complianceWarnings: Array<{ severity: string; item: string; rationale: string }>;
  pricingNotes: string[];
  landedCostSummary: string;
  evidence: Array<{ status: string; label: string; detail: string }>;
  summary: string;
};

type LocalizationResult = {
  listing: {
    title: string;
    subtitle: string;
    description: string;
    bullets: string[];
    searchKeywords: string[];
  };
  adCaptions: Array<{ channel: string; text: string }>;
  backTranslation: string;
  reviewNotes: string[];
  summary: string;
};

let _dgrid: OpenAI | null = null;

function getDGridClient(): OpenAI {
  if (!_dgrid) {
    const apiKey = process.env.DGRID_API_KEY?.trim();
    if (!apiKey) throw new Error("Missing DGRID_API_KEY environment variable");
    _dgrid = new OpenAI({
      baseURL: "https://api.dgrid.ai/v1",
      apiKey
    });
  }
  return _dgrid;
}

async function callDGrid(systemPrompt: string, userPrompt: string): Promise<string> {
  const client = getDGridClient();
  const completion = await client.chat.completions.create({
    model: "openai/gpt-4o",
    response_format: { type: "json_object" },
    temperature: 0.3,
    max_tokens: 4000,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt }
    ]
  });

  const content = completion.choices[0]?.message?.content;
  if (!content) throw new Error("DGrid returned empty response");
  return content;
}

function parseJSON<T>(raw: string, label: string): T {
  try {
    return JSON.parse(raw) as T;
  } catch (error) {
    throw new Error(`Failed to parse ${label} response: ${error instanceof Error ? error.message : "unknown error"}`);
  }
}

export type AILaunchAnalysis = {
  launchVerdict: LaunchVerdict;
  verdictReason: string;
  confidence: "low" | "medium" | "high";
  headline: string;
  positioning: string;
  publishableListing: PublishableListing;
  localizedListing: LocalizedListing;
  buyerObjections: string[];
  pricingNotes: string[];
  adCaptions: AdCaption[];
  marketplaceChecklist: MarketplaceChecklistItem[];
  complianceWarnings: ComplianceWarning[];
  marketEvidence: EvidenceItem[];
  nextActions: string[];
};

export async function analyzeLaunch(
  request: LaunchPackRequest,
  scrapedPage?: ScrapedPage
): Promise<AILaunchAnalysis> {
  try {
    const system = buildSystemPrompt();
    const user = buildUserPrompt(request, scrapedPage);
    const raw = await callDGrid(system, user);
    const result = parseJSON<AIAnalysisResult>(raw, "market analysis");

    const localizedListing: LocalizedListing = {
      title: result.localizedListing?.title ?? result.publishableListing.title,
      subtitle: result.localizedListing?.subtitle ?? result.publishableListing.subtitle,
      description: result.localizedListing?.description ?? result.publishableListing.description,
      bullets: result.localizedListing?.bullets ?? result.publishableListing.bullets,
      searchKeywords: result.localizedListing?.searchKeywords ?? result.publishableListing.searchKeywords
    };

    const publishableListing: PublishableListing = {
      ...localizedListing,
      title: result.publishableListing.title,
      subtitle: result.publishableListing.subtitle,
      description: result.publishableListing.description,
      bullets: result.publishableListing.bullets,
      searchKeywords: result.publishableListing.searchKeywords,
      adHook: result.publishableListing.adHook ?? "",
      backTranslation: result.publishableListing.backTranslation ?? "",
      reviewRequired: result.publishableListing.reviewRequired ?? []
    };

    const adCaptions: AdCaption[] = (result.adCaptions ?? []).map((c) => ({
      channel: c.channel,
      text: c.text
    }));

    const marketEvidence: EvidenceItem[] = (result.marketEvidence ?? []).map((e) => ({
      status: validateEvidenceStatus(e.status),
      label: e.label,
      detail: e.detail
    }));

    const marketplaceChecklist: MarketplaceChecklistItem[] = [];
    const complianceWarnings: ComplianceWarning[] = [];

    const launchVerdict: LaunchVerdict =
      result.launchVerdict === "ready" || result.launchVerdict === "fix_first" || result.launchVerdict === "reject_market"
        ? result.launchVerdict
        : "fix_first";

    return {
      launchVerdict,
      verdictReason: result.verdictReason ?? "",
      confidence: result.confidence === "high" || result.confidence === "medium" ? result.confidence : "low",
      headline: result.headline ?? `${request.productName} launch dossier for ${request.targetMarket}`,
      positioning: result.positioning ?? "",
      publishableListing,
      localizedListing,
      buyerObjections: result.buyerObjections ?? [],
      pricingNotes: result.pricingNotes ?? [],
      adCaptions: adCaptions.length > 0 ? adCaptions : [
        { channel: "TikTok / Reels", text: `Check out ${request.productName} for ${request.targetMarket}` },
        { channel: "Search ad", text: `${request.productName} - clear shipping and returns for ${request.targetMarket}` },
        { channel: "Marketplace intro", text: `${request.productName}: built for ${request.targetMarket} buyers` }
      ],
      marketplaceChecklist,
      complianceWarnings,
      marketEvidence,
      nextActions: result.nextActions ?? [
        `Publish one ${request.marketplace} test listing for ${request.targetMarket}`,
        "Run 25 targeted clicks before expanding SKUs",
        "Track add-to-cart rate and buyer questions for the first 7 days"
      ]
    };
  } catch (error) {
    console.warn("[marketport] AI analysis failed, falling back to rule-based engine:", error instanceof Error ? error.message : error);
    throw error;
  }
}

export async function analyzeEvidence(
  request: LaunchPackRequest,
  scrapedPage?: ScrapedPage
): Promise<EvidenceResult> {
  const system = "You are a Product Evidence Analyst. Provide structured JSON output only.";
  const user = buildEvidencePrompt(request, scrapedPage);
  const raw = await callDGrid(system, user);
  return parseJSON<EvidenceResult>(raw, "evidence analysis");
}

export async function analyzeMarketRules(
  request: LaunchPackRequest
): Promise<RulesResult> {
  const system = "You are a Market Rules and Compliance Analyst. Provide structured JSON output only.";
  const user = buildRulesPrompt(request);
  const raw = await callDGrid(system, user);
  return parseJSON<RulesResult>(raw, "market rules analysis");
}

export async function analyzeLocalization(
  request: LaunchPackRequest
): Promise<LocalizationResult> {
  const system = "You are a Listing Localization Specialist. Provide structured JSON output only.";
  const user = buildLocalizationPrompt(request);
  const raw = await callDGrid(system, user);
  return parseJSON<LocalizationResult>(raw, "localization analysis");
}

function validateEvidenceStatus(status: string): EvidenceStatus {
  if (status === "verified" || status === "inference" || status === "assumption" || status === "blocked") return status;
  return "assumption";
}

export { type AIAnalysisResult, type EvidenceResult, type RulesResult, type LocalizationResult };
