"use client";

import type {
  A2AChildOrderStatus,
  CapOrderProof,
  ChecklistPriority,
  ComplianceWarning,
  LaunchPack,
  LaunchPackRequest,
  LaunchVerdict
} from "@marketport/shared";
import {
  AlertTriangle,
  ArrowRight,
  BadgeDollarSign,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Languages,
  Loader2,
  MapPinned,
  PackageCheck,
  ShieldCheck,
  Sparkles,
  Store,
  Truck
} from "lucide-react";
import { FormEvent, useMemo, useState } from "react";

type LaunchPackResponse = {
  launchPack?: LaunchPack;
  error?: string;
};

const initialForm: LaunchPackRequest = {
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

const loadingSteps = [
  "Checking product source",
  "Building market positioning",
  "Preparing A2A proof graph",
  "Writing CROO schema deliverable"
];

export function MarketPortStudio() {
  const [form, setForm] = useState<LaunchPackRequest>(initialForm);
  const [launchPack, setLaunchPack] = useState<LaunchPack | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/launch-pack", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form)
      });
      const payload = (await response.json()) as LaunchPackResponse;

      if (!response.ok || !payload.launchPack) {
        throw new Error(payload.error ?? "The launch dossier could not be created.");
      }

      setLaunchPack(payload.launchPack);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The launch dossier could not be created.");
    } finally {
      setIsLoading(false);
    }
  }

  const canSubmit = useMemo(() => {
    return (
      form.productName.trim().length >= 2 &&
      form.productDescription.trim().length >= 30 &&
      form.targetMarket.trim().length >= 2 &&
      form.targetLanguage.trim().length >= 2 &&
      form.marketplace.trim().length >= 2 &&
      form.category.trim().length >= 2 &&
      !isLoading
    );
  }, [form, isLoading]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <PackageCheck size={20} strokeWidth={2.4} />
            </span>
            <span>
              <span className="brand-name">MarketPort</span>
              <span className="brand-sub">A2A launch dossiers for sellers</span>
            </span>
          </div>
          <span className="cap-pill">
            <ShieldCheck size={15} />
            CROO A2A service
          </span>
        </div>
      </header>

      <main className="main-grid">
        <section className="panel form-panel" aria-labelledby="request-title">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Launch order</p>
              <h2 id="request-title">Test one market</h2>
            </div>
            <BadgeDollarSign size={22} aria-hidden="true" />
          </div>

          <form onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="productUrl">Product URL</label>
              <input
                id="productUrl"
                type="url"
                value={form.productUrl ?? ""}
                onChange={(event) => setForm((current) => ({ ...current, productUrl: event.target.value }))}
                placeholder="Optional public URL"
              />
            </div>

            <div className="field">
              <label htmlFor="productName">Product name</label>
              <input
                id="productName"
                type="text"
                value={form.productName}
                onChange={(event) => setForm((current) => ({ ...current, productName: event.target.value }))}
              />
            </div>

            <div className="field">
              <label htmlFor="productDescription">Product details</label>
              <textarea
                id="productDescription"
                value={form.productDescription}
                onChange={(event) => setForm((current) => ({ ...current, productDescription: event.target.value }))}
                placeholder="Materials, buyer, proof, fulfillment, packaging, constraints..."
              />
            </div>

            <div className="split-fields">
              <div className="field">
                <label htmlFor="targetMarket">Target market</label>
                <input
                  id="targetMarket"
                  type="text"
                  value={form.targetMarket}
                  onChange={(event) => setForm((current) => ({ ...current, targetMarket: event.target.value }))}
                />
              </div>

              <div className="field">
                <label htmlFor="targetLanguage">Language</label>
                <input
                  id="targetLanguage"
                  type="text"
                  value={form.targetLanguage}
                  onChange={(event) => setForm((current) => ({ ...current, targetLanguage: event.target.value }))}
                />
              </div>
            </div>

            <div className="split-fields">
              <div className="field">
                <label htmlFor="marketplace">Marketplace</label>
                <select
                  id="marketplace"
                  value={form.marketplace}
                  onChange={(event) => setForm((current) => ({ ...current, marketplace: event.target.value }))}
                >
                  <option value="Shopify">Shopify</option>
                  <option value="Amazon">Amazon</option>
                  <option value="Etsy">Etsy</option>
                  <option value="TikTok Shop">TikTok Shop</option>
                  <option value="Walmart Marketplace">Walmart Marketplace</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="category">Category</label>
                <input
                  id="category"
                  type="text"
                  value={form.category}
                  onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}
                />
              </div>
            </div>

            <div className="split-fields">
              <div className="field">
                <label htmlFor="brandTone">Brand tone</label>
                <input
                  id="brandTone"
                  type="text"
                  value={form.brandTone}
                  onChange={(event) => setForm((current) => ({ ...current, brandTone: event.target.value }))}
                />
              </div>

              <div className="field">
                <label htmlFor="priceUsd">Price USD</label>
                <input
                  id="priceUsd"
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.priceUsd ?? ""}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      priceUsd: event.target.value === "" ? undefined : Number(event.target.value)
                    }))
                  }
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="constraints">Launch constraints</label>
              <textarea
                id="constraints"
                value={form.constraints ?? ""}
                onChange={(event) => setForm((current) => ({ ...current, constraints: event.target.value }))}
                placeholder="Claims to avoid, fulfillment limits, required proof, support constraints..."
              />
            </div>

            <button className="primary-button" type="submit" disabled={!canSubmit}>
              {isLoading ? <Loader2 className="spinner" size={18} /> : <Sparkles size={18} />}
              Create launch dossier
            </button>

            {error ? <div className="error-box">{error}</div> : null}
          </form>
        </section>

        <section className="result-surface" aria-live="polite">
          {isLoading ? <LoadingState /> : launchPack ? <LaunchPackView launchPack={launchPack} /> : <EmptyState />}
        </section>
      </main>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="empty-state">
      <div className="empty-state-inner">
        <span className="empty-icon" aria-hidden="true">
          <Store size={25} />
        </span>
        <p className="eyebrow">Ready for a SKU</p>
        <h1>Buy a launch decision, not a chat transcript.</h1>
        <p className="muted tight">
          MarketPort turns one product and one target market into a CROO schema dossier with verdict, listing copy,
          evidence, and A2A order proof.
        </p>
      </div>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="empty-state">
      <div className="empty-state-inner">
        <span className="empty-icon" aria-hidden="true">
          <Loader2 className="spinner" size={25} />
        </span>
        <p className="eyebrow">Order in progress</p>
        <h1>Preparing the launch dossier</h1>
        <div className="loading-steps">
          {loadingSteps.map((step) => (
            <span className="loading-step" key={step}>
              <CheckCircle2 size={16} />
              {step}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function LaunchPackView({ launchPack }: { launchPack: LaunchPack }) {
  return (
    <>
      <div className="receipt-strip">
        <div className="receipt-item">
          <span className="receipt-label">CAP service</span>
          <span className="receipt-value">{launchPack.capService.serviceName}</span>
        </div>
        <div className="receipt-item">
          <span className="receipt-label">Price</span>
          <span className="receipt-value">
            {launchPack.capService.priceUsd} {launchPack.capService.currency}
          </span>
        </div>
        <div className="receipt-item">
          <span className="receipt-label">Child budget</span>
          <span className="receipt-value">{launchPack.capService.childAgentBudgetUsd} USDC</span>
        </div>
        <div className="receipt-item">
          <span className="receipt-label">SLA</span>
          <span className="receipt-value">{launchPack.capService.slaMinutes} min</span>
        </div>
      </div>

      <div className="pack-body">
        <div className="pack-hero">
          <div>
            <div className="status-row">
              <VerdictBadge verdict={launchPack.launchVerdict} />
              <span className="badge">
                <ShieldCheck size={14} />
                {launchPack.a2aProof.mode} A2A
              </span>
              <span className="badge">
                <ClipboardCheck size={14} />
                {launchPack.confidence} confidence
              </span>
              <span className="badge">
                <Languages size={14} />
                {launchPack.targetLanguage}
              </span>
            </div>
            <h1>{launchPack.headline}</h1>
            <p>{launchPack.positioning}</p>
          </div>
          <div className="score-box" aria-label={`Readiness score ${launchPack.readinessScore} out of 100`}>
            <span className="score-number">{launchPack.readinessScore}</span>
            <span className="score-label">Score</span>
          </div>
        </div>

        <div className="section-grid">
          <section className="section-block full-span">
            <h3>Launch verdict</h3>
            <div className="verdict-card">
              <VerdictBadge verdict={launchPack.launchVerdict} />
              <p>{launchPack.verdictReason}</p>
            </div>
          </section>

          <A2AProofSection launchPack={launchPack} />

          <section className="section-block full-span">
            <h3>Publishable listing draft</h3>
            <div className="listing-card">
              <p className="listing-title">{launchPack.publishableListing.title}</p>
              <p className="muted tight">{launchPack.publishableListing.subtitle}</p>
              <p>{launchPack.publishableListing.description}</p>
              <ul>
                {launchPack.publishableListing.bullets.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <div className="caption-card">
                <span>Ad hook</span>
                <p>{launchPack.publishableListing.adHook}</p>
              </div>
              <div className="caption-card">
                <span>Back-translation</span>
                <p>{launchPack.publishableListing.backTranslation}</p>
              </div>
              <div className="keyword-row" aria-label="Search keywords">
                {launchPack.publishableListing.searchKeywords.map((keyword) => (
                  <span className="keyword-chip" key={keyword}>
                    {keyword}
                  </span>
                ))}
              </div>
            </div>
          </section>

          <ListSection title="Buyer objections" items={launchPack.buyerObjections} />
          <ListSection title="Pricing notes" items={launchPack.pricingNotes} />

          <section className="section-block full-span">
            <h3>Ad captions</h3>
            <div className="caption-grid">
              {launchPack.adCaptions.map((caption) => (
                <article className="caption-card" key={caption.channel}>
                  <span>{caption.channel}</span>
                  <p>{caption.text}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="section-block">
            <h3>Marketplace checklist</h3>
            <div className="task-list">
              {launchPack.marketplaceChecklist.map((item) => (
                <div className="task-item" key={`${item.priority}-${item.label}`}>
                  <PriorityBadge priority={item.priority} />
                  <strong>{item.label}</strong>
                  <span className="muted">{item.detail}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="section-block">
            <h3>Compliance watchlist</h3>
            <div className="task-list">
              {launchPack.complianceWarnings.map((warning) => (
                <div className="task-item" key={`${warning.severity}-${warning.item}`}>
                  <WarningBadge warning={warning} />
                  <strong>{warning.item}</strong>
                  <span className="muted">{warning.rationale}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="evidence-list full-span">
            <h3>Evidence ledger</h3>
            {launchPack.marketEvidence.map((item) => (
              <div className="evidence-item" key={`${item.label}-${item.detail}`}>
                <span className={`evidence-status ${item.status}`}>{item.status}</span>
                <strong>{item.label}</strong>
                <span className="muted">{item.detail}</span>
                {item.sourceUrl ? (
                  <a className="source-link" href={item.sourceUrl} target="_blank" rel="noreferrer">
                    Source <ExternalLink size={12} />
                  </a>
                ) : null}
              </div>
            ))}
          </section>

          <ListSection title="Next actions" items={launchPack.nextActions} fullSpan />

          {launchPack.productUrl ? (
            <a className="ghost-button full-span" href={launchPack.productUrl} target="_blank" rel="noreferrer">
              Open product page
              <ArrowRight size={16} />
            </a>
          ) : null}
        </div>
      </div>
    </>
  );
}

function A2AProofSection({ launchPack }: { launchPack: LaunchPack }) {
  const parentOrder = launchPack.capOrder ?? launchPack.a2aProof.parentOrder;

  return (
    <section className="section-block full-span">
      <h3>A2A CAP proof</h3>
      <div className="proof-summary">
        <p>{launchPack.a2aProof.summary}</p>
        <div className="proof-metrics">
          <ProofStat label="Mode" value={launchPack.a2aProof.mode} />
          <ProofStat label="Counterparties" value={`${launchPack.a2aProof.realCounterpartyCount}/3`} />
          <ProofStat label="Real orders" value={String(launchPack.a2aProof.realOrderCount)} />
        </div>
      </div>

      {parentOrder ? <CapOrderView title="Parent order" order={parentOrder} /> : null}

      <div className="proof-grid">
        {launchPack.a2aProof.childOrders.map((order) => (
          <article className="proof-card" key={`${order.role}-${order.serviceName}`}>
            <ProofStatusBadge status={order.status} />
            <strong>{order.serviceName}</strong>
            <span className="muted">{order.summary}</span>
            <ProofLine label="Service" value={order.serviceId} />
            <ProofLine label="Negotiation" value={order.negotiationId} />
            <ProofLine label="Order" value={order.orderId} />
            <ProofLine label="Pay tx" value={order.paymentTxHash} />
            <ProofLine label="Deliver tx" value={order.deliveryTxHash} />
            {order.error ? <span className="proof-error">{order.error}</span> : null}
          </article>
        ))}
      </div>

      {launchPack.a2aProof.rewardEligibilityFlags.length > 0 ? (
        <div className="proof-flags">
          {launchPack.a2aProof.rewardEligibilityFlags.map((flag) => (
            <span className="mini-badge watch" key={flag}>
              {flag}
            </span>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function CapOrderView({ title, order }: { title: string; order: CapOrderProof }) {
  return (
    <div className="cap-order">
      <strong>{title}</strong>
      <ProofLine label="Status" value={order.status} always />
      <ProofLine label="Order" value={order.orderId} />
      <ProofLine label="Negotiation" value={order.negotiationId} />
      <ProofLine label="Chain order" value={order.chainOrderId} />
      <ProofLine label="Pay tx" value={order.payTxHash} />
      <ProofLine label="Deliver tx" value={order.deliverTxHash} />
    </div>
  );
}

function ProofStat({ label, value }: { label: string; value: string }) {
  return (
    <span className="proof-stat">
      <span>{label}</span>
      <strong>{value}</strong>
    </span>
  );
}

function ProofLine({
  label,
  value,
  always = false
}: {
  label: string;
  value?: string | undefined;
  always?: boolean;
}) {
  if (!value && !always) return null;
  return (
    <span className="proof-line">
      <span>{label}</span>
      <strong>{value || "none"}</strong>
    </span>
  );
}

function ListSection({ title, items, fullSpan = false }: { title: string; items: string[]; fullSpan?: boolean }) {
  return (
    <section className={`section-block${fullSpan ? " full-span" : ""}`}>
      <h3>{title}</h3>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

function VerdictBadge({ verdict }: { verdict: LaunchVerdict }) {
  return (
    <span className={`badge ${verdict}`}>
      <Truck size={14} />
      {formatVerdict(verdict)}
    </span>
  );
}

function ProofStatusBadge({ status }: { status: A2AChildOrderStatus }) {
  return <span className={`mini-badge ${proofStatusClass(status)}`}>{status.replaceAll("_", " ")}</span>;
}

function PriorityBadge({ priority }: { priority: ChecklistPriority }) {
  const labels: Record<ChecklistPriority, string> = {
    launch_blocker: "Blocker",
    recommended: "Recommended",
    nice_to_have: "Nice"
  };

  return <span className={`mini-badge ${priority}`}>{labels[priority]}</span>;
}

function WarningBadge({ warning }: { warning: ComplianceWarning }) {
  return (
    <span className={`mini-badge ${warning.severity}`}>
      {warning.severity === "action" ? <AlertTriangle size={12} /> : <MapPinned size={12} />}
      {warning.severity}
    </span>
  );
}

function formatVerdict(verdict: LaunchVerdict): string {
  const labels: Record<LaunchVerdict, string> = {
    ready: "Ready",
    fix_first: "Fix first",
    reject_market: "Reject market"
  };
  return labels[verdict];
}

function proofStatusClass(status: A2AChildOrderStatus): string {
  if (status === "delivered" || status === "paid") return "nice_to_have";
  if (status === "failed") return "action";
  return "watch";
}
