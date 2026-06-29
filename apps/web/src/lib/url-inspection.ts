import { lookup } from "node:dns/promises";
import net from "node:net";

export type UrlInspection = {
  title?: string;
  description?: string;
  reachable: boolean;
  blockedReason?: string;
};

const PRIVATE_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "::1"]);

export async function inspectPublicUrl(rawUrl: string): Promise<UrlInspection> {
  let url: URL;

  try {
    url = new URL(rawUrl);
  } catch {
    return { reachable: false, blockedReason: "The submitted URL is invalid." };
  }

  if (!["https:", "http:"].includes(url.protocol)) {
    return { reachable: false, blockedReason: "Only HTTP and HTTPS product pages can be inspected." };
  }

  const host = url.hostname.toLowerCase();
  if (isBlockedHost(host)) {
    return { reachable: false, blockedReason: "Private or local network URLs are blocked." };
  }

  const publicHost = await resolvesToPublicAddress(host);
  if (!publicHost) {
    return { reachable: false, blockedReason: "The host did not resolve to a public address." };
  }

  try {
    const response = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(6500),
      headers: {
        "user-agent": "MarketPort/0.1 (+https://marketport.local)"
      }
    });

    if (!response.ok) {
      return {
        reachable: false,
        blockedReason: `The page returned HTTP ${response.status}. Manual verification is needed.`
      };
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("text/html") && !contentType.includes("text/plain")) {
      return {
        reachable: true,
        title: host,
        description: `Reachable ${contentType || "document"} response.`
      };
    }

    const text = (await response.text()).slice(0, 250_000);
    const title = extractTitle(text) ?? host;
    const description = extractDescription(text);

    return {
      reachable: true,
      title,
      ...(description ? { description } : {})
    };
  } catch (error) {
    return {
      reachable: false,
      blockedReason: error instanceof Error ? `Automatic inspection failed: ${error.message}` : "Automatic inspection failed."
    };
  }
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

function cleanText(value: string): string {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", "\"")
    .replaceAll("&#x27;", "'")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
}

function isBlockedHost(host: string): boolean {
  return PRIVATE_HOSTS.has(host) || host.endsWith(".local") || host.endsWith(".internal");
}

async function resolvesToPublicAddress(host: string): Promise<boolean> {
  try {
    const results = await lookup(host, { all: true });
    return results.length > 0 && results.every((entry) => !isPrivateAddress(entry.address));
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
  return (
    a === 10 ||
    a === 127 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254)
  );
}
