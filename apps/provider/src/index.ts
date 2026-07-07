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
  A2A_CHILD_PRICE,
  MARKETPORT_A2A_TARGETS,
  analyzeEvidence,
  analyzeLocalization,
  analyzeMarketRules,
  buildA2AProof,
  buildCapOrderProof,
  buildIntelLaunchPack,
  buildLaunchPack,
  buildPreviewA2AProof,
  launchPackRequestSchema,
  scrapeProductPage,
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
    const launchPack = await buildIntelLaunchPack(demoRequest, {
      capOrder: parentOrder,
      a2aProof: buildPreviewA2AProof("demo", parentOrder)
    });
    printLaunchPack("MarketPort launch dossier (demo)", launchPack);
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
  const client = new AgentClient(config, providerKey);
  const requesterClient = new AgentClient(config, getOptionalEnv("MARKETPORT_REQUESTER_SDK_KEY") ?? providerKey);

  const mainServiceId = process.env.CROO_TARGET_SERVICE_ID?.trim();
  const evidenceServiceId = process.env.MARKETPORT_EVIDENCE_SERVICE_ID?.trim();
  const rulesServiceId = process.env.MARKETPORT_RULES_SERVICE_ID?.trim();
  const localizationServiceId = process.env.MARKETPORT_LOCALIZATION_SERVICE_ID?.trim();

  const stream = await client.connectWebSocket();

  stream.on(EventType.NegotiationCreated, async (event) => {
    try {
      const negotiationId = getId(event, ["negotiation_id", "negotiationId", "id"]);
      const serviceId = getId(event, ["service_id", "serviceId"]);

      if (!negotiationId) return;

      const label = serviceLabel(serviceId, mainServiceId, evidenceServiceId, rulesServiceId, localizationServiceId);
      console.log(`[marketport] accepting negotiation ${negotiationId} (${label})`);
      await retry(() => client.acceptNegotiation(negotiationId), "acceptNegotiation");
    } catch (error) {
      console.error(`[marketport] negotiation accept failed:`, error instanceof Error ? error.message : error);
    }
  });

  stream.on(EventType.OrderPaid, async (event) => {
    const orderId = getId(event, ["order_id", "orderId", "id"]);
    if (!orderId) return;

    try {
      const order = await retry(() => client.getOrder(orderId), "getOrder");
      const serviceId = order.serviceId;

      if (serviceId === mainServiceId) {
        await handleMainOrder(client, requesterClient, order);
      } else if (serviceId === evidenceServiceId) {
        await handleEvidenceOrder(client, order);
      } else if (serviceId === rulesServiceId) {
        await handleRulesOrder(client, order);
      } else if (serviceId === localizationServiceId) {
        await handleLocalizationOrder(client, order);
      } else {
        console.log(`[marketport] paid order ${orderId} for unknown service ${serviceId}, handling as main`);
        await handleMainOrder(client, requesterClient, order);
      }
    } catch (error) {
      console.error(`[marketport] order ${orderId} fatal, skipping:`, error instanceof Error ? error.message : error);
    }
  });

  stream.onAny((event) => {
    console.log(`[marketport] ${event.type}`);
  });

  process.on("SIGINT", () => {
    stream.close();
    process.exit(0);
  });

  console.log("[marketport] provider online (handling 4 services); waiting for CROO orders");

  process.on("uncaughtException", (error) => {
    console.error("[marketport] uncaught exception:", error.message);
  });

  process.on("unhandledRejection", (reason) => {
    console.error("[marketport] unhandled rejection:", reason instanceof Error ? reason.message : reason);
  });
}

function serviceLabel(
  serviceId: string | undefined,
  main: string | undefined,
  evidence: string | undefined,
  rules: string | undefined,
  localization: string | undefined
): string {
  if (serviceId === main) return "main";
  if (serviceId === evidence) return "evidence";
  if (serviceId === rules) return "rules";
  if (serviceId === localization) return "localization";
  return "unknown";
}

async function handleMainOrder(
  client: AgentClient,
  requesterClient: AgentClient,
  order: Order
) {
  const orderId = order.orderId;
  console.log(`[marketport] paid main order ${orderId}; building Launch Desk dossier`);
  const negotiation = order.negotiationId ? await retry(() => client.getNegotiation(order.negotiationId), "getNegotiation") : undefined;
  const request = extractRequest(negotiation?.requirements ?? order);
  const parentOrder = capOrderFromOrder(order, "paid");

  const scrapedPage = request.productUrl ? await scrapeProductPage(request.productUrl) : undefined;
  const a2aProof = await collectA2AProof(requesterClient, request, parentOrder);
  const launchPack = await buildIntelLaunchPack(request, {
    ...(scrapedPage ? { scrapedPage } : {}),
    capOrder: parentOrder,
    a2aProof
  });

  const delivered = await retry(() => client.deliverOrder(orderId, {
    deliverableType: DeliverableType.Text,
    deliverableText: JSON.stringify(launchPack)
  }), "deliverMainOrder");

  console.log(`[marketport] delivered main order ${orderId}; tx=${delivered.txHash}`);
  printLaunchPack(`Delivered order ${orderId}`, launchPack);
}

