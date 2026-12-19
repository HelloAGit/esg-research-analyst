# Canopy | Live ESG Research Engine

Next.js App Router company research, disclosure analysis and linked recommendations. There is **no mock report or fallback data** in the live workflow. The previous manual evidence workspace remains at `/workspace/index.html`; its per-origin browser localStorage is unchanged. The separate Fireworks PR is not incorporated by this branch.

## Setup

1. `npm ci`
2. Copy `.env.example` to `.env.local` (ignored). Enter `GOOGLE_GENERATIVE_AI_API_KEY` locally and a separate random `ANALYSIS_TOKEN`, generated with `openssl rand -hex 32`. Do not commit either value, prefix them with `NEXT_PUBLIC_`, or enter the Google key in the app.
3. `npm run dev`. Open the app and expand **Research access & data privacy**. Enter only the separate research access token. Choose a framework, enter any company name/ticker, or select a real-company example.

On Vercel, open the project's **Environment Variables** page, add these two variables for the intended environments and select **Save**. New variables apply only to new deployments: redeploy after saving. Missing configuration returns a 503 naming the required variables; invalid app access returns 401. The Google key must have access to a billable Gemini model with Google Search grounding. The optional `GOOGLE_GENERATIVE_AI_MODEL` defaults to `gemini-2.5-flash`; use a model supporting both Search and structured JSON. Model/provider availability and quotas must be checked against your Google account.

The repository config sets the Next.js framework, `npm run build`, and `.next` output, replacing the old Other/public static configuration. Deploy this branch as a preview before merging. No production promotion is performed by opening the PR.

## Server pipeline

- **POST `/api/research`** — `{company, framework: "Auto" | "ISSB" | "GRI" | "CSRD/ESRS"}`. A Google Search-grounded prose call gathers company filings, ESG policies, applicable current regulation and controversy signals in the last 24 months. A separate structured-output call receives only the passages connected to Google grounding source IDs; uncited dossier prose is not passed into synthesis. Returns company profile, KPIs, six fixed disclosure topics per pillar, framework assessments, controversies, limitations, sources, evidence and a signed envelope.
- **POST `/api/analyze`** — `{envelope}` from research. Assesses gaps, policy-vs-reality discrepancies, greenwashing signals and regulatory readiness. The server computes equal-weight disclosure scores, not ESG performance scores: each of six topics scores 1 (Disclosed), 0.5 (Partial), or 0 (not found); multiply the mean by 100. High ≥75, Moderate ≥40, Low <40. A zero is possible when no topics are substantiated.
- **POST `/api/recommend`** — `{envelope}` from analysis. Produces prioritized next steps by audience and horizon, each linked to an existing gap or framework ID.

All three require `Authorization: Bearer <ANALYSIS_TOKEN>`. Their App Router handlers export `maxDuration = 60`, run on Node, and use a shared 55-second upstream deadline **per stage**. The first stage contains two calls sharing that deadline; slow searches can fail honestly and be retried. Requests default to JSON. The browser requests `application/x-ndjson`: responses stream server progress, heartbeats and either a final result or explicit error. The next stage starts only after the previous server result arrives. Cancellation aborts the browser fetch; a provider may still bill already-started work.

Signed HMAC envelopes expire after two hours and prevent the client from modifying evidence or skipping/reordering stages. They are not encrypted: public research data remains visible to the browser. Reports and access tokens live only in page memory; reload clears them. Signed envelopes are bearer-like research capabilities: keep them private.

## Evidence integrity and limitations

- No metrics are estimated. Unavailable values use **Not Disclosed in Public Filings**. Even a model-returned KPI is replaced with this marker unless its exact value occurs in its cited grounded evidence passage.
- Google grounding must return both source chunks and connected evidence supports. Empty grounding, malformed output, invented reference IDs and unlinked recommendations fail closed. Only HTTPS source links without embedded credentials are accepted. No arbitrary URL is fetched by this app.
- These are **Google-grounded source URLs**, sometimes Google redirect links, **not independently audited sources**. Grounded passages are generated statements, not verified verbatim filing quotations. Exact passage matching cannot prove a number is in the underlying filing. Users must inspect originals, entity identity, period, units, scope and current legal status. AI summaries and qualitative judgments can still be wrong.
- The six-topic rubric measures evidence found in this research run, not every possible disclosure. Missing search evidence is not proof that a disclosure does not exist, and definitely not a compliance verdict. Framework selection is a preference, not proof that a rule applies. Prompts require current applicability thresholds, entity/region coverage, dates and uncertainty.
- The dashboard provides linked inline evidence citations and a bibliography. Provider Search suggestions are displayed in an isolated sandboxed iframe; its HTML cannot execute scripts or access the parent app.
- Markdown export includes all findings, gaps, readiness, recommendations, evidence passages and source URLs. Print/Save PDF uses print CSS to include all three tabs, recommendations hidden by filters and the evidence register, not just the active view.
- This is a single-user/shared-token app, **not production-grade multi-tenant authentication or rate limiting**. Protect the deployment, share the token only with authorized users and set provider spending quotas. Each authorized run incurs multiple provider calls. No API credentials or raw provider errors are logged. Do not submit confidential information.
- The legacy manual `/api/analyse` adapter preserves the old OpenAI excerpt tool and separate token check; it is independent of the new Google workflow and still needs its own legacy provider configuration.

## Checks

- `npm test` — engine, streaming, provenance, request validation, provider failure handling, signing/tamper checks and existing manual-workspace tests; provider calls are mocked.
- `npm run build` — production build.
- `npx playwright install chromium`, then `npm run build && npx playwright test` — runs against a local production server on port 3100. Checks real missing-configuration handling, responsive layout, cancellation, and a **synthetic mocked** three-stage report, citations, filters, Markdown download and full printable content. Synthetic fixtures are tests only, never imported into production.

A successful authenticated, Google-grounded real-company run requires configured credentials and provider network access. Mocked tests and missing-key responses do not prove live model availability, grounding quality, latency or billing.
