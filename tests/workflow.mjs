import assert from 'node:assert/strict'
const elements={}
const get=id=>elements[id]??={showModal(){this.open=true},close(){this.open=false}}
global.document={getElementById:get,querySelector:get}
global.localStorage={getItem(){return null},setItem(k,v){this.saved=JSON.parse(v)}}
let values
global.FormData=class{constructor(){return Object.entries(values)}}
await import('../public/app.js')
assert.match(get('overview').innerHTML,/3 of 6/)
get('create').onclick()
async function submit(data){
 values=data
 await get('form').onsubmit({preventDefault(){}})
}
await submit({company:'<Test>',period:'2025'})
assert.match(get('overview').innerHTML,/&lt;Test&gt;/)
get('items').onclick({target:{dataset:{edit:'0'}}})
const record={source:'p1',url:'javascript:bad',quote:'evidence'}
await submit(record)
assert.equal(get('dialog').open,true)
await submit({...record,url:'https://example.org'})
assert.equal(localStorage.saved[0].records[0].quote,'evidence')
get('filters').onclick({target:{matches:()=>true,textContent:'Missing'}})
assert.equal(get('items').innerHTML.match(/<article>/g).length,5)
get('ai').onclick()
assert.match(get('fields').innerHTML,/Fireworks AI Nexus/)
assert.doesNotMatch(get('fields').innerHTML,/OpenAI/)
console.log('Workflow checks passed')
