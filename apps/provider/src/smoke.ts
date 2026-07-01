import assert from "node:assert/strict";
import { buildCapOrderProof, buildLaunchPack, buildPreviewA2AProof, type LaunchPackRequest } from "@marketport/shared";

const request: LaunchPackRequest = {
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

const parentOrder = buildCapOrderProof({
  status: "completed",
  orderId: "smoke_parent_order",
  negotiationId: "smoke_parent_negotiation",
  price: "0.01 USDC",
  paymentToken: "USDC",
  payTxHash: "smoke_pay_tx"
});

const launchPack = buildLaunchPack(request, {
  now: new Date("2026-06-29T00:00:00.000Z"),
  capOrder: parentOrder,
  a2aProof: buildPreviewA2AProof("demo", parentOrder)
});

assert.equal(launchPack.capService.serviceName, "MarketPort Launch Desk");
assert.equal(launchPack.capService.deliverableType, "schema");
assert.equal(launchPack.capService.currency, "USDC");
assert.equal(launchPack.a2aProof.childOrders.length, 3);
assert.equal(launchPack.a2aProof.mode, "demo");
assert.equal(launchPack.capOrder?.orderId, "smoke_parent_order");
assert.ok(["ready", "fix_first", "reject_market"].includes(launchPack.launchVerdict));
assert.ok(JSON.stringify(launchPack).includes("Product Evidence Agent"));

console.log("MarketPort launch dossier smoke check passed.");
