import { lookup } from "node:dns/promises";
import net from "node:net";

export type ScrapedPage = {
  url: string;
  reachable: boolean;
  blockedReason?: string | undefined;
  title?: string | undefined;
  description?: string | undefined;
  bodyText: string;
  imageCount: number;
  priceHints: string[];
  claimPhrases: string[];
  trustSignals: string[];
};

const PRIVATE_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "::1"]);

export function isBlockedHost(host: string): boolean {
  const normalized = host.toLowerCase();
  return PRIVATE_HOSTS.has(normalized) || normalized.endsWith(".local") || normalized.endsWith(".internal");
}

async function resolvesToPublicAddress(host: string): Promise<boolean> {
  try {
    const results = await lookup(host, { all: true });
    return results.length > 0 && results.every((entry: { address: string }) => !isPrivateAddress(entry.address));
  } catch {
    return false;
  }
}

function isPrivateAddress(address: string): boolean {
  if (net.isIPv6(address)) {
    const normalized = address.toLowerCase();
    return normalized === "::1" || normalized.startsWith("fc") || normalized.startsWith("fd") || normalized.startsWith("fe80:");
  }
  if (!net.isIPv4(address)) return true;
  const [a = 0, b = 0] = address.split(".").map((part) => Number(part));
  return a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254);
}

export async function scrapeProductPage(rawUrl: string): Promise<ScrapedPage> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { url: rawUrl, reachable: false, blockedReason: "Invalid URL format.", bodyText: "", imageCount: 0, priceHints: [], claimPhrases: [], trustSignals: [] };
  }

  if (!["https:", "http:"].includes(url.protocol)) {
    return { url: rawUrl, reachable: false, blockedReason: "Only HTTP and HTTPS URLs are supported.", bodyText: "", imageCount: 0, priceHints: [], claimPhrases: [], trustSignals: [] };
  }

  const host = url.hostname.toLowerCase();
  if (isBlockedHost(host)) {
    return { url: rawUrl, reachable: false, blockedReason: "Private or local network URLs are blocked.", bodyText: "", imageCount: 0, priceHints: [], claimPhrases: [], trustSignals: [] };
  }

  const publicHost = await resolvesToPublicAddress(host);
  if (!publicHost) {
    return { url: rawUrl, reachable: false, blockedReason: "The host did not resolve to a public address.", bodyText: "", imageCount: 0, priceHints: [], claimPhrases: [], trustSignals: [] };
  }

  try {
    const response = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
      headers: { "user-agent": "MarketPort/0.2 (+https://marketport.local)" }
    });

    if (!response.ok) {
      return {
        url: rawUrl, reachable: false,
        blockedReason: `The page returned HTTP ${response.status}.`,
        bodyText: "", imageCount: 0, priceHints: [], claimPhrases: [], trustSignals: []
      };
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("text/html") && !contentType.includes("text/plain")) {
      return {
        url: rawUrl, reachable: true,
        title: host,
        description: `Non-HTML response (${contentType})`,
        bodyText: "", imageCount: 0, priceHints: [], claimPhrases: [], trustSignals: []
      };
    }

    const html = (await response.text()).slice(0, 500_000);
    return extractPageContent(rawUrl, html);
  } catch (error) {
    return {
      url: rawUrl, reachable: false,
      blockedReason: error instanceof Error ? `Fetch failed: ${error.message}` : "Fetch failed.",
      bodyText: "", imageCount: 0, priceHints: [], claimPhrases: [], trustSignals: []
    };
  }
}

function extractPageContent(url: string, html: string): ScrapedPage {
  const title = extractTitle(html);
  const description = extractDescription(html);
  const bodyText = extractBodyText(html);
  const imageCount = countImages(html);
  const priceHints = extractPriceHints(html, bodyText);
  const claimPhrases = extractClaimPhrases(bodyText);
  const trustSignals = extractTrustSignals(html, bodyText);

  return {
    url, reachable: true,
    title: title ?? undefined,
    description: description ?? undefined,
    bodyText,
    imageCount,
    priceHints,
    claimPhrases,
    trustSignals
  };
}

