import {test} from 'node:test'
import assert from 'node:assert/strict'
import {demoCases,findDemoCase} from '../lib/demo-cases.ts'
import {researchSchema,analysisSchema,recommendationSchema,validateAnalysis,validateRecommendations,checkReferences,scorePillars} from '../lib/schema.mjs'
import {reportMarkdown} from '../lib/export.mjs'

test('four complete, source-linked historical cases use valid schemas and links',()=>{
 assert.deepEqual(demoCases.map(c=>c.id),['unilever','microsoft','siemens','orsted'])
 for(const c of demoCases) {
  assert.equal(c.mode,'demo');assert.equal(c.stage,'complete')
  assert.ok(c.esrsEvidence.length>=5)
  researchSchema.parse(c.research);analysisSchema.parse(c.analysis);recommendationSchema.parse(c)
  validateAnalysis(c.analysis,c.research,c.evidence);validateRecommendations(c,c.analysis,c.research)
  const evidence=new Set(c.evidence.map(e=>e.id)),sources=new Set(c.sources.map(s=>s.id))
  checkReferences([c.research.company,...c.research.kpis,...Object.values(c.research.pillars).flat()],evidence,'evidenceIds')
  checkReferences(c.evidence,sources,'sourceIds')
  assert.deepEqual(c.analysis.scores,scorePillars(c.research))
  for(const row of c.esrsEvidence){assert.ok(row.locator);assert.ok(row.assessment);assert.ok(evidence.has(row.id))}
  for(const p of ['E','S','G'])assert.equal(c.research.pillars[p].length,6)
  // Demo mappings are explicitly uncertain analyst lenses, never source-verified legal verdicts.
  assert.ok(c.research.frameworks.every(f=>f.status==='Uncertain'))
  const md=reportMarkdown(c)
  for(const section of ['HISTORICAL DEMO BASELINE','No live search performed','ESRS / ISSB Evidence Table','Analyst assessment','Disclosure scorecard','Actionable recommendations','Bibliography'])assert.ok(md.includes(section),`${c.id}: ${section}`)
  assert.ok(!md.includes('Source URLs are supplied by Google grounding'))
  for(const source of c.sources)assert.ok(md.includes(source.url))
 }
})
test('reporting-period and inventory caveats cannot silently regress',()=>{
 const ms=findDemoCase(' MSFT '),s=findDemoCase('Siemens AG'),o=findDemoCase('ORSTED'),u=findDemoCase('ULVR')
 assert.match(ms.reportingPeriod,/FY2023/)
 assert.match(ms.esrsEvidence.find(e=>e.id==='e5').disclosure,/on track as of January 2024/)
 assert.match(s.esrsEvidence.find(e=>e.id==='e3').disclosure,/Total Scope 3: 416,758.*Category 11.*397,520/)
 assert.match(o.esrsEvidence.find(e=>e.id==='e2').disclosure,/97% in 2024.*16 g/)
 assert.ok(o.research.limitations.some(l=>l.includes('does not prescribe that numerical ratio')))
 assert.ok(u.esrsEvidence.some(row=>row.disclosure.includes('−49% gross gender pay gap')))
 assert.equal(findDemoCase('unknown'),undefined)
})
