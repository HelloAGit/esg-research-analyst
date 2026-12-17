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
 const {company,period,records,demo}=review()
 $('reviews').innerHTML=reviews.map((r,i)=>`<option value="${i}">${esc(r.company)} · ${esc(r.period)}</option>`).join('')
 $('reviews').value=current
 $('overview').innerHTML=`<div><small>${demo?'Fictional sample · ':''}${esc(period)}</small><h1>${esc(company)}</h1>
 ${Object.keys(records).length} of 6 topics have evidence</div><div>${groups.slice(1,4).map(group=>{
 const count=topics.filter(([g],i)=>g===group && records[i]).length
 return `<div class="row">${group}<span>${count} / 2</span></div><div class="track"><div style="width:${50*count}%"></div></div>`
 }).join('')}</div>`
 $('filters').innerHTML=groups.map(g=>`<button class="${filter===g?'active':''}">${g}</button>`).join('')
 $('items').innerHTML=topics.map(([group,code,title,action],i)=>{
 const r=records[i]
 if(filter!=='All' && filter!==group && !(filter==='Missing'&&!r))return ''
 return `<article><div class="row"><b>${group} · ${code}</b><em class="${r?'good':''}">${r?'Evidence recorded':'Missing evidence'}</em></div>
 <h3>${title}</h3>${r?`<blockquote>${esc(r.quote)}</blockquote>
 ${safe(r.url)?`<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.source)} ↗</a>`:'Fictional sample excerpt'}
 <p>${esc(r.note)}</p>`:''}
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
$('ai').onclick=()=>modal('Analyse a source',`<p>Requires server setup. Sends the selected topic and pasted text to Fireworks AI Nexus. Only submit material you can share. The URL is for citation only.</p>
<label>Topic <select name="topic">${topics.map((t,i)=>`<option value="${i}">${t[1]} · ${t[2]}</option>`).join('')}</select></label>`+source({})+area('excerpt','Source text (up to 15,000 characters)')+field('access','Analysis access token','','password'),async data=>{
 const active=form.onsubmit
 $('msg').textContent='Checking the excerpt…'
 const res=await fetch('/api/analyse',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.access},body:JSON.stringify({topic:topics[data.topic].slice(1).join(' '),excerpt:data.excerpt})})
 const result=await res.json().catch(()=>({error:'AI endpoint unavailable. Check Vercel setup.'}))
 if(result.error||!res.ok)throw Error(result.error||'Analysis failed.')
 if(dialog.open&&active===form.onsubmit)edit(data.topic,{source:data.source,url:data.url,quote:result.quote,note:'AI draft — '+result.note})
},'Analyse and review')
dialog.onclose=()=>{$('fields').replaceChildren()}
render()
