import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import {
  AgentClient,
  DeliverableType,
  EventType,
  type Event,
  type Logger,
  type Order,
  type PayOrderResult
} from "@croo-network/sdk";
import {
  MARKETPORT_A2A_TARGETS,
  buildA2AProof,
  buildCapOrderProof,
  buildLaunchPack,
  buildPreviewA2AProof,
  launchPackRequestSchema,
  type A2AAgentTarget,
  type A2AChildOrderProof,
  type A2AProof,
  type CapOrderProof,
  type LaunchPack,
  type LaunchPackRequest
} from "@marketport/shared";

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

loadLocalEnv();

async function main() {
  if (process.env.MARKETPORT_DEMO === "1" || !process.env.CROO_SDK_KEY) {
    const parentOrder = buildCapOrderProof({
      status: "completed",
      orderId: "demo_parent_order",
      negotiationId: "demo_parent_negotiation",
      chainOrderId: "demo_chain_order",
      price: "0.01 USDC",
      paymentToken: "USDC",
      createTxHash: "demo_create_tx",
      payTxHash: "demo_pay_tx",
      deliverTxHash: "demo_deliver_tx"
    });
    const launchPack = buildLaunchPack(demoRequest, {
      capOrder: parentOrder,
      a2aProof: buildPreviewA2AProof("demo", parentOrder),
      urlInspection: {
        reachable: false,
        blockedReason: "Demo mode does not fetch the product page. Manual browser verification remains required."
      }
    });
    printLaunchPack("Demo launch dossier", launchPack);
    return;
  }

  await startCrooProvider();
}

async function startCrooProvider() {
  const config = {
    baseURL: process.env.CROO_API_URL ?? "https://api.croo.network",
    wsURL: process.env.CROO_WS_URL ?? "wss://api.croo.network/ws",
    logger: redactingLogger
  };
  const providerKey = requireEnv("CROO_SDK_KEY");
  const providerClient = new AgentClient(config, providerKey);
  const requesterClient = new AgentClient(config, getOptionalEnv("MARKETPORT_REQUESTER_SDK_KEY") ?? providerKey);

  const stream = await providerClient.connectWebSocket();

  stream.on(EventType.NegotiationCreated, async (event) => {
    const negotiationId = getId(event, ["negotiation_id", "negotiationId", "id"]);
    if (!negotiationId) return;

    console.log(`[marketport] accepting negotiation ${negotiationId}`);
    await providerClient.acceptNegotiation(negotiationId);
  });

  stream.on(EventType.OrderPaid, async (event) => {
    const orderId = getId(event, ["order_id", "orderId", "id"]);
    if (!orderId) return;

    console.log(`[marketport] paid parent order ${orderId}; building Launch Desk dossier`);
    const order = await providerClient.getOrder(orderId);
    const negotiation = order.negotiationId ? await providerClient.getNegotiation(order.negotiationId) : undefined;
    const request = extractRequest(negotiation?.requirements ?? order);
    const parentOrder = capOrderFromOrder(order, "paid");
    const a2aProof = await collectA2AProof(requesterClient, request, parentOrder);
    const launchPack = buildLaunchPack(request, {
      capOrder: parentOrder,
      a2aProof,
      urlInspection: {
        reachable: false,
        blockedReason: "Provider runtime does not fetch product pages during paid-order delivery; the Product Evidence Agent should supply source proof."
      }
    });

    const delivered = await providerClient.deliverOrder(orderId, {
      deliverableType: DeliverableType.Schema,
      deliverableSchema: JSON.stringify(launchPack)
    });

    console.log(`[marketport] delivered parent order ${orderId}; tx=${delivered.txHash}`);
    printLaunchPack(`Delivered order ${orderId}`, launchPack);
  });

  stream.onAny((event) => {
    console.log(`[marketport] ${event.type}`);
  });

  process.on("SIGINT", () => {
    stream.close();
    process.exit(0);
  });

  console.log("[marketport] provider online; waiting for CROO orders");
}

