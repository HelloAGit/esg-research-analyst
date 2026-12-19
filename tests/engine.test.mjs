import {test,afterEach} from 'node:test'
import assert from 'node:assert/strict'
import {handleStage,groundedEvidence,safeSourceUrl,gemini} from '../lib/engine.mjs'
import {validateResearch,MISSING,scorePillars,validateRecommendations} from '../lib/schema.mjs'
import {reportMarkdown} from '../lib/export.mjs'
import {research,analysis,recommendations,metadata} from './fixtures.mjs'
const originalFetch=global.fetch
const clone=x=>structuredClone(x)
afterEach(()=>{global.fetch=originalFetch;delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;delete process.env.ANALYSIS_TOKEN;delete process.env.GOOGLE_GENERATIVE_AI_MODEL})
function setup(){process.env.GOOGLE_GENERATIVE_AI_API_KEY='test-provider-key';process.env.ANALYSIS_TOKEN='test-access-token'}
function request(body={},token='test-access-token'){return new Request('http://localhost/api/research',{method:'POST',headers:{authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify(body)})}
function mockProvider(values){const calls=[];global.fetch=async(url,options)=>{calls.push({url,options});const value=values.shift();return {ok:true,json:async()=>({candidates:[{finishReason:'STOP',content:{parts:[{text:typeof value==='string'?value:JSON.stringify(value)}]},...(typeof value==='string'?{groundingMetadata:metadata}:{})}]})}};return calls}
test('requires server credentials and separate application token',async()=>{
  assert.equal((await handleStage(request(),'research')).status,503)
  setup();assert.equal((await handleStage(request({},'wrong'),'research')).status,401)
})
test('rejects invalid company, framework, JSON, and oversized requests',async()=>{
 setup()
 for(const body of [{company:'x'},{company:'Test',framework:'unknown'},{company:4}])assert.equal((await handleStage(request(body),'research')).status,400)
 const broken=new Request('http://localhost',{method:'POST',headers:{authorization:'Bearer test-access-token'},body:'{oops'})
 assert.equal((await handleStage(broken,'research')).status,400)
 assert.equal((await handleStage(request({company:'x'.repeat(450001)}),'research')).status,413)
})
test('three authenticated stages preserve grounded evidence and signed state',async()=>{
 setup();const calls=mockProvider(['Grounded test dossier',research,analysis,recommendations])
 const r=await handleStage(request({company:'TEST',framework:'ISSB'}),'research')
 assert.equal(r.status,200);const first=await r.json()
 assert.equal(first.data.sources[0].url,'https://example.org/report')
 assert.equal(first.data.research.kpis[0].value,'10 tonnes')
 assert.deepEqual(JSON.parse(calls[0].options.body).tools,[{google_search:{}}])
 assert.equal(JSON.parse(calls[1].options.body).generationConfig.responseMimeType,'application/json')
 assert.equal(calls[0].options.headers['x-goog-api-key'],'test-provider-key')
 assert.ok(!calls[0].url.includes('test-provider-key'))
 const tampered=clone(first.envelope);tampered.payload+=' '
 assert.equal((await handleStage(request({envelope:tampered}),'analyze')).status,400)
 assert.equal((await handleStage(request({envelope:first.envelope}),'recommend')).status,400)
 const second=await (await handleStage(request({envelope:first.envelope}),'analyze')).json()
 assert.equal(second.data.analysis.scores[0].score,17)
 const third=await (await handleStage(request({envelope:second.envelope}),'recommend')).json()
 assert.equal(third.data.stage,'complete');assert.equal(third.envelope,undefined)
 const markdown=reportMarkdown(third.data)
 for(const section of ['Executive summary','Company profile','Laws and frameworks','KPIs','E pillar findings','Gap and risk analysis','Regulatory readiness','Actionable recommendations','Evidence register','Bibliography']) assert.ok(markdown.includes(section),section)
 assert.ok(markdown.includes('https://example.org/report'))
 assert.ok(!JSON.stringify(third).includes('test-provider-key'))
})
test('fails closed on missing grounding or unsafe source URLs',()=>{
 assert.throws(()=>groundedEvidence({groundingChunks:[]}))
 assert.throws(()=>groundedEvidence({...metadata,groundingSupports:[]}))
 for(const url of ['javascript:alert(1)','http://example.org','https://localhost/x','https://127.0.0.1','https://user:pass@example.org'])assert.equal(safeSourceUrl(url),null)
})
test('unsubstantiated KPIs are marked unavailable; fabricated citations are rejected',()=>{
 const {evidence}=groundedEvidence(metadata)
 const r=clone(research);r.kpis[0].value='999 tonnes'
 assert.equal(validateResearch(r,evidence).kpis[0].value,MISSING)
 const invalid=clone(research);invalid.company.evidenceIds=['fake']
 assert.throws(()=>validateResearch(invalid,evidence))
 const badFinding=clone(research);badFinding.pillars.E[0].evidenceIds=[]
 assert.throws(()=>validateResearch(badFinding,evidence))
 const badTopic=clone(research);badTopic.pillars.E[0].topic='Unknown'
 assert.throws(()=>validateResearch(badTopic,evidence))
 assert.equal(scorePillars(research)[0].score,17)
 const allMissing=clone(research);for(const findings of Object.values(allMissing.pillars))findings.forEach(f=>{f.status=MISSING})
 assert.ok(scorePillars(allMissing).every(s=>s.score===0))
 const rec=clone(recommendations);rec.recommendations[0].gapIds=['invented']
 assert.throws(()=>validateRecommendations(rec,analysis,research))
 const unlinked=clone(recommendations);unlinked.recommendations[0].gapIds=[];unlinked.recommendations[0].frameworkIds=[]
 assert.throws(()=>validateRecommendations(unlinked,analysis,research))
})
test('provider errors, malformed data and incomplete generation fail honestly',async()=>{
 setup()
 for(const code of [401,403,404,429,500]) {
  global.fetch=async()=>({ok:false,status:code})
  assert.equal((await handleStage(request({company:'TEST'}),'research')).status,code===429?429:502)
 }
 global.fetch=async()=>{throw new DOMException('Timeout','TimeoutError')}
 assert.equal((await handleStage(request({company:'TEST'}),'research')).status,504)
 global.fetch=async()=>({ok:true,json:async()=>({candidates:[{finishReason:'MAX_TOKENS'}]})})
 assert.equal((await handleStage(request({company:'TEST'}),'research')).status,502)
 mockProvider(['Grounded test dossier',{}])
 assert.equal((await handleStage(request({company:'TEST'}),'research')).status,502)
})
test('streams real stage progress and returns a completed signed result',async()=>{
 setup();mockProvider(['Grounded test dossier',research])
 const req=request({company:'TEST'});req.headers.set('accept','application/x-ndjson')
 const response=await handleStage(req,'research')
 assert.match(response.headers.get('content-type'),/ndjson/)
 const events=(await response.text()).trim().split('\n').map(JSON.parse)
 assert.equal(events[0].type,'progress')
 assert.match(events[1].message,/Sources retrieved/)
 assert.equal(events.at(-1).type,'result')
 assert.ok(events.at(-1).envelope.signature)
})
test('streamed provider failure cannot masquerade as a completed report',async()=>{
 setup();global.fetch=async()=>({ok:false,status:429})
 const req=request({company:'TEST'});req.headers.set('accept','application/x-ndjson')
 const events=(await (await handleStage(req,'research')).text()).trim().split('\n').map(JSON.parse)
 assert.equal(events.at(-1).type,'error')
 assert.match(events.at(-1).error,/quota/)
 assert.ok(!events.some(e=>e.type==='result'))
})
test('client parses split NDJSON chunks and rejects truncated streams',async()=>{
 const {readProgress}=await import('../lib/progress.mjs')
 const encoder=new TextEncoder(),messages=[]
 const stream=new ReadableStream({start(c){for(const s of ['{"type":"pro','gress","message":"Searching"}\n','{"type":"result","data":{"done":true}}\n'])c.enqueue(encoder.encode(s));c.close()}})
 const result=await readProgress(new Response(stream,{headers:{'content-type':'application/x-ndjson'}}),m=>messages.push(m))
 assert.deepEqual(messages,['Searching']);assert.equal(result.data.done,true)
 await assert.rejects(readProgress(new Response('{"type":"heartbeat"}\n',{headers:{'content-type':'application/x-ndjson'}}),()=>{}),/ended before completion/)
})

test('retries transient Google failure and preserves request options',async()=>{
 setup()
 for(const status of [500,502,503,504]) {
  const calls=mockProvider(['Recovered grounded dossier'])
  const successFetch=global.fetch
  let attempts=0
  global.fetch=async(...args)=>{attempts++;return attempts===1?{ok:false,status}:successFetch(...args)}
  const result=await gemini('Research TEST',{search:true,signal:AbortSignal.timeout(10000)})
  assert.equal(result.text,'Recovered grounded dossier')
  assert.equal(attempts,2)
  assert.deepEqual(JSON.parse(calls[0].options.body).tools,[{google_search:{}}])
 }
})
test('caps provider retries and returns status without leaking upstream details',async t=>{
 setup();let attempts=0,cancelled=0
 const warnings=[]
 t.mock.method(console,'warn',(...args)=>warnings.push(args))
 global.fetch=async()=>{attempts++;return {ok:false,status:503,body:{cancel:async()=>{cancelled++}},json:async()=>({error:{message:'private provider details'}})}}
 await assert.rejects(gemini('Research TEST'),error=>error.status===502&&/503/.test(error.message)&&!error.message.includes('private provider details'))
 assert.equal(attempts,3)
 assert.equal(cancelled,3)
 assert.deepEqual(warnings.map(w=>w[1].attempt),[1,2,3])
 for(const secret of ['test-provider-key','test-access-token','private provider details','Research TEST'])assert.ok(!JSON.stringify(warnings).includes(secret))
})
test('does not retry rejected credentials, billing, quota, or invalid models',async()=>{
 setup()
 for(const status of [400,401,402,403,404,429]) {
  let attempts=0
  global.fetch=async()=>{attempts++;return {ok:false,status}}
  await assert.rejects(gemini('Research TEST'),error=>status===402?/billing/i.test(error.message):error.status===(status===429?429:502))
  assert.equal(attempts,1)
 }
})
test('aborting retry backoff prevents additional Google requests',async()=>{
 setup();let attempts=0
 const controller=new AbortController()
 global.fetch=async()=>{attempts++;setTimeout(()=>controller.abort(),20);return {ok:false,status:503}}
 await assert.rejects(gemini('Research TEST',{signal:controller.signal}),{name:'AbortError'})
 assert.equal(attempts,1)
})

test('an expired stage deadline prevents even the first provider request',async()=>{
 setup();let attempts=0
 global.fetch=async()=>{attempts++;throw new Error('must not fetch')}
 const controller=new AbortController()
 controller.abort(new DOMException('Stage deadline reached','TimeoutError'))
 await assert.rejects(gemini('Research TEST',{signal:controller.signal}),{name:'TimeoutError'})
 assert.equal(attempts,0)
})

test('uses the supported replacement model without deprecated sampling parameters',async()=>{
 setup()
 const calls=mockProvider(['Grounded test dossier',research])
 const response=await handleStage(request({company:'TEST'}),'research')
 assert.equal(response.status,200)
 for(const call of calls){
  assert.match(call.url,/models\/gemini-3\.5-flash-lite:generateContent$/)
  const config=JSON.parse(call.options.body).generationConfig
  for(const name of ['temperature','topP','topK'])assert.equal(config[name],undefined)
 }
 assert.deepEqual(JSON.parse(calls[0].options.body).tools,[{google_search:{}}])
 assert.equal(JSON.parse(calls[1].options.body).generationConfig.responseMimeType,'application/json')
})
test('preserves an explicitly configured Google model',async()=>{
 setup();process.env.GOOGLE_GENERATIVE_AI_MODEL='gemini-3.8-flash'
 const calls=mockProvider(['Grounded dossier'])
 await gemini('Research TEST')
 assert.match(calls[0].url,/models\/gemini-3\.8-flash:generateContent$/)
})
