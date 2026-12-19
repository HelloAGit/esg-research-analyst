import assert from 'node:assert/strict';
import researchDefault, { createResearchHandler } from '../api/research.mjs';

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
  await researchDefault({ method: 'GET', body: {} }, res);
  assert.equal(res.code, 405);
  assert.equal(res.headers['Cache-Control'], 'no-store');
}

// 2. Rejects missing GEMINI_API_KEY
{
  const prev = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  const res = makeRes();
  await researchDefault({ method: 'POST', body: { company: 'Acme', period: 'FY 2024' } }, res);
  assert.equal(res.code, 503);
  if (prev !== undefined) process.env.GEMINI_API_KEY = prev;
}

// 3. Rejects invalid inputs
{
  const handler = createResearchHandler({ getClient: () => ({}) });
  const res = makeRes();
  await handler({ method: 'POST', body: { company: '   ', period: 'FY 2024' } }, res);
  assert.equal(res.code, 400);
}

// 4. Parses structured findings, blocks unsafe URLs, extracts grounded citations
{
  const mockAi = {
    interactions: {
      create: async (opts) => {
        assert.equal(opts.model, 'gemini-helium');
        assert.equal(opts.store, false);
        assert.deepEqual(opts.tools, [{ type: 'google_search' }]);
        return {
          output_text: JSON.stringify({
            summary: 'Acme disclosed FY 2024 Scope 1-3 emissions and net-zero targets.',
            findings: [
              {
                index: 0,
                found: true,
                quote: 'Scope 1 emissions were 12,400 tCO2e in FY 2024.',
                source: 'Acme 2024 Sustainability Report',
                url: 'https://example.org/acme-2024.pdf',
                note: 'Verify Scope 3 category breakdown.',
              },
              {
                index: 1,
                found: true,
                quote: 'Net-zero by 2040 target.',
                source: 'Climate Page',
                url: 'javascript:alert(1)',
                note: 'Check interim milestones.',
              },
              {
                index: 5,
                found: false,
                quote: '',
                source: '',
                url: '',
                note: 'No confirmed corruption incident disclosure located for FY 2024.',
              },
            ],
          }),
          steps: [
            {
              type: 'model_output',
              content: [
                {
                  type: 'text',
                  text: '...',
                  annotations: [
                    { type: 'url_citation', url: 'https://example.org/acme-2024.pdf', title: 'Acme 2024 ESG' },
                    { type: 'url_citation', url: 'javascript:bad', title: 'Bad' },
                  ],
                },
              ],
            },
          ],
        };
      },
    },
  };

  const handler = createResearchHandler({ getClient: () => mockAi });
  const res = makeRes();
  await handler({ method: 'POST', body: { company: 'Acme', period: 'FY 2024' } }, res);
  assert.equal(res.code, 200);
  assert.equal(res.body.company, 'Acme');
  assert.equal(res.body.period, 'FY 2024');
  assert.equal(res.body.records[0].url, 'https://example.org/acme-2024.pdf');
  assert.equal(res.body.records[1].url, '');
  assert.equal(res.body.records[5], undefined);
  assert.match(res.body.gaps[5], /No confirmed corruption/);
  assert.equal(res.body.sources.length, 1);
  assert.equal(res.body.sources[0].url, 'https://example.org/acme-2024.pdf');
}

console.log('Research API checks passed');
