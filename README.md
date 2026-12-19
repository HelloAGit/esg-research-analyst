# Canopy | Live ESG Research Engine

Next.js App Router company research, disclosure analysis and linked recommendations. The live workflow has **no mock fallback**. A separate, clearly labeled Demo Mode loads curated historical company cases instantly without credentials. The previous manual evidence workspace remains at `/workspace/index.html`; its per-origin browser localStorage is unchanged. The separate Fireworks PR is not incorporated by this branch.

## Setup

1. `npm ci`
2. Copy `.env.example` to `.env.local` (ignored). Enter `GOOGLE_GENERATIVE_AI_API_KEY` locally and a separate random `ANALYSIS_TOKEN`, generated with `openssl rand -hex 32`. Do not commit either value, prefix them with `NEXT_PUBLIC_`, or enter the Google key in the app.
3. `npm run dev`. Open the app and expand **Research access & data privacy**. Enter only the separate research access token. Choose **Live Research** for any company/ticker and framework preference, or use **Demo Mode** for an instant curated company case without any credentials.

On Vercel, open the project's **Environment Variables** page, add these two variables for the intended environments and select **Save**. New variables apply only to new deployments: redeploy after saving. Missing configuration returns a 503 naming the required variables; invalid app access returns 401. The Google key must have access to a billable Gemini model with Google Search grounding. The optional `GOOGLE_GENERATIVE_AI_MODEL` defaults to `gemini-2.5-flash`; use a model supporting both Search and structured JSON. Model/provider availability and quotas must be checked against your Google account.

The repository config sets the Next.js framework, `npm run build`, and `.next` output, replacing the old Other/public static configuration. Deploy this branch as a preview before merging. No production promotion is performed by opening the PR.

## Instant demonstration cases

`lib/demo-cases.ts` contains four full pre-computed datasets: Unilever PLC, Microsoft Corporation, Siemens AG and Ørsted A/S. Each includes a company report, ESRS/ISSB evidence table, source-section references, disclosure coverage scorecard, policy/reality risk analysis, framework-readiness caveats and six linked recommendations across both audiences and three horizons.

- **Demo Mode** is the default. Company cards show sector, region and archetype. Selecting one performs no API request and requires no key or access token. Names and tickers also resolve in the demo search form. Unknown companies prompt the user to choose Live Research rather than fabricating a baseline.
- **Live Research** changes the cards into fresh-search shortcuts. **Re-run Live Web Search** on a demo explicitly starts the live pipeline for that company using the framework selector. It still requires valid credentials and never falls back to static content if a request fails.
- Demos are labeled historical throughout the dashboard and Markdown/print export. They do not animate fake agent progress, impersonate a fresh controversy scan, or claim current legal applicability. Standard mappings and recommendations are analyst interpretations, not company commitments or compliance certifications. Missing topics mean absent from the curated evidence pack, not absent from all public filings.
- Switching cases resets tabs and recommendation filters. The fixed baseline mapping does not change when a framework preference is selected for a future live run.

### Primary sources and corrections

The following source documents were reviewed on December 19, 2026. Source sections are recorded per evidence row. All four datasets retain explicit reporting-period and inventory-boundary caveats:

- [Microsoft 2024 Environmental Sustainability Report](https://cdn-dynmedia-1.microsoft.com/is/content/microsoftcorp/microsoft/msc/documents/presentations/CSR/Microsoft-2024-Environmental-Sustainability-Report.pdf): **reports FY2023**, not FY2024. The requested +29.1% total / +30.9% Scope 3 / −6.3% operational figures, 19.8 GW and 5,015,019 tonnes contracted removals belong to FY2023. Renewable energy by 2025 is distinct from the 2030 hourly 100/100/0 goal. The report says its water-intensity goal was **on track as of January 2024**, so the demo does not repeat the proposed blanket “water off-track” assertion. Board oversight is sourced to Appendix A; compensation alignment remains an explicit due-diligence question.
- [Siemens Sustainability Report 2024](https://assets.new.siemens.com/siemens/assets/api/uuid:cf240c4d-2e09-42ee-9ed8-752a47ab924f/sustainability-report-2024.pdf): **416,758 kt is total Scope 3**; Category 11 is **397,520 kt**. Scope 2 is **94 kt market-based** or **667 kt location-based**. DEGREE reduction/learning/top-management figures exclude Healthineers. The **144 Mt avoided-emissions** figure excludes Innomotics and is not an inventory offset. FY2024 describes preparation for a CSRD statement beginning FY2025.
- [Ørsted Annual Report 2024](https://cdn.orsted.com/-/media/annual2024/orsted-annual-report-2024.pdf): FY2024 actuals are **97% renewable generation** and **16 g CO₂e/kWh** operational intensity; **99%** and **10 g** are 2025 ambitions. A **98%** reduction uses the **2006** baseline; the target table also expresses the 10 g target as **93% versus 2018**. The **3:1 severity/likelihood** weighting is the company's implementation, not an ESRS-prescribed numerical ratio. Gas-sales emissions and intensity measures excluding gas sales are kept separate. Vessel emissions are a proposed diligence/transition area, not asserted to dominate Scope 1–2. Steel offtake, project impairments and gas exposure have separate evidence rows.
- [Unilever Annual Report and Accounts 2024](https://www.unilever.com/files/unilever-annual-report-and-accounts-2024.pdf): the original Own Workforce remuneration table reports **−49% unadjusted gender pay gap**, meaning higher mean pay for women, with role/grade/geographic composition context. This is not evidence of like-for-like pay equity. FLAG and energy/industrial Scope 3 target categories and baselines remain separate.

Demos add no credentials, requests, regulatory conclusions or fabricated metrics. A historical dataset is not a substitute for current filings or a live research run.

## Server pipeline

- **POST `/api/research`** — `{company, framework: "Auto" | "ISSB" | "GRI" | "CSRD/ESRS"}`. A Google Search-grounded prose call gathers company filings, ESG policies, applicable current regulation and controversy signals in the last 24 months. A separate structured-output call receives only the passages connected to Google grounding source IDs; uncited dossier prose is not passed into synthesis. Returns company profile, KPIs, six fixed disclosure topics per pillar, framework assessments, controversies, limitations, sources, evidence and a signed envelope.
- **POST `/api/analyze`** — `{envelope}` from research. Assesses gaps, policy-vs-reality discrepancies, greenwashing signals and regulatory readiness. The server computes equal-weight disclosure scores, not ESG performance scores: each of six topics scores 1 (Disclosed), 0.5 (Partial), or 0 (not found); multiply the mean by 100. High ≥75, Moderate ≥40, Low <40. A zero is possible when no topics are substantiated.
- **POST `/api/recommend`** — `{envelope}` from analysis. Produces prioritized next steps by audience and horizon, each linked to an existing gap or framework ID.

All three require `Authorization: Bearer <ANALYSIS_TOKEN>`. Their App Router handlers export `maxDuration = 60`, run on Node, and use a shared 55-second upstream deadline **per stage**. The first stage contains two calls sharing that deadline; slow searches can fail honestly and be retried. Temporary Google HTTP 500/502/503/504 failures receive at most two retries with exponential backoff and jitter, within the same stage deadline. Other provider rejections are not automatically retried; HTTP 402 explicitly requires checking Google billing/credits. Safe server diagnostics record only model, HTTP status, Search usage and attempt number—not keys, prompts or upstream response bodies. Requests default to JSON. The browser requests `application/x-ndjson`: responses stream server progress, heartbeats and either a final result or explicit error. The next stage starts only after the previous server result arrives. Cancellation aborts the browser fetch; a provider may still bill already-started work.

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

- `npm test` — demo schema/reference/period/export checks, engine, streaming, provenance, request validation, provider failure handling, signing/tamper checks and existing manual-workspace tests; provider calls are mocked.
- `npm run build` — production build and TypeScript checks.
- `npm run typecheck` — TypeScript validation for the demo module.
- `npx playwright install chromium`, then `npm run build && npx playwright test` — runs against a local production server on port 3100. Checks instant loading of all four real-source demos without API requests, case-switch filter reset, ticker aliases, historical export/print labels, explicit live rerun, real missing-configuration handling, responsive layout, cancellation, and a **synthetic mocked** live three-stage report. Synthetic fixtures are tests only, never imported into production.

A successful authenticated, Google-grounded real-company run requires configured credentials and provider network access. Mocked tests and missing-key responses do not prove live model availability, grounding quality, latency or billing.