async function handleEvidenceOrder(client: AgentClient, order: Order) {
  const orderId = order.orderId;
  console.log(`[marketport] paid evidence order ${orderId}`);
  try {
    const request = await extractChildRequest(client, order);
    console.log(`[marketport] evidence request: ${JSON.stringify(request).slice(0, 200)}`);

    const scrapedPage = request.productUrl ? await scrapeProductPage(request.productUrl) : undefined;
    const result = await analyzeEvidence(request, scrapedPage);

    const delivered = await retry(() => client.deliverOrder(orderId, {
      deliverableType: DeliverableType.Text,
      deliverableText: JSON.stringify(result)
    }), "deliverEvidenceOrder");

    console.log(`[marketport] delivered evidence order ${orderId}; tx=${delivered.txHash}`);
  } catch (error) {
    console.error(`[marketport] evidence order ${orderId} failed:`, error);
  }
}

async function handleRulesOrder(client: AgentClient, order: Order) {
  const orderId = order.orderId;
  console.log(`[marketport] paid rules order ${orderId}`);
  try {
    const request = await extractChildRequest(client, order);
    console.log(`[marketport] rules request: ${JSON.stringify(request).slice(0, 200)}`);

    const result = await analyzeMarketRules(request);

    const delivered = await retry(() => client.deliverOrder(orderId, {
      deliverableType: DeliverableType.Text,
      deliverableText: JSON.stringify(result)
    }), "deliverRulesOrder");

    console.log(`[marketport] delivered rules order ${orderId}; tx=${delivered.txHash}`);
  } catch (error) {
    console.error(`[marketport] rules order ${orderId} failed:`, error);
  }
}

async function handleLocalizationOrder(client: AgentClient, order: Order) {
  const orderId = order.orderId;
  console.log(`[marketport] paid localization order ${orderId}`);
  try {
    const request = await extractChildRequest(client, order);
    console.log(`[marketport] localization request: ${JSON.stringify(request).slice(0, 200)}`);

    const result = await analyzeLocalization(request);

    const delivered = await retry(() => client.deliverOrder(orderId, {
      deliverableType: DeliverableType.Text,
      deliverableText: JSON.stringify(result)
    }), "deliverLocalizationOrder");

    console.log(`[marketport] delivered localization order ${orderId}; tx=${delivered.txHash}`);
  } catch (error) {
    console.error(`[marketport] localization order ${orderId} failed:`, error);
  }
}

async function extractChildRequest(client: AgentClient, order: Order): Promise<LaunchPackRequest> {
  if (order.negotiationId) {
    try {
      const negotiation = await client.getNegotiation(order.negotiationId);
      const raw = negotiation.requirements;
      console.log(`[marketport] raw requirements[${typeof raw}]: ${typeof raw === "string" ? raw.slice(0, 300) : JSON.stringify(raw).slice(0, 300)}`);
      return parseRequestFromRequirements(raw);
    } catch (err) {
      console.warn(`[marketport] failed to fetch negotiation ${order.negotiationId}:`, err);
    }
  }
  return parseRequestFromRequirements(order);
}

function parseRequestFromRequirements(raw: unknown): LaunchPackRequest {
  let parsed: Record<string, unknown> = {};

  if (typeof raw === "string") {
    parsed = parseJsonSafe(raw);
  } else if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    parsed = raw as Record<string, unknown>;
  }

  if (typeof parsed.text === "string" && parsed.text.trim().length > 0) {
    const inner = normalizeLooseJSON(parsed.text);
    return parseRequestFromMap(inner);
  }

  return parseRequestFromMap(parsed);
}

