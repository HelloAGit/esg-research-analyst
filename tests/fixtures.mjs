import {coverageTopics,MISSING} from '../lib/schema.mjs'
// Synthetic test fixture only; never imported by production code.
export const research={
  company:{name:'Test Company',ticker:'TEST',headquarters:'Test country',operatingRegions:['Test region'],profile:'Synthetic test company.',evidenceIds:['e1']},
  executiveSummary:'A synthetic disclosure review.',kpis:[{name:'Scope 1',pillar:'E',value:'10 tonnes',period:'2025',evidenceIds:['e1']}],
  pillars:Object.fromEntries(Object.entries(coverageTopics).map(([p,topics])=>[p,topics.map((topic,i)=>({topic,status:i===0?'Disclosed':MISSING,summary:i===0?'Test disclosed evidence.':MISSING,evidenceIds:i===0?['e1']:[]}))])),
  frameworks:[{id:'law1',name:'Test framework',jurisdiction:'Test region',status:'Uncertain',rationale:'Test applicability uncertain.',evidenceIds:['e1']}],
  controversies:[],limitations:['Synthetic test evidence, not a real company report.']
}
export const analysis={gaps:[{id:'gap1',pillar:'E',topic:'Scope 3',policy:'Test target',reality:'Insufficient evidence.',riskType:'Disclosure gap',severity:'High',rationale:'Not found in reviewed evidence, not proof of no disclosure.',frameworkIds:['law1'],evidenceIds:[]}],readiness:[{frameworkId:'law1',status:'Further assessment needed',rationale:'Test thresholds unknown.'}],limitations:['No compliance verdict.']}
export const recommendations={recommendations:[{id:'rec1',title:'Test evidence plan',priority:'High',horizon:'Immediate / 0–6 Months',audience:'Corporate Leadership/Board',expectedImpact:'Improve disclosure completeness.',gapIds:['gap1'],frameworkIds:['law1'],nextSteps:['Assign a reporting owner.']}]}
recommendations.recommendations.push(
  {...recommendations.recommendations[0],id:'rec2',title:'Test investor diligence',audience:'Institutional Investors',horizon:'Medium-Term / 6–18 Months'},
  {...recommendations.recommendations[0],id:'rec3',title:'Test assurance program',horizon:'Long-Term / 18+ Months'}
)
export const metadata={groundingChunks:[{web:{uri:'https://example.org/report',title:'Synthetic report'}}],groundingSupports:[{segment:{text:'Test Company disclosed Scope 1 emissions of 10 tonnes in 2025.'},groundingChunkIndices:[0]}],webSearchQueries:['Test Company ESG'],searchEntryPoint:{renderedContent:'<a href="https://www.google.com/search?q=Test">Test search suggestion</a>'}}
