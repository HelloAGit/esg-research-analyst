import legacy from '../../../api/analyse.mjs'
export const runtime = 'nodejs'
export const maxDuration = 30
export async function POST(request) {
  let body
  try {body = await request.json()} catch {return Response.json({error: 'Invalid JSON.'}, {status:400})}
  let status = 200
  const headers = new Headers()
  let result
  await legacy({method:'POST', headers: {authorization:request.headers.get('authorization')}, body}, {
    setHeader(k,v){headers.set(k,v)}, status(code){status=code;return this}, json(value){result=value}
  })
  return Response.json(result, {status, headers})
}
