'use client'
import {useRef,useState} from 'react'
import {reportMarkdown} from '../lib/export.mjs'
import {readProgress} from '../lib/progress.mjs'
import {demoCases,findDemoCase} from '../lib/demo-cases.ts'
const stages=['Gathering Corporate & Regulatory Sources','Auditing Policies & ESG Gaps','Drafting Report & Recommendations']
const names={E:'Environmental',S:'Social',G:'Governance'}
export default function Home() {
  const [company,setCompany]=useState('')
  const [mode,setMode]=useState('demo')
  const [framework,setFramework]=useState('Auto')
  const [token,setToken]=useState('')
  const [step,setStep]=useState(-1)
  const [busy,setBusy]=useState(false)
  const [progress,setProgress]=useState('')
  const [error,setError]=useState('')
  const [data,setData]=useState(null)
  const [tab,setTab]=useState('report')
  const [audience,setAudience]=useState('All')
  const [horizon,setHorizon]=useState('All')
  const [priority,setPriority]=useState('All')
  const controller=useRef(null)
  function loadDemo(demo) {
    setCompany(demo.research.company.name);setData(structuredClone(demo));setError('');setTab('report');setStep(-1)
    setAudience('All');setHorizon('All');setPriority('All')
  }
  async function run(event,example,forceLive=false) {
    event?.preventDefault()
    const query=example||company
    if(!query.trim()||busy)return
    if(mode==='demo'&&!forceLive) {
      const demo=findDemoCase(query)
      if(demo)loadDemo(demo)
      else setError('Choose a curated demo company below, or switch to Live Research for any company or ticker.')
      return
    }
    setMode('live');setAudience('All');setHorizon('All');setPriority('All')
    setCompany(query);setError('');setData(null);setBusy(true);setTab('report');setStep(0)
    const abort=new AbortController();controller.current=abort
    let envelope
    try {
      for(const [i,stage] of ['research','analyze','recommend'].entries()) {
        setStep(i);setProgress('Connecting…')
        const response=await fetch(`/api/${stage}`,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/x-ndjson',Authorization:`Bearer ${token}`},body:JSON.stringify(i?{envelope}:{company:query,framework}),signal:AbortSignal.any([abort.signal,AbortSignal.timeout(62000)])})
        const result=await readProgress(response,setProgress)
        envelope=result.envelope
        if(i===2)setData(result.data)
      }
      setStep(3)
    } catch(err){setError(abort.signal.aborted?'Research cancelled. No report was generated.':err.name==='TimeoutError'?'The research request timed out. Please retry.':err.message);setStep(-1)}
    finally{setBusy(false);controller.current=null}
  }
  function download() {
    const blob=new Blob([reportMarkdown(data)],{type:'text/markdown;charset=utf-8'})
    const url=URL.createObjectURL(blob),a=document.createElement('a')
    a.href=url;a.download=`${data.research.company.name.replace(/[^a-z0-9-]/gi,'-')}-ESG.md`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  function citations(item) {
    return <span className="citations">{(item.evidenceIds||[]).map(id=>{
      const evidence=data.evidence.find(e=>e.id===id)
      return evidence?.sourceIds.map(sid=>{const source=data.sources.find(s=>s.id===sid);return source?<a key={`${id}-${sid}`} href={source.url} target="_blank" rel="noopener noreferrer" title={`${evidence.text} — ${source.title}`}>[{id}/{sid}]</a>:null})
    })}</span>
  }
  const r=data?.research,a=data?.analysis
  return <>
    <header><nav><a className="brand" href="/">◧ Canopy<span>RESEARCH INTELLIGENCE</span></a><a href="/workspace/index.html">Manual evidence workspace ↗</a></nav></header>
    <main>
      <section className="hero no-print"><div className="eyebrow">EVIDENCE FIRST. DECISIONS SECOND.</div><h1>A clearer view of<br/><em>corporate responsibility.</em></h1><p className="lead">Research real companies. Audit ESG disclosures. Turn evidence into a practical action plan.</p>
        <div className="mode-toggle" role="group" aria-label="Research mode"><button type="button" aria-pressed={mode==='demo'} disabled={busy} onClick={()=>setMode('demo')}>Demo Mode</button><button type="button" aria-pressed={mode==='live'} disabled={busy} onClick={()=>setMode('live')}>Live Research</button><span>{mode==='demo'?'Instant historical baseline · no API key or web search':'Fresh web search · requires research access'}</span></div>
        <form onSubmit={run} className="searchbox"><label className="company-label">Company name or stock ticker<input required minLength={2} maxLength={160} placeholder="e.g. Microsoft or MSFT" value={company} onChange={e=>setCompany(e.target.value)} disabled={busy}/></label><label>Reporting framework<select value={framework} onChange={e=>setFramework(e.target.value)} disabled={busy||mode==='demo'}>{['Auto','ISSB','GRI','CSRD/ESRS'].map(f=><option key={f}>{f}</option>)}</select></label><button className="primary" disabled={busy}>{busy?'Researching…':mode==='demo'?'Load demo →':'Research company →'}</button></form>
        <div className="demo-selectors" role="group" aria-label="Company cases">{demoCases.map(c=><button key={c.id} type="button" aria-pressed={data?.mode==='demo'&&data.id===c.id} disabled={busy} onClick={e=>mode==='demo'?loadDemo(c):run(e,c.research.company.name)}><b>{c.research.company.name}</b><small>{c.sector} · {c.region}</small><span>{c.archetype}</span></button>)}</div>
        <details className="access"><summary>Research access & data privacy</summary><label>Research access token<input type="password" autoComplete="off" value={token} onChange={e=>setToken(e.target.value)} placeholder="ANALYSIS_TOKEN — not your Google API key" disabled={busy}/></label><p>Only the company query and public-source evidence are sent to Google. The access token stays in memory and is sent only to this app. Do not enter confidential information. Research uses billable Google Search grounding and generation.</p></details>
      </section>
      {(busy||data?.mode!=='demo'&&step>=0)&&<section className="progress no-print" aria-label="Research progress" aria-live="polite"><ol>{stages.map((s,i)=><li key={s} className={step>i?'done':step===i?'active':''}><span>{step>i?'✓':i+1}</span><div>{s}{step===i&&busy&&<small>{progress}</small>}</div></li>)}</ol>{busy&&<button onClick={()=>controller.current?.abort()}>Cancel research</button>}</section>}
      {error&&<div role="alert" className="error">{error}</div>}
      {!data&&!busy&&<section className="empty"><span className="eyebrow">YOUR RESEARCH WORKSPACE</span><h2>From public evidence to a defensible strategy.</h2><div className="features"><article><b>01 / Grounded research</b><p>Company filings, policies, regulatory sources and recent controversy signals, with linked evidence.</p></article><article><b>02 / Disclosure audit</b><p>Transparent E/S/G coverage scoring. Missing information is marked—not estimated.</p></article><article><b>03 / Actionable next steps</b><p>Prioritized recommendations tied to actual gaps and regulatory considerations.</p></article></div><p className="muted">Explore a clearly labeled historical demo instantly, or switch to live research for fresh, source-grounded findings.</p></section>}
      {data&&<section className="dashboard">
        <div className="report-header"><div><span className="eyebrow">{data.mode==='demo'?'HISTORICAL DEMO BASELINE':'LIVE RESEARCH'} · {data.asOf}</span><h2>{r.company.name}</h2><p>{r.company.ticker} · {r.company.headquarters} · {data.mode==='demo'?'Baseline mapping':'Preference'}: {data.framework}</p></div><div className="exports no-print"><button onClick={download}>Download Report (Markdown)</button><button onClick={()=>window.print()}>Print / Save PDF</button></div></div>
        {data.mode==='demo'&&<aside className="demo-banner"><b>Pre-computed demonstration — {data.reportingPeriod}</b><p>{data.publication}. No live search was performed. Findings and recommendations are illustrative analyst assessments, not company statements or compliance verdicts. The selected framework control does not remap this curated baseline.</p><button className="no-print" disabled={busy} onClick={e=>run(e,r.company.name,true)}>Re-run Live Web Search</button></aside>}
        <p className="disclaimer">AI-assisted disclosure review, not an ESG performance rating, legal opinion or investment advice. {data.mode==='demo'?'Demo disclosures are paraphrases linked to the original company report; analyst mappings and judgments are labeled separately.':'Google-grounded URLs are traceable references, not independently audited filing verification.'} Review original sources before acting.</p>
        <div className="tabs no-print" role="tablist" aria-label="Executive dashboard">{[['report','ESG Report'],['analysis','Gap & Risk Analysis'],['recommendations','Actionable Recommendations']].map(([id,label])=><button key={id} id={`tab-${id}`} role="tab" aria-selected={tab===id} aria-controls={`panel-${id}`} onClick={()=>setTab(id)}>{label}</button>)}</div>
        <div id="panel-report" role="tabpanel" aria-labelledby="tab-report" className={`tab-content ${tab==='report'?'selected':''}`}>
          <h3>Executive summary</h3><p className="summary">{r.executiveSummary}</p><h3>Company profile</h3><p>{r.company.profile} {citations(r.company)}</p><p>Operating regions: {r.company.operatingRegions.join(', ')}</p>
          <h3>Applicable laws & reporting frameworks</h3><div className="frameworks">{r.frameworks.map(f=><article key={f.id}><span className="badge">{f.name}</span><b>{f.status}</b><p>{f.jurisdiction} — {f.rationale} {citations(f)}</p></article>)}</div>
          {data.esrsEvidence&&<><h3>ESRS / ISSB Evidence Table</h3><p>Source disclosures are historical paraphrases. Standard mappings and assessments are analyst interpretations, not a compliance certification.</p><div className="table-wrap"><table><thead><tr><th>Disclosure lens</th><th>Reported evidence</th><th>Analyst assessment</th><th>Source section</th></tr></thead><tbody>{data.esrsEvidence.map(row=><tr key={row.id}><td><b>{row.standard}</b>{row.topic}</td><td>{row.disclosure} {citations({evidenceIds:[row.id]})}</td><td>{row.assessment}</td><td>{row.locator}</td></tr>)}</tbody></table></div></>}
          <h3>Reported KPIs</h3><div className="kpis">{r.kpis.map((k,i)=><article key={i}><small>{k.pillar} · {k.name}</small><strong>{k.value}</strong><p>{k.period} {citations(k)}</p></article>)}</div>
          <div className="pillars">{Object.entries(r.pillars).map(([p,findings])=><article key={p}><h3><span className="pillar-letter">{p}</span> {names[p]}</h3>{findings.map(f=><div className="finding" key={f.topic}><b>{f.topic}</b><small>{f.status}</small><p>{f.summary} {citations(f)}</p></div>)}</article>)}</div>
          <h3>{data.mode==='demo'?'Controversy coverage — not included in baseline':'Controversies & external signals · past 24 months'}</h3>{r.controversies.length?r.controversies.map((c,i)=><article className="signal" key={i}><b>{c.title}</b><small>{c.date} · {c.status}</small><p>{c.summary} {citations(c)}</p></article>):<p>{data.mode==='demo'?'This curated historical case is not a controversy scan. Run a live web search for fresh signals; absence from this baseline does not establish absence of controversy.':'No source-supported controversies were returned in the reviewed evidence. This does not establish their absence.'}</p>}
        </div>
        <div id="panel-analysis" role="tabpanel" aria-labelledby="tab-analysis" className={`tab-content ${tab==='analysis'?'selected':''}`}><h3>Disclosure maturity scorecard</h3><div className="scorecards">{a.scores.map(s=><article key={s.pillar}><span>{names[s.pillar]}</span><strong>{s.score}<small>/100</small></strong><b>{s.maturity} coverage</b><p>{s.rationale}</p></article>)}</div>
          <h3>Policy vs. reality — gaps & risks</h3><div className="table-wrap"><table><thead><tr><th>Pillar / risk</th><th>Policy</th><th>Evidence / reality</th><th>Assessment & alignment</th></tr></thead><tbody>{a.gaps.map(g=><tr key={g.id} id={g.id}><td><b>{g.id} · {g.pillar} / {g.topic}</b><span className="badge">{g.severity} · {g.riskType}</span></td><td>{g.policy}</td><td>{g.reality} {citations(g)}</td><td>{g.rationale}<p>{g.frameworkIds.join(', ')||'No specific obligation established'}</p></td></tr>)}</tbody></table></div><h3>Regulatory readiness</h3>{a.readiness.map((f,i)=><article className="signal" key={i}><b>{r.frameworks.find(x=>x.id===f.frameworkId)?.name}</b><span className="badge">{f.status}</span><p>{f.rationale}</p></article>)}</div>
        <div id="panel-recommendations" role="tabpanel" aria-labelledby="tab-recommendations" className={`tab-content ${tab==='recommendations'?'selected':''}`}><h3>A practical path forward</h3><div className="filters no-print">{[['Audience',audience,setAudience,['Corporate Leadership/Board','Institutional Investors']],['Time horizon',horizon,setHorizon,['Immediate / 0–6 Months','Medium-Term / 6–18 Months','Long-Term / 18+ Months']],['Priority',priority,setPriority,['High','Medium','Low']]].map(([label,value,setter,options])=><label key={label}>{label}<select aria-label={label} value={value} onChange={e=>setter(e.target.value)}><option>All</option>{options.map(o=><option key={o}>{o}</option>)}</select></label>)}</div>
          {!data.recommendations.some(rec=>(audience==='All'||audience===rec.audience)&&(horizon==='All'||horizon===rec.horizon)&&(priority==='All'||priority===rec.priority))&&<p className="no-print">No recommendations match these filters.</p>}
          <div className="recommendations">{data.recommendations.map(rec=>{const visible=(audience==='All'||audience===rec.audience)&&(horizon==='All'||horizon===rec.horizon)&&(priority==='All'||priority===rec.priority);return <article key={rec.id} className={visible?'':'filtered-out'}><span className="badge">{rec.priority} priority</span><small>{rec.horizon} · {rec.audience}</small><h3>{rec.title}</h3><p><b>Expected impact:</b> {rec.expectedImpact}</p><ol>{rec.nextSteps.map((s,i)=><li key={i}>{s}</li>)}</ol><p><b>Addresses:</b> {rec.gapIds.map(id=>{const gap=a.gaps.find(g=>g.id===id);return `${id}: ${gap?.topic}`}).join('; ')||'Regulatory requirement below'}</p><p><b>Regulatory alignment:</b> {rec.frameworkIds.map(id=>r.frameworks.find(f=>f.id===id)?.name).join(', ')||'No specific obligation established'}</p></article>})}</div></div>
        <aside className="limitations"><h3>Evidence limitations</h3><ul>{[...r.limitations,...a.limitations].map((l,i)=><li key={i}>{l}</li>)}</ul></aside>
        <section className="sources"><h3>Evidence register & bibliography</h3><p>{data.mode==='demo'?'Historical company-report paraphrases with source sections in the evidence table. Regulatory mappings and recommendations are analyst judgments, not reported facts.':'Evidence passages are Google-grounded generated statements, not verified verbatim quotations from filings. Citations open the source URLs returned by grounding, which may use Google redirect links.'}</p><details><summary>View {data.mode==='demo'?'curated':'grounded'} evidence passages ({data.evidence.length})</summary>{data.evidence.map(e=><p id={e.id} key={e.id}><b>{e.id}</b> {e.text} <small>({e.sourceIds.join(', ')})</small></p>)}</details><ol>{data.sources.map(s=><li key={s.id}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.id}: {s.title}</a><span className="print-url"> — {s.url}</span></li>)}</ol></section>
        {data.searchSuggestions&&<iframe className="search-suggestions" title="Google Search suggestions" sandbox="allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" srcDoc={data.searchSuggestions}/>}
      </section>}
      <footer>CANOPY / ESG RESEARCH INTELLIGENCE <span>Public evidence. Explicit uncertainty. Human judgment.</span></footer>
    </main>
  </>
}