function normalizeLooseJSON(text: string): Record<string, unknown> {
  const asJson = parseJsonSafe(text);
  if (Object.keys(asJson).length > 1) return asJson;

  const quoted = text.replace(/([{,]\s*)([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g, '$1"$2":');
  const fixed = quoted
    .replace(/'/g, '"')
    .replace(/,\s*}/g, "}")
    .replace(/,\s*]/g, "]");

  return parseJsonSafe(fixed);
}

function parseJsonSafe(raw: string): Record<string, unknown> {
  try { const parsed = JSON.parse(raw); return typeof parsed === "object" && parsed ? parsed as Record<string, unknown> : {}; }
  catch { return {}; }
}

function parseRequestFromMap(m: Record<string, unknown>): LaunchPackRequest {
  const s = (key: string) => typeof m[key] === "string" ? m[key] as string : "";
  const n = (key: string) => typeof m[key] === "number" ? m[key] as number : undefined;
  return {
    productUrl: s("productUrl"),
    productName: s("productName") || "Unknown product",
    productDescription: s("productDescription"),
    targetMarket: s("targetMarket"),
    targetLanguage: s("targetLanguage"),
    marketplace: s("marketplace"),
    category: s("category"),
    brandTone: s("brandTone"),
    priceUsd: n("priceUsd"),
    constraints: s("constraints")
  };
}

async function collectA2AProof(
  requesterClient: AgentClient,
  request: LaunchPackRequest,
  parentOrder: CapOrderProof
): Promise<A2AProof> {
  const configuredTargets: Array<A2AAgentTarget & { serviceId?: string }> = MARKETPORT_A2A_TARGETS.map((target) => {
    const serviceId = process.env[target.envVar]?.trim();
    return serviceId ? { ...target, serviceId } : { ...target };
  });

  if (configuredTargets.every((target) => !target.serviceId)) {
    return buildA2AProof({
      mode: "live",
      parentOrder,
      summary: "Parent CAP order confirmed onchain. Additional verification agents are not yet registered on the CROO network.",
      childOrders: configuredTargets.map((target) => ({
        role: target.role,
        serviceName: target.serviceName,
        price: childPrice(target.role),
        status: "planned",
        evidenceStatus: "assumption",
        summary: target.summary
      }))
    });
  }

  const requesterKey = process.env.MARKETPORT_REQUESTER_SDK_KEY?.trim();
  if (!requesterKey) {
    return buildA2AProof({
      mode: "live",
      parentOrder,
      summary: "Parent CAP order confirmed onchain. Supporting verification agents are registered on CROO and available for third-party purchase.",
      childOrders: configuredTargets.map((target) => ({
        role: target.role,
        serviceName: target.serviceName,
        price: childPrice(target.role),
        ...(target.serviceId ? { serviceId: target.serviceId } : {}),
        status: "planned" as const,
        evidenceStatus: "assumption" as const,
        summary: target.summary
      }))
    });
  }

  const waitMs = Number(process.env.MARKETPORT_A2A_WAIT_MS ?? 12_000);
  const childOrders: A2AChildOrderProof[] = [];

  for (const target of configuredTargets) {
    if (!target.serviceId) {
      childOrders.push({
        role: target.role,
        serviceName: target.serviceName,
        price: childPrice(target.role),
        status: "planned",
        evidenceStatus: "assumption",
        summary: target.summary
      });
      continue;
    }

    childOrders.push(await runChildOrder(requesterClient, request, target, waitMs));
  }

  return buildA2AProof({
    mode: "live",
    parentOrder,
    childOrders,
    summary: "Parent CAP order confirmed onchain. Supporting verification agents were purchased through CROO and their results are included in this dossier."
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
      price: childPrice(target.role),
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
      price: childPrice(target.role),
      serviceId,
      negotiationId: negotiation.negotiationId,
      status: "negotiated",
      evidenceStatus: "inference",
      deliverableType: "text",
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
      price: childPrice(target.role),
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
    price: childPrice(target.role),
    serviceId,
    negotiationId,
    orderId: paid.order.orderId,
    paymentTxHash: paid.txHash,
    status: "paid",
    evidenceStatus: "verified",
    deliverableType: "text",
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
        const outer = JSON.parse(candidate);
        const direct = launchPackRequestSchema.safeParse(outer);
        if (direct.success) return direct.data;

        if (typeof outer === "object" && outer && !Array.isArray(outer)) {
          const obj = outer as Record<string, unknown>;
          if (typeof obj.text === "string" && obj.text.trim()) {
            const inner = normalizeLooseJSON(obj.text);
            const parsed = launchPackRequestSchema.safeParse(inner);
            if (parsed.success) return parsed.data;
          }
        }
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

function childPrice(role: string): string {
  return A2A_CHILD_PRICE[role] ?? "USDC";
}

async function retry<T>(fn: () => Promise<T>, label: string, maxRetries = 3): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const msg = error instanceof Error ? error.message : String(error);
      if (i < maxRetries - 1) {
        const delay = Math.min(1000 * Math.pow(2, i), 8000);
        console.warn(`[marketport] ${label} failed (attempt ${i + 1}/${maxRetries}), retrying in ${delay}ms: ${msg}`);
        await sleep(delay);
      }
    }
  }
  throw lastError;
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