function extractTitle(html: string): string | undefined {
  const og = html.match(/<meta\s+property=["']og:title["']\s+content=["']([^"']+)["']/i);
  if (og?.[1]) return cleanText(og[1]);
  const title = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  if (title?.[1]) return cleanText(title[1]);
  return undefined;
}

function extractDescription(html: string): string | undefined {
  const og = html.match(/<meta\s+property=["']og:description["']\s+content=["']([^"']+)["']/i);
  if (og?.[1]) return cleanText(og[1]);
  const meta = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']+)["']/i);
  if (meta?.[1]) return cleanText(meta[1]);
  return undefined;
}

function extractBodyText(html: string): string {
  const stripped = html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<noscript[^>]*>[\s\S]*?<\/noscript>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, "\"")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#?\w+;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return stripped.slice(0, 8000);
}

function countImages(html: string): number {
  const matches = html.match(/<img[^>]+src=["'][^"']+["'][^>]*>/gi);
  return matches ? matches.length : 0;
}

function extractPriceHints(html: string, bodyText: string): string[] {
  const hints: string[] = [];
  const pricePatterns = [
    /\$\s?(\d{1,6}(?:\.\d{2})?)/g,
    /(\d{1,6}(?:\.\d{2})?)\s?USD/gi,
    /price[:\s]*\$?\s?(\d{1,6}(?:\.\d{2})?)/gi,
    /(\d{1,6}(?:\.\d{2})?)\s?(?:AED|SAR|EUR|GBP)/gi
  ];

  for (const pattern of pricePatterns) {
    let match;
    while ((match = pattern.exec(bodyText)) !== null) {
      const found = match[0].trim();
      if (!hints.includes(found)) hints.push(found);
      if (hints.length >= 5) break;
    }
    if (hints.length >= 5) break;
  }

  const schemaPrice = html.match(/"price":\s*"?(\d+(?:\.\d{2})?)"?/i);
  if (schemaPrice?.[1] && hints.length < 5) {
    hints.push(`$${schemaPrice[1]}`);
  }

  return hints;
}

function extractClaimPhrases(bodyText: string): string[] {
  const phrases: string[] = [];
  const claimPrefixes = [
    "made with", "made from", "made of", "crafted from",
    "certified", "tested", "proven", "guaranteed",
    "lab-tested", "dermatologist", "clinically",
    "organic", "natural", "sustainable", "eco-friendly",
    "premium", "high-quality", "professional-grade",
    "patented", "award-winning", "best-selling",
    "BPA-free", "FDA", "CE certified", "ISO",
    "waterproof", "dustproof", "shockproof",
    "reusable", "recyclable", "biodegradable",
    "hand-made", "artisan", "small-batch",
    "fast-charging", "long-lasting", "lifetime"
  ];

  const sentences = bodyText.split(/[.!?]+/);
  for (const sentence of sentences) {
    const trimmed = sentence.trim().toLowerCase();
    if (trimmed.length < 10) continue;
    for (const prefix of claimPrefixes) {
      if (trimmed.includes(prefix.toLowerCase())) {
        phrases.push(sentence.trim().slice(0, 300));
        break;
      }
    }
    if (phrases.length >= 12) break;
  }

  return phrases;
}

function extractTrustSignals(html: string, bodyText: string): string[] {
  const signals: string[] = [];
  const trustPatterns: Array<[string, RegExp]> = [
    ["reviews_present", /reviews?|ratings?|stars/gi],
    ["return_policy", /return.{0,30}policy|free.{0,10}returns|money.{0,10}back/gi],
    ["shipping_info", /shipping|delivery.{0,20}time|free.{0,10}shipping/gi],
    ["secure_checkout", /ssl|secure.{0,10}checkout|encrypted/gi],
    ["certification", /certified|ISO\s?\d+|CE\s?(mark)?|FDA\s?(approved)?/gi],
    ["warranty", /warranty|guarantee|guaranteed/gi],
    ["contact_info", /contact\s?(us)?|support@|customer.{0,10}service/gi],
    ["social_proof", /followers|as.{0,5}seen.{0,5}on|featured.{0,5}in/gi],
  ];

  for (const [label, pattern] of trustPatterns) {
    if (pattern.test(bodyText) || pattern.test(html)) {
      signals.push(label);
    }
  }

  return signals;
}

function cleanText(value: string): string {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", "\"")
    .replaceAll("&#x27;", "'")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
}
