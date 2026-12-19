export async function readProgress(response,onProgress) {
  if(!response.headers.get('content-type')?.includes('application/x-ndjson')) {
    const result=await response.json()
    if(!response.ok) throw new Error(result.error||'Research failed. Please retry.')
    return result
  }
  const reader=response.body.getReader(),decoder=new TextDecoder()
  let buffer='',result
  function process(line) {
    if(!line.trim())return
    const event=JSON.parse(line)
    if(event.type==='error')throw new Error(event.error)
    if(event.type==='progress')onProgress(event.message)
    if(event.type==='result')result=event
  }
  try {
    while(true) {
      const {done,value}=await reader.read()
      buffer+=done?decoder.decode():decoder.decode(value,{stream:true})
      let index
      while((index=buffer.indexOf('\n'))>=0) {process(buffer.slice(0,index));buffer=buffer.slice(index+1)}
      if(done){process(buffer);break}
    }
  } finally {reader.releaseLock()}
  if(!result)throw new Error('Research connection ended before completion. Please retry.')
  return result
}
