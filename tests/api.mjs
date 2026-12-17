import assert from 'node:assert/strict'
import analyse from '../api/analyse.mjs'

const originalEnv={...process.env},originalFetch=global.fetch
const originalInfo=console.info,originalError=console.error
const logs=[]
console.info=(...args)=>logs.push(args)
console.error=(...args)=>logs.push(args)
let calls=[]
const excerpt='Gross emissions fell.'
const req={method:'POST',headers:{authorization:'Bearer test-access'},body:{topic:'E1-6',excerpt}}
const res={setHeader(){},status(code){this.code=code;return this},json(x){this.body=x;return x}}
const reply=(quote=excerpt,note='Review')=>({ok:true,json:async()=>({
 model:'fireworks-test-model',stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify({quote,note})}],
 usage:{input_tokens:10,output_tokens:8,cache_read_input_tokens:2}
})})
const mock=(response=reply())=>{global.fetch=async(url,options)=>{calls.push({url,options});return response}}
async function status(code){await analyse(req,res);assert.equal(res.code,code,JSON.stringify(res.body))}
try {
 for(const key of ['ANTHROPIC_AUTH_TOKEN','ANTHROPIC_BASE_URL','ANALYSIS_TOKEN','NEXUS_MODEL'])delete process.env[key]
 // Legacy OpenAI/Anthropic credentials must not silently substitute for Fireworks auth.
 process.env.OPENAI_API_KEY='mock-legacy'
 process.env.ANTHROPIC_API_KEY='mock-legacy'
 mock()
 await status(503)
 assert.match(res.body.error,/ANTHROPIC_AUTH_TOKEN/)
 assert.equal(calls.length,0)
 process.env.ANTHROPIC_AUTH_TOKEN='mock-fireworks'
 await status(503)
 assert.match(res.body.error,/ANALYSIS_TOKEN/)
 process.env.ANALYSIS_TOKEN='test-access'
 req.method='GET';await status(405);req.method='POST'
 req.headers.authorization='Bearer wrong';await status(401)
 req.headers.authorization='Bearer test-access'
 for(const body of [null,{}, {topic:42,excerpt},{topic:'E1',excerpt:''},{topic:'E1',excerpt:'a'.repeat(15001)}]){
  req.body=body;await status(400)
 }
 req.body={topic:'E1-6',excerpt}
 assert.equal(calls.length,0)
 // Reject misconfigured destinations before sending a credential (including redirects).
 for(const base of ['https://example.org/inference','http://api.fireworks.ai/inference','https://api.fireworks.ai/inference/v1','https://api.fireworks.ai/inference?key=bad']){
  process.env.ANTHROPIC_BASE_URL=base;await status(503)
 }
 assert.equal(calls.length,0)
 delete process.env.ANTHROPIC_BASE_URL
 await status(200)
 assert.deepEqual(res.body,{quote:excerpt,note:'Review'})
 const {url,options}=calls[0],payload=JSON.parse(options.body)
 assert.equal(url,'https://api.fireworks.ai/inference/v1/messages')
 assert.equal(options.method,'POST')
 assert.equal(options.redirect,'error')
 assert.equal(options.headers.Authorization,'Bearer mock-fireworks')
 assert.equal(options.headers['Content-Type'],'application/json')
 assert.ok(options.signal instanceof AbortSignal)
 assert.equal(payload.model,'auto')
 assert.equal(payload.max_tokens,700)
 assert.deepEqual(payload.messages,[{role:'user',content:JSON.stringify(req.body)}])
 assert.equal(payload.output_config.format.type,'json_schema')
 assert.deepEqual(payload.output_config.format.schema.required,['quote','note'])
 assert.ok(logs.some(args=>args[0]==='Fireworks usage'&&args[1].model==='fireworks-test-model'&&args[1].input_tokens===10&&args[1].output_tokens===8))
 process.env.ANTHROPIC_BASE_URL='https://api.fireworks.ai/inference/'
 process.env.NEXUS_MODEL='accounts/fireworks/models/test'
 await status(200)
 assert.equal(JSON.parse(calls.at(-1).options.body).model,process.env.NEXUS_MODEL)
 for(const quote of ['unsupported','']){mock(reply(quote));await status(422)}
 for(const response of [reply(42),reply(excerpt,{}),{ok:true,json:async()=>({content:[]})},{ok:true,json:async()=>{throw Error('Invalid JSON')}}]){
  mock(response);await status(502)
 }
 for(const providerStatus of [401,404,429,500]){
  mock({ok:false,status:providerStatus,json:async()=>{throw Error('Must not parse or leak provider error body')}})
  await status(502)
  assert.match(res.body.error,new RegExp(String(providerStatus)))
 }
 global.fetch=async()=>{throw new DOMException('request timed out','TimeoutError')}
 await status(504)
 global.fetch=async()=>{throw Error('network failed')}
 await status(502)
 const output=JSON.stringify(logs)
 for(const privateValue of ['mock-fireworks','test-access','mock-legacy',excerpt])assert.ok(!output.includes(privateValue))
} finally {
 process.env=originalEnv
 global.fetch=originalFetch
 console.info=originalInfo
 console.error=originalError
}
console.log('API checks passed')
