import {z} from 'zod'
export const MISSING = 'Not Disclosed in Public Filings'
const text = z.string().min(1).max(3000)
const ids = z.array(z.string().max(40)).max(20)
export const pillar = z.enum(['E','S','G'])
export const coverageTopics = {
  E: ['Scope 1 and 2 emissions','Scope 3 emissions','Net-zero target and interim milestones','Energy and renewable electricity','Water and biodiversity','External environmental assurance'],
  S: ['Workforce diversity and DEI','Health and safety','Human rights policy','Supply chain due diligence','Labor rights and remediation','Social assurance and outcomes'],
  G: ['Board ESG oversight','Board independence','Executive ESG incentives','Ethics and anti-corruption','Risk and internal controls','Reporting and assurance governance']
}
const finding = z.object({topic: text, status:z.enum(['Disclosed','Partial','Not Disclosed in Public Filings']), summary:text, evidenceIds:ids})
export const researchSchema = z.object({
  company: z.object({name:text,ticker:text,headquarters:text,operatingRegions:z.array(text).max(15),profile:text,evidenceIds:ids}),
  executiveSummary:text,
  kpis:z.array(z.object({name:text,pillar,value:text,period:text,evidenceIds:ids})).max(25),
  pillars:z.object({E:z.array(finding).length(6),S:z.array(finding).length(6),G:z.array(finding).length(6)}),
  frameworks:z.array(z.object({id:z.string().regex(/^law[0-9]+$/),name:text,jurisdiction:text,status:z.enum(['Potentially applicable','Applicable per cited source','Voluntary','Uncertain']),rationale:text,evidenceIds:ids})).max(12),
  controversies:z.array(z.object({title:text,date:z.iso.date(),status:text,summary:text,evidenceIds:ids})).max(12),
  limitations:z.array(text).min(1).max(15)
})
export const analysisSchema = z.object({
  gaps:z.array(z.object({id:z.string().regex(/^gap[0-9]+$/),pillar,topic:text,policy:text,reality:text,riskType:z.enum(['Disclosure gap','Greenwashing signal','Regulatory readiness']),severity:z.enum(['High','Medium','Low']),rationale:text,frameworkIds:ids,evidenceIds:ids})).min(1).max(25),
  readiness:z.array(z.object({frameworkId:z.string(),status:z.enum(['Evidence available','Further assessment needed','Insufficient evidence']),rationale:text})).max(12),
  limitations:z.array(text).min(1).max(10)
})
export const recommendationSchema = z.object({
  recommendations:z.array(z.object({id:z.string().regex(/^rec[0-9]+$/),title:text,priority:z.enum(['High','Medium','Low']),horizon:z.enum(['Immediate / 0–6 Months','Medium-Term / 6–18 Months','Long-Term / 18+ Months']),audience:z.enum(['Corporate Leadership/Board','Institutional Investors']),expectedImpact:text,gapIds:ids,frameworkIds:ids,nextSteps:z.array(text).min(1).max(6)})).min(1).max(18)
})
export function scorePillars(research) {
  return Object.entries(research.pillars).map(([pillar,findings])=>{
    const disclosed=findings.filter(x=>x.status==='Disclosed').length
    const partial=findings.filter(x=>x.status==='Partial').length
    const score=Math.round((disclosed+partial*0.5)/6*100)
    return {pillar,score,maturity:score>=75?'High':score>=40?'Moderate':'Low',rationale:`${disclosed}/6 disclosed, ${partial}/6 partial; remaining topics not found. Equal-weight disclosure coverage: disclosed = 1, partial = 0.5, unavailable = 0. Not an ESG performance or legal compliance rating.`}
  })
}
export function checkReferences(items, valid, field) {
  for(const item of items) for(const id of item[field]||[]) if(!valid.has(id)) throw new Error('Invalid evidence reference')
}
export function validateResearch(data, evidence, asOf=new Date().toISOString().slice(0,10)) {
  const cutoff=new Date(asOf);cutoff.setUTCFullYear(cutoff.getUTCFullYear()-2)
  if(data.controversies.some(c=>c.date>asOf || new Date(c.date)<cutoff)) throw new Error('Controversy outside research window')
  const valid=new Set(evidence.map(e=>e.id))
  const claims=[data.company,...data.kpis,...data.frameworks,...data.controversies,...Object.values(data.pillars).flat()]
  checkReferences(claims,valid,'evidenceIds')
  for(const [p,topics] of Object.entries(coverageTopics)) {
    data.pillars[p].forEach((f,i)=>{
      if(f.topic!==topics[i]) throw new Error('Invalid coverage topic')
      if(f.status!==MISSING&&!f.evidenceIds.length) throw new Error('Uncited finding')
      if(f.status===MISSING) f.summary=MISSING
    })
  }
  if(!data.company.evidenceIds.length) throw new Error('Unresolved company')
  for(const item of [...data.frameworks,...data.controversies]) if(!item.evidenceIds.length) throw new Error('Uncited claim')
  for(const kpi of data.kpis) {
    if(kpi.value!==MISSING && (!kpi.evidenceIds.length || !kpi.evidenceIds.some(id=>evidence.find(e=>e.id===id)?.text.includes(kpi.value)))) {
      kpi.value=MISSING
      kpi.period=MISSING
      kpi.evidenceIds=[]
    }
  }
  if(new Set(data.frameworks.map(f=>f.id)).size!==data.frameworks.length) throw new Error('Duplicate framework ID')
  return data
}
export function validateAnalysis(data,research,evidence) {
  const laws=new Set(research.frameworks.map(f=>f.id))
  checkReferences(data.gaps,laws,'frameworkIds')
  checkReferences(data.gaps,new Set(evidence.map(e=>e.id)),'evidenceIds')
  if(data.readiness.some(x=>!laws.has(x.frameworkId))) throw new Error('Unknown framework')
  if(data.readiness.length!==laws.size || new Set(data.readiness.map(x=>x.frameworkId)).size!==laws.size) throw new Error('Incomplete readiness assessment')
  if(new Set(data.gaps.map(g=>g.id)).size!==data.gaps.length) throw new Error('Duplicate gap ID')
  return data
}
export function validateRecommendations(data,analysis,research) {
  checkReferences(data.recommendations,new Set(analysis.gaps.map(g=>g.id)),'gapIds')
  checkReferences(data.recommendations,new Set(research.frameworks.map(f=>f.id)),'frameworkIds')
  if(data.recommendations.some(r=>!r.gapIds.length&&!r.frameworkIds.length)) throw new Error('Unlinked recommendation')
  if(new Set(data.recommendations.map(r=>r.id)).size!==data.recommendations.length) throw new Error('Duplicate recommendation ID')
  if(new Set(data.recommendations.map(r=>r.audience)).size!==2 || new Set(data.recommendations.map(r=>r.horizon)).size!==3) throw new Error('Incomplete recommendation coverage')
  return data
}