async function collectA2AProof(
  requesterClient: AgentClient,
  request: LaunchPackRequest,
  parentOrder: CapOrderProof
): Promise<A2AProof> {
  const waitMs = Number(process.env.MARKETPORT_A2A_WAIT_MS ?? 12_000);
  const configuredTargets: Array<A2AAgentTarget & { serviceId?: string }> = MARKETPORT_A2A_TARGETS.map((target) => {
    const serviceId = process.env[target.envVar]?.trim();
    return serviceId ? { ...target, serviceId } : { ...target };
  });

  if (configuredTargets.every((target) => !target.serviceId)) {
    return buildA2AProof({
      mode: "live",
      parentOrder,
      summary:
        "Parent CAP order is live, but no child-agent service IDs are configured. Set MARKETPORT_EVIDENCE_SERVICE_ID, MARKETPORT_RULES_SERVICE_ID, and MARKETPORT_LOCALIZATION_SERVICE_ID for A2A proof.",
      childOrders: configuredTargets.map((target) => ({
        role: target.role,
        serviceName: target.serviceName,
        status: "planned",
        evidenceStatus: "assumption",
        summary: `Missing ${target.envVar}; ${target.summary}`
      }))
    });
  }

  const childOrders: A2AChildOrderProof[] = [];

  for (const target of configuredTargets) {
    if (!target.serviceId) {
      childOrders.push({
        role: target.role,
        serviceName: target.serviceName,
        status: "failed",
        evidenceStatus: "blocked",
        summary: `Missing ${target.envVar}; this counterparty was not called.`,
        error: "service id missing"
      });
      continue;
    }

    childOrders.push(await runChildOrder(requesterClient, request, target, waitMs));
  }

  return buildA2AProof({
    mode: "live",
    parentOrder,
    childOrders,
    summary: "MarketPort attempted to buy source, rules, and localization checks from child CAP agents."
  });
}

async function runChildOrder(
  client: AgentClient,
  request: LaunchPackRequest,
  target: (typeof MARKETPORT_A2A_TARGETS)[number] & { serviceId?: string },
  waitMs: number
): Promise<A2AChildOrderProof> {
  const serviceId = target.serviceId;
  if (!serviceId) {
    return {
      role: target.role,
      serviceName: target.serviceName,
      status: "failed",
      evidenceStatus: "blocked",
      summary: `Missing ${target.envVar}.`,
      error: "service id missing"
    };
  }

  try {
    const negotiation = await client.negotiateOrder({
      serviceId,
      requirements: JSON.stringify(buildChildRequirements(target.role, request))
    });
    const negotiatedProof: A2AChildOrderProof = {
      role: target.role,
      serviceName: target.serviceName,
      serviceId,
      negotiationId: negotiation.negotiationId,
      status: "negotiated",
      evidenceStatus: "inference",
      deliverableType: "schema",
      summary: `${target.serviceName} negotiation created; waiting for provider acceptance.`
    };
    const order = await waitForOrderByNegotiation(client, negotiation.negotiationId, waitMs);

    if (!order) return negotiatedProof;

    const paid = await client.payOrder(order.orderId);
    const paidProof = childProofFromPayment(target, serviceId, negotiation.negotiationId, paid);
    const deliveredOrder = await waitForDeliveredOrder(client, order.orderId, waitMs);

    if (!deliveredOrder?.deliverTxHash) return paidProof;

    return {
      ...paidProof,
      status: "delivered",
      evidenceStatus: "verified",
      deliveryTxHash: deliveredOrder.deliverTxHash,
      summary: `${target.serviceName} was paid and delivered a CAP result.`
    };
  } catch (error) {
    return {
      role: target.role,
      serviceName: target.serviceName,
      serviceId,
      status: "failed",
      evidenceStatus: "blocked",
      summary: `${target.serviceName} CAP call failed.`,
      error: error instanceof Error ? error.message : "unknown error"
    };
  }
}

function buildChildRequirements(role: A2AChildOrderProof["role"], request: LaunchPackRequest) {
  return {
    role,
    parentService: "MarketPort Launch Desk",
    productUrl: request.productUrl || "",
    productName: request.productName,
    productDescription: request.productDescription,
    targetMarket: request.targetMarket,
    targetLanguage: request.targetLanguage,
    marketplace: request.marketplace,
    category: request.category,
    brandTone: request.brandTone,
    priceUsd: request.priceUsd,
    constraints: request.constraints || "",
    expectedOutput:
      role === "product_evidence"
        ? "schema with source reachability, seller-claim checks, visible proof, and blocked claims"
        : role === "market_rules"
          ? "schema with marketplace, compliance, landed-cost, returns, and launch-blocker checks"
          : "schema with target-language copy, English back-translation, and review notes"
  };
}

async function waitForOrderByNegotiation(
  client: AgentClient,
  negotiationId: string,
  waitMs: number
): Promise<Order | null> {
  const deadline = Date.now() + waitMs;

  while (Date.now() < deadline) {
    const orders = await client.listOrders({ page: 1, pageSize: 50 });
    const order = orders.find((candidate) => candidate.negotiationId === negotiationId);
    if (order) return order;
    await sleep(1_500);
  }

  return null;
}

