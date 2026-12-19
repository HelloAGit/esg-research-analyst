import assert from 'node:assert/strict'
import analyse from '../api/analyse.mjs'
const req={method:'POST',headers:{},body:{topic:'E1-6',excerpt:'Gross emissions fell.'}}
const res={setHeader(){},status(code){this.code=code;return this},json(x){return x}}
delete process.env.ANALYSIS_TOKEN
delete process.env.FIREWORKS_API_KEY
await analyse(req,res)
assert.equal(res.code,503)
process.env.ANALYSIS_TOKEN='test'
process.env.FIREWORKS_API_KEY='mock'
await analyse(req,res)
assert.equal(res.code,401)
req.headers.authorization='Bearer test'
for(const quote of ['unsupported','Gross emissions fell.']){
 global.fetch=async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({quote,note:'Review'})}}]})})
 await analyse(req,res)
 assert.equal(res.code,quote==='unsupported'?422:200)
}
console.log('API checks passed')
