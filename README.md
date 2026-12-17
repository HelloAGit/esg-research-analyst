# Canopy | ESG Research Analyst

Create a company review, select a period, then record one primary-source quotation per topic. Include a document title, page and URL. Use Missing to plan follow-up research. Print / Save PDF includes all six topics. The opening example is fictional.

The checklist uses selected topics from [ESRS, 2023 text](https://eur-lex.europa.eu/eli/reg_del/2023/2772/oj/eng). It does not determine compliance, materiality, current reporting duties or ESG performance. Verify each quote, period and URL yourself. URLs are references only. No scraping or automatic source verification.

## Vercel

Use the repository root, Other preset, default commands and public output directory. Remove old framework/build overrides. No package installation required. Deploy this branch or merge into main when ready. A connected project may automatically deploy on merge.

Manual reviews work immediately. For optional AI, set these server environment variables in Vercel for the intended environment and redeploy.

- OPENAI_API_KEY — a billable OpenAI API key.
- ANALYSIS_TOKEN — a separate random secret generated with openssl rand -hex 32. Enter this token in Analyse excerpt. Never enter the OpenAI key in the page.
- OPENAI_MODEL — optional Responses API model with structured outputs, default gpt-4.1-mini.

AI sends the pasted text and topic to OpenAI. The server checks the returned quotation against the submitted text. Review the suggested note before saving. Saving replaces that topic's prior entry. Use only authorised content. Keep the token private and restrict deployment access and spending before sharing. This single-user tool has no team accounts or rate limits.

Reviews are stored in browser localStorage per origin. They do not sync across devices, preview URLs or production. Avoid confidential data on shared devices.

## Local checks

Run node tests/api.mjs and node tests/workflow.mjs for mocked tests. Serve the interface with python -m http.server 8765 -d public. In another terminal run python tests/ui.py with Python Playwright and its Chromium installed. For the server function use vercel dev with local environment variables instead of the static server.
