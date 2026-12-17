# Canopy | ESG Research Analyst

Create a company review, select a period, then record one primary-source quotation per topic. Include a document title, page and URL. Use Missing to plan follow-up research. Print / Save PDF includes all six topics. The opening example is fictional.

The checklist uses selected topics from [ESRS, 2023 text](https://eur-lex.europa.eu/eli/reg_del/2023/2772/oj/eng). It does not determine compliance, materiality, current reporting duties or ESG performance. Verify each quote, period and URL yourself. URLs are references only. No scraping or automatic source verification.

## Vercel

Use the repository root, Other preset, default commands and public output directory. Remove old framework/build overrides. No package installation required. Deploy this branch or merge into main when ready. A connected project may automatically deploy on merge.

Manual reviews work immediately. For optional AI, set these server environment variables in Vercel for the intended environment and redeploy.

- ANTHROPIC_AUTH_TOKEN — your Fireworks API key, not an Anthropic key. Enter it directly in Vercel; do not commit or share it. Rotate any key previously shared in chat.
- ANTHROPIC_BASE_URL — https://api.fireworks.ai/inference (also the default). Only this base URL is accepted; do not append /v1. The route calls /v1/messages using native fetch, so no SDK installation is required.
- NEXUS_MODEL — optional Nexus model, default auto.
- ANALYSIS_TOKEN — a separate random secret generated with openssl rand -hex 32. Enter this token in Analyse excerpt. Never enter the Fireworks key in the page.

Set these for Production, Preview and Development as needed, then deploy this change. The route does not read OPENAI_API_KEY, OPENAI_MODEL or ANTHROPIC_API_KEY and has no direct OpenAI fallback. Existing deployments keep their old code and environment until redeployed.

AI sends the pasted text and topic to Fireworks AI Nexus. With only a Fireworks key, auto uses Fireworks open models; account-level Provider Keys can enable Anthropic/OpenAI models with separate provider billing. To require Fireworks-hosted billing only, restrict Auto to open models in Nexus or set NEXUS_MODEL to an available Fireworks-hosted model. See [Nexus Auto](https://docs.fireworks.ai/nexus/auto) and [Anthropic API compatibility](https://docs.fireworks.ai/tools-sdks/anthropic-compatibility).

After an authenticated analysis, server logs record `Fireworks usage` with the served model and available token counts, not the excerpt or keys. Provider failures record the upstream HTTP status (for example 401 or 404); timeouts return 504 after a 25-second deadline within the function's 30-second limit. A successful build alone does not verify the key, billing, model access or live inference: deploy, submit an authorised test excerpt with ANALYSIS_TOKEN, and check the result, runtime logs and Fireworks usage. Missing secrets return 503 without calling Fireworks.

The server checks the returned quotation against the submitted text. Review the suggested note before saving. Saving replaces that topic's prior entry. Use only authorised content. Keep the token private and restrict deployment access and spending before sharing. This single-user tool has no team accounts or rate limits.

Reviews are stored in browser localStorage per origin. They do not sync across devices, preview URLs or production. Avoid confidential data on shared devices.

## Local checks

Run node tests/api.mjs and node tests/workflow.mjs for mocked tests. Serve the interface with python -m http.server 8765 -d public. In another terminal run python tests/ui.py with Python Playwright and its Chromium installed. For the server function use vercel dev with local environment variables instead of the static server.
