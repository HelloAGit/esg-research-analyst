import assert from 'node:assert/strict';
import compareDefault, { createCompareHandler } from '../api/compare.mjs';

function makeRes() {
  return {
    headers: {},
    setHeader(k, v) { this.headers[k] = v; },
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

// 1. Rejects non-POST
{
  const res = makeRes();
  await compareDefault({ method: 'GET', body: {} }, res);
  assert.equal(res.code, 405);
  assert.equal(res.headers['Cache-Control'], 'no-store');
}

// 2. Rejects identical companies
{
  const handler = createCompareHandler({ getClient: () => ({}) });
  const res = makeRes();
  await handler({ method: 'POST', body: { companyA: 'Microsoft', companyB: 'microsoft', period: 'FY 2024' } }, res);
  assert.equal(res.code, 400);
}

// 3. Reuses cached Company A, fetches only Company B in fast mode, blocks unsafe cached URLs, and synthesizes comparison
{
  const researchCalls = [];
  const mockResearch = async (ai, opts) => {
    researchCalls.push(opts);
    return {
      company: opts.company,
      period: opts.period,
      summary: `${opts.company} FY 2024 ESG overview.`,
      records: {
        0: { quote: 'Scope 1 was 500 tCO2e.', source: 'ESG Report', url: 'https://example.org/b', note: 'Complete.', live: true },
      },
      gaps: { 5: 'No corruption incident count reported.' },
      sources: [{ url: 'https://example.org/b', title: 'B ESG Report' }],
      researchedAt: '2026-01-01T00:00:00.000Z',
      fromCache: false,
    };
  };

  const mockAi = {
    interactions: {
      create: async (opts) => {
        assert.equal(opts.model, 'gemini-helium');
        assert.equal(opts.store, false);
        assert.equal(opts.generation_config?.thinking_level, 'low');
        return {
          output_text: JSON.stringify({
            overview: 'Both companies disclosed Scope 1 emissions for FY 2024.',
            pillars: [
              { pillar: 'Environmental', takeaway: 'Both reported Scope 1 metrics.' },
              { pillar: 'Social', takeaway: 'Limited social metrics provided.' },
              { pillar: 'Governance', takeaway: 'Governance incidents not fully reported.' },
            ],
            keyDifferences: ['Company A reused cached data while Company B was fetched live.'],
          }),
        };
      },
    },
  };

  const handler = createCompareHandler({ getClient: () => mockAi, researchCompany: mockResearch });
  const res = makeRes();
  await handler(
    {
      method: 'POST',
      body: {
        companyA: 'Microsoft',
        companyB: 'Apple',
        period: 'FY 2024',
        fast: true,
        cachedA: {
          summary: 'Cached summary',
          records: {
            0: { quote: 'Scope 1 was 100 tCO2e.', source: 'MS Report', url: 'javascript:alert(1)', note: 'Check Scope 3', live: true },
          },
          sources: [
            { url: 'https://example.org/a', title: 'MS ESG' },
            { url: 'javascript:bad', title: 'Evil' },
          ],
        },
      },
    },
    res,
  );

  assert.equal(res.code, 200);
  assert.equal(researchCalls.length, 1);
  assert.equal(researchCalls[0].company, 'Apple');
  assert.equal(researchCalls[0].fast, true);
  assert.equal(res.body.companyA.fromCache, true);
  assert.equal(res.body.companyA.records[0].url, '');
  assert.equal(res.body.companyA.sources.length, 1);
  assert.equal(res.body.companyB.fromCache, false);
  assert.match(res.body.comparison.overview, /Scope 1/);
  assert.equal(res.body.comparison.pillars.length, 3);
}

console.log('Compare API checks passed');
