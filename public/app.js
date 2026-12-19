const $ = id => document.getElementById(id)
const topics = [
 ['Environmental','E1-6','Greenhouse gas emissions','Record gross Scope 1, 2 and 3 emissions, total emissions, units and boundaries.'],
 ['Environmental','E1-4','Climate targets','Identify the baseline, target year, emissions scopes and progress.'],
 ['Social','S1-14','Health and safety','Request injury rates, fatalities, workforce coverage and calculation methods.'],
 ['Social','S1-16','Pay metrics','Check the gender pay gap and annual total remuneration ratio with context.'],
 ['Governance','G1-3','Anti-corruption controls','Document prevention procedures, investigations and training for exposed roles.'],
 ['Governance','G1-4','Corruption incidents','Check confirmed cases, convictions, fines and corrective actions.']
]
const sample = {company:'Alder Manufacturing',period:'FY 2025',demo:true,records:{
 0:{quote:'Scope 1 emissions were 820 tCO₂e in 2025.',note:'Scope 2 and 3 figures are missing.'},
 2:{quote:'Two recordable injuries occurred at the main plant.',note:'Request hours worked and group coverage.'},
 4:{quote:'All purchasing managers completed ethics training.',note:'Confirm whether other exposed roles were included.'}
}}
const key='canopy-v1'
let reviews=[sample], current=0, filter='All'
try {reviews=JSON.parse(localStorage.getItem(key)) || reviews} catch {alert('Browser storage unavailable. Export before leaving.')}
const review=()=>reviews[current]
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const safe=url=>{try{return ['http:','https:'].includes(new URL(url).protocol)}catch{return false}}
const groups=['All',...new Set(topics.map(t=>t[0])),'Missing']
function save(){
 try{localStorage.setItem(key,JSON.stringify(reviews))}catch{alert('Could not save locally. Print this review before leaving.')}
 render()
}
function render(){
 const {company,period,records,demo,live,researchedAt,summary,sources,gaps}=review()
 $('reviews').innerHTML=reviews.map((r,i)=>`<option value="${i}">${esc(r.company)} · ${esc(r.period)}</option>`).join('')
 $('reviews').value=current
 const badge=demo?'Fictional sample · ':live?`Live web research${researchedAt?' · '+new Date(researchedAt).toLocaleDateString():''} · `:''
 const validSources=Array.isArray(sources)?sources.filter(s=>s&&safe(s.url)):[]
 $('overview').innerHTML=`<div><small>${esc(badge)}${esc(period)}</small><h1>${esc(company)}</h1>
 ${Object.keys(records).length} of 6 topics have evidence${summary?`<p class="summary">${esc(summary)}</p>`:''}</div><div>${groups.slice(1,4).map(group=>{
 const count=topics.filter(([g],i)=>g===group && records[i]).length
 return `<div class="row">${group}<span>${count} / 2</span></div><div class="track"><div style="width:${50*count}%"></div></div>`
 }).join('')}</div>${validSources.length?`<div class="sources-strip"><strong>Grounded web sources (${validSources.length})</strong><div class="sources-list">${validSources.map(s=>`<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title||s.url)} ↗</a>`).join('')}</div></div>`:''}`
 $('filters').innerHTML=groups.map(g=>`<button class="${filter===g?'active':''}">${g}</button>`).join('')
 $('items').innerHTML=topics.map(([group,code,title,action],i)=>{
 const r=records[i]
 const gap=gaps&&gaps[i]
 if(filter!=='All' && filter!==group && !(filter==='Missing'&&!r))return ''
 return `<article><div class="row"><b>${group} · ${code}</b><em class="${r?'good':''}">${r?(r.live?'Web evidence':'Evidence recorded'):'Missing evidence'}</em></div>
 <h3>${title}</h3>${r?`<blockquote>${esc(r.quote)}</blockquote>
 ${safe(r.url)?`<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.source)} ↗</a>`:r.source?`<span class="source-label">${esc(r.source)}</span>`:'Fictional sample excerpt'}
 <p>${esc(r.note)}</p>`:gap?`<p class="gap-note"><b>Web research note</b> &nbsp; ${esc(gap)}</p>`:''}
 <p><b>Review checklist</b> &nbsp; ${action}</p>
 <button data-edit="${i}">${r?'Edit':'Add'} evidence</button>
 ${r?`<button data-clear="${i}">Remove</button>`:''}</article>`
 }).join('')||'<p>All topics have evidence. Check the excerpts for completeness.</p>'
}
$('reviews').onchange=e=>{current=Number(e.target.value);filter='All';render()}
$('filters').onclick=e=>{if(e.target.matches('button')){filter=e.target.textContent;render()}}
$('print').onclick=()=>{filter='All';render();window.print()}
$('remove').onclick=()=>{
 if(!confirm('Delete this review and its evidence?'))return
 reviews.splice(current,1)
 if(!reviews.length)reviews.push(structuredClone(original))
 current=0;filter='All';save()
}
let researching=false
function setResearchStatus(text,kind=''){
 const el=$('research-status')
 if(!el)return
 el.textContent=text
 el.className=kind
}
function setResearchBusy(busy){
 researching=busy
 for(const id of ['run-research','refresh-live','research-company','research-period']){
  const el=$(id)
  if(el)el.disabled=busy
 }
}
async function runLiveResearch(company,period,replaceCurrent=false){
 if(researching)return
 const cleanCompany=String(company??'').trim()
 const cleanPeriod=String(period??'').trim()
 if(!cleanCompany||!cleanPeriod){
  setResearchStatus('Enter both a company name and fiscal year to run live ESG research.','error')
  return
 }
 setResearchBusy(true)
 setResearchStatus(`Searching live web disclosures for ${cleanCompany} (${cleanPeriod})…`,'loading')
 const stage1=setTimeout(()=>{if(researching)setResearchStatus(`Reviewing public sustainability reports and filings for ${cleanCompany}…`,'loading')},4500)
 const stage2=setTimeout(()=>{if(researching)setResearchStatus('Extracting ESRS disclosure evidence and verifying citations…','loading')},10000)
 try{
  const res=await fetch('/api/research',{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({company:cleanCompany,period:cleanPeriod})
  })
  const data=await res.json().catch(()=>({error:'Live research endpoint unavailable. Check server setup.'}))
  if(!res.ok||data.error)throw Error(data.error||'Live web research failed.')
  const nextReview={
   company:data.company||cleanCompany,
   period:data.period||cleanPeriod,
   live:true,
   researchedAt:data.researchedAt||new Date().toISOString(),
   summary:data.summary||'',
   sources:Array.isArray(data.sources)?data.sources:[],
   gaps:data.gaps&&typeof data.gaps==='object'?data.gaps:{},
   records:data.records&&typeof data.records==='object'?data.records:{}
  }
  if(replaceCurrent){
   reviews[current]=nextReview
  }else{
   reviews.unshift(nextReview)
   current=0
  }
  filter='All'
  save()
  const count=Object.keys(nextReview.records).length
  const sourceCount=nextReview.sources.filter(s=>s&&safe(s.url)).length
  setResearchStatus(`Live analysis complete for ${nextReview.company} (${nextReview.period}): ${count} of 6 topics matched${sourceCount?` across ${sourceCount} web source${sourceCount===1?'':'s'}`:''}.`,'ok')
 }catch(error){
  setResearchStatus(error.message||'Live web research failed.','error')
 }finally{
  clearTimeout(stage1)
  clearTimeout(stage2)
  setResearchBusy(false)
 }
}
if($('run-research')){
 $('run-research').onclick=()=>runLiveResearch($('research-company')?.value,$('research-period')?.value,false)
}
if($('refresh-live')){
 $('refresh-live').onclick=()=>{
  const cur=review()
  if($('research-company'))$('research-company').value=cur.company
  if($('research-period'))$('research-period').value=cur.period
  runLiveResearch(cur.company,cur.period,true)
 }
}
for(const id of ['research-company','research-period']){
 if($(id)){
  $(id).onkeydown=e=>{
   if(e.key==='Enter'){
    e.preventDefault()
    runLiveResearch($('research-company')?.value,$('research-period')?.value,false)
   }
  }
 }
}
const original=structuredClone(sample)
const dialog=document.querySelector('dialog'),form=document.querySelector('form')
$('close').onclick=()=>dialog.close()
function modal(title,fields,handler,button='Save'){
 $('title').textContent=title
 $('fields').innerHTML=fields
 $('msg').textContent=''
 $('submit').textContent=button
 $('submit').disabled=false
 form.onsubmit=async e=>{
 e.preventDefault()
 const data=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]))
 if(Object.entries(data).some(([k,v])=>!v&&k!=='note')||('url' in data&&!safe(data.url))){
 $('msg').textContent='Complete all required fields and use an HTTP or HTTPS source URL.';return
 }
 const submit=form.onsubmit
 $('submit').disabled=true
 try{await handler(data);if(form.onsubmit===submit)dialog.close()}
 catch(error){if(form.onsubmit===submit)$('msg').textContent=error.message}
 finally{if(form.onsubmit===submit)$('submit').disabled=false}
 }
 if(!dialog.open)dialog.showModal()
}
const field=(name,label,value='',type='text')=>`<label>${label}<input name="${name}" type="${type}" maxlength="1500" required value="${esc(value)}"></label>`
const area=(name,label,value='')=>`<label>${label}<textarea name="${name}" maxlength="15000" ${name==='note'?'':'required'}>${esc(value)}</textarea></label>`
const source=r=>field('source','Document and page or section',r.source)+field('url','Primary source URL',r.url,'url')
$('create').onclick=()=>modal('New company review',field('company','Company')+field('period','Reporting period'),data=>{
 reviews.unshift({...data,records:{}});current=0;filter='All';save()
})
function edit(i,r=review().records[i]||{}){
 modal(topics[i][2],'<p>Verify the quotation and interpretation against the original before saving. Saving replaces this topic’s entry.</p>'+source(r)+area('quote','Exact quotation',r.quote)+area('note','Gaps and recommendations (optional)',r.note),data=>{
 review().records[i]=data;filter='All';save()
 })
}
$('items').onclick=e=>{
 const {edit:index,clear}=e.target.dataset
 if(index!==undefined)edit(index)
 if(clear!==undefined&&confirm('Remove this evidence?')){delete review().records[clear];save()}
}
$('ai').onclick=()=>modal('Analyse a source',`<p>Requires server setup. Sends the selected topic and pasted text to Fireworks AI. Only submit material you can share. The URL is for citation only.</p>
<label>Topic <select name="topic">${topics.map((t,i)=>`<option value="${i}">${t[1]} · ${t[2]}</option>`).join('')}</select></label>`+source({})+area('excerpt','Source text (up to 15,000 characters)')+field('access','Analysis access token','','password'),async data=>{
 const active=form.onsubmit
 $('msg').textContent='Checking the excerpt…'
 const res=await fetch('/api/analyse',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.access},body:JSON.stringify({topic:topics[data.topic].slice(1).join(' '),excerpt:data.excerpt})})
 const result=await res.json().catch(()=>({error:'AI endpoint unavailable. Check server setup.'}))
 if(result.error||!res.ok)throw Error(result.error||'Analysis failed.')
 if(dialog.open&&active===form.onsubmit)edit(data.topic,{source:data.source,url:data.url,quote:result.quote,note:'AI draft — '+result.note})
},'Analyse and review')
dialog.onclose=()=>{$('fields').replaceChildren()}
render()