async function waitForDeliveredOrder(client: AgentClient, orderId: string, waitMs: number): Promise<Order | null> {
  const deadline = Date.now() + waitMs;

  while (Date.now() < deadline) {
    const order = await client.getOrder(orderId);
    if (order.deliverTxHash || order.status === "completed") return order;

    try {
      await client.getDelivery(orderId);
      return await client.getOrder(orderId);
    } catch {
      await sleep(1_500);
    }
  }

  return null;
}

function childProofFromPayment(
  target: (typeof MARKETPORT_A2A_TARGETS)[number],
  serviceId: string,
  negotiationId: string,
  paid: PayOrderResult
): A2AChildOrderProof {
  return {
    role: target.role,
    serviceName: target.serviceName,
    serviceId,
    negotiationId,
    orderId: paid.order.orderId,
    paymentTxHash: paid.txHash,
    status: "paid",
    evidenceStatus: "verified",
    deliverableType: "schema",
    summary: `${target.serviceName} was paid through CAP; delivery collection is pending or timed out.`
  };
}

function extractRequest(orderOrRequirements: unknown): LaunchPackRequest {
  const candidates = [
    orderOrRequirements,
    getPath(orderOrRequirements, ["requirements"]),
    getPath(orderOrRequirements, ["request"]),
    getPath(orderOrRequirements, ["input"]),
    getPath(orderOrRequirements, ["metadata", "requirements"]),
    getPath(orderOrRequirements, ["data", "requirements"])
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

function capOrderFromOrder(order: Order, fallbackStatus: string): CapOrderProof {
  return buildCapOrderProof({
    status: order.status || fallbackStatus,
    orderId: order.orderId,
    negotiationId: order.negotiationId,
    chainOrderId: order.chainOrderId,
    price: order.price,
    paymentToken: order.paymentToken,
    createTxHash: order.createTxHash,
    payTxHash: order.payTxHash,
    deliverTxHash: order.deliverTxHash
  });
}

function getId(event: Event, keys: string[]): string | undefined {
  const raw = event.raw ?? {};
  for (const key of keys) {
    const eventValue = event[key as keyof Event];
    if (typeof eventValue === "string" && eventValue.length > 0) return eventValue;

    const rawValue = raw[key];
    if (typeof rawValue === "string" && rawValue.length > 0) return rawValue;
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

function loadLocalEnv() {
  const cwd = process.cwd();
  const directories = [resolve(cwd, "../.."), dirname(cwd), cwd];
  const envFiles = new Set<string>();

  for (const directory of directories) {
    envFiles.add(resolve(directory, ".env"));
  }
  for (const directory of directories) {
    envFiles.add(resolve(directory, ".env.local"));
  }

  const values = new Map<string, string>();

  for (const file of envFiles) {
    if (!existsSync(file)) continue;

    const content = readFileSync(file, "utf8");
    for (const line of content.split(/\r?\n/)) {
      const parsed = parseEnvLine(line);
      if (!parsed) continue;
      values.set(parsed.key, parsed.value);
    }
  }

  for (const [key, value] of values) {
    if (!process.env[key]) process.env[key] = value;
  }
}

function parseEnvLine(line: string): { key: string; value: string } | null {
  const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
  if (!match) return null;

  const [, key = "", rawValue = ""] = match;
  let value = rawValue.trim();
  if (!key || key.startsWith("#")) return null;

  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1);
  }

  return { key, value };
}

function requireEnv(name: string): string {
  const value = getOptionalEnv(name);
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function getOptionalEnv(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

const redactingLogger: Logger = {
  info: (message, ...args) => console.info(message, ...args.map(redactSecrets)),
  warn: (message, ...args) => console.warn(message, ...args.map(redactSecrets)),
  error: (message, ...args) => console.error(message, ...args.map(redactSecrets)),
  debug: (message, ...args) => console.debug(message, ...args.map(redactSecrets))
};

function redactSecrets(value: unknown): unknown {
  if (typeof value === "string") return redactSecretString(value);

  if (Array.isArray(value)) return value.map(redactSecrets);

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, nestedValue]) => [key, redactSecrets(nestedValue)])
    );
  }

  return value;
}

function redactSecretString(value: string): string {
  return value
    .replace(/croo_sk_[A-Za-z0-9_-]+/g, "croo_sk_...redacted")
    .replace(/([?&]key=)[^&\s]+/g, "$1redacted");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function printLaunchPack(label: string, launchPack: LaunchPack) {
  console.log(`\n${label}`);
  console.log(JSON.stringify(launchPack, null, 2));
}

main().catch((error) => {
  console.error("[marketport] fatal", error);
  process.exitCode = 1;
});
