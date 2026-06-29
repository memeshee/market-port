import {
  buildLaunchPack,
  launchPackRequestSchema,
  type LaunchPack,
  type LaunchPackRequest
} from "@marketport/shared";

type CrooEvent = Record<string, unknown>;

const demoRequest: LaunchPackRequest = {
  productUrl: "",
  productName: "Nomad Brew Bottle",
  productDescription:
    "A leakproof stainless-steel travel bottle with a ceramic-lined interior, fast-clean lid, gift-ready packaging, and proof photos showing daily commute, office, and travel use.",
  targetMarket: "United Arab Emirates",
  targetLanguage: "Arabic",
  marketplace: "Shopify",
  category: "Travel drinkware",
  brandTone: "premium practical",
  priceUsd: 39,
  constraints: "Avoid unsupported health claims. Make shipping, duties, returns, and Arabic support clear before checkout."
};

async function main() {
  if (process.env.MARKETPORT_DEMO === "1" || !process.env.CROO_SDK_KEY) {
    const launchPack = buildLaunchPack(demoRequest, {
      urlInspection: {
        reachable: false,
        blockedReason: "Demo mode does not fetch the product page. Manual browser verification remains required."
      }
    });
    printLaunchPack("Demo launch pack", launchPack);
    return;
  }

  await startCrooProvider();
}

async function startCrooProvider() {
  const sdk = (await import("@croo-network/sdk")) as Record<string, unknown>;
  const AgentClient = sdk.AgentClient as new (config: Record<string, unknown>, sdkKey: string) => {
    connectWebSocket: () => Promise<{
      on?: (eventType: unknown, handler: (event: CrooEvent) => void | Promise<void>) => void;
      onAny?: (handler: (event: CrooEvent) => void | Promise<void>) => void;
    }>;
    acceptNegotiation?: (negotiationId: string) => Promise<unknown>;
    deliverOrder?: (orderId: string, request: Record<string, unknown>) => Promise<unknown>;
    getOrder?: (orderId: string) => Promise<unknown>;
  };
  const EventType = sdk.EventType as Record<string, unknown> | undefined;

  if (!AgentClient) {
    throw new Error("@croo-network/sdk did not expose AgentClient.");
  }

  const client = new AgentClient(
    {
      baseURL: process.env.CROO_API_URL ?? "https://api.croo.network",
      wsURL: process.env.CROO_WS_URL ?? "wss://api.croo.network/ws",
      logger: console
    },
    requireEnv("CROO_SDK_KEY")
  );

  const stream = await client.connectWebSocket();
  const negotiationEvent = EventType?.NegotiationCreated ?? "negotiation_created";
  const paidEvent = EventType?.OrderPaid ?? "order_paid";

  stream.on?.(negotiationEvent, async (event) => {
    const negotiationId = getId(event, ["negotiation_id", "negotiationId", "id"]);
    if (!negotiationId || !client.acceptNegotiation) return;
    console.log(`[marketport] accepting negotiation ${negotiationId}`);
    await client.acceptNegotiation(negotiationId);
  });

  stream.on?.(paidEvent, async (event) => {
    const orderId = getId(event, ["order_id", "orderId", "id"]);
    if (!orderId || !client.deliverOrder) return;

    console.log(`[marketport] paid order ${orderId}; preparing launch pack`);
    const order = client.getOrder ? await client.getOrder(orderId) : event;
    const request = extractRequest(order);
    const launchPack = buildLaunchPack(request, {
      urlInspection: {
        reachable: false,
        blockedReason: "Provider runtime did not perform live product-page inspection for this order."
      }
    });

    await client.deliverOrder(orderId, {
      deliverable_type: "schema",
      data: launchPack
    });
    printLaunchPack(`Delivered order ${orderId}`, launchPack);
  });

  stream.onAny?.((event) => {
    const type = typeof event.type === "string" ? event.type : "event";
    console.log(`[marketport] ${type}`);
  });

  console.log("[marketport] provider online; waiting for CROO orders");
}

function extractRequest(order: unknown): LaunchPackRequest {
  const candidates = [
    getPath(order, ["requirements"]),
    getPath(order, ["request"]),
    getPath(order, ["input"]),
    getPath(order, ["metadata", "requirements"]),
    getPath(order, ["data", "requirements"]),
    order
  ];

  for (const candidate of candidates) {
    const parsed = launchPackRequestSchema.safeParse(candidate);
    if (parsed.success) return parsed.data;

    if (typeof candidate === "string") {
      try {
        const parsedJson = launchPackRequestSchema.safeParse(JSON.parse(candidate));
        if (parsedJson.success) return parsedJson.data;
      } catch {
        continue;
      }
    }
  }

  return demoRequest;
}

function getId(event: CrooEvent, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = event[key];
    if (typeof value === "string" && value.length > 0) return value;
  }
  return undefined;
}

function getPath(value: unknown, path: string[]): unknown {
  let current = value;
  for (const part of path) {
    if (!current || typeof current !== "object" || !(part in current)) return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function printLaunchPack(label: string, launchPack: LaunchPack) {
  console.log(`\n${label}`);
  console.log(JSON.stringify(launchPack, null, 2));
}

main().catch((error) => {
  console.error("[marketport] fatal", error);
  process.exitCode = 1;
});
