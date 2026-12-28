import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const site = 'https://civitai.red'
export const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i

let boundToken
function credential() {
  if (boundToken) return boundToken
  const supplied=process.env.CIVITAI_TOKEN || process.env.CIVITAI_API_KEY
  if (supplied) {
    if (!/^[A-Za-z0-9._~-]{16,512}$/.test(supplied)) throw Error('Invalid token format')
    return boundToken=supplied
  }
  if(process.platform!=='win32' || !process.env.APPDATA) throw Error('A local Civitai token is required')
  const y = readFileSync(join(process.env.APPDATA,'civitai','config.yaml'),'utf8')
  const rows = [...y.matchAll(/^token: ["']?([A-Za-z0-9._~-]{16,512})["']?\s*$/gm)]
  if (!/^auth_kind: token\s*$/m.test(y) || rows.length !== 1) throw Error('CLI token unavailable')
  return boundToken=rows[0][1]
}

async function siteCall(path, input) {
  const headers = {Authorization:'Bearer '+credential(), 'Content-Type':'application/json'}
  const res = await fetch(site+path,{headers,method:input?'POST':'GET',body:input?JSON.stringify(input):undefined,redirect:'error',signal:AbortSignal.timeout(45000)})
  const data = await res.json().catch(()=>null)
  if (!res.ok || !data || data.error) {
    const message = data?.error?.json?.message ?? data?.error?.message ?? data?.error
    const safe = typeof message==='string' && /^[\w .,:'!?-]{1,220}$/.test(message) ? message : 'no safe error detail'
    throw Error(path.split('?')[0]+' HTTP '+res.status+' '+safe)
  }
  if (!path.startsWith('/api/trpc/')) return data
  const value=data.result?.data
  if (!value) throw Error('Missing tRPC result')
  return value.json ?? value
}

export async function identity(account) {
  const u=await siteCall('/api/trpc/user.getSelfStatus')
  assert(u.id===account.id && u.username===account.name && u.onboarding?.isOnboarded && !u.muted && !u.bannedAt && !u.deletedAt,'Account or eligibility mismatch')
  return {id:u.id,name:u.username}
}

export function signedTarget(raw) {
  const u=new URL(raw)
  assert(u.protocol==='https:' && !u.username && !u.password && !u.port && /(^|\.)((civitai\.(com|red))|r2\.cloudflarestorage\.com|amazonaws\.com|backblazeb2\.com|wasabisys\.com|digitaloceanspaces\.com)$/.test(u.hostname),'Unrecognized storage host '+u.hostname)
  assert(u.searchParams.has('X-Amz-Signature'),'Expected signed upload')
  return u
}

async function put(raw,file) {
  const res=await fetch(signedTarget(raw),{method:'PUT',headers:{'Content-Type':file.mime},body:file.bytes,redirect:'error',signal:AbortSignal.timeout(60000)})
  if(!res.ok) throw Error('Storage PUT HTTP '+res.status)
  return res.headers.get('etag')
}

export async function upload(file,account) {
  if(file.mime!=='application/zip'){
    const r=await siteCall('/api/v1/image-upload',{filename:file.name,contentType:file.mime})
    assert(uuid.test(r.id),'Invalid media ID')
    await put(r.uploadURL,file)
    return {id:r.id}
  }
  const size=file.bytes.length
  const {urls,key,uploadId,bucket,backend,chunkSize}=await siteCall('/api/upload',{filename:file.name,size,type:'default'})
  assert(key.startsWith('default/'+account.id+'/') && key.endsWith('.zip') && urls.length===1 && urls[0].partNumber===1 && chunkSize>=size,'Unexpected ZIP upload plan')
  const ETag=await put(urls[0].url,file)
  assert(ETag,'Missing storage receipt')
  const url=await siteCall('/api/upload/complete',{key,uploadId,bucket,backend,type:'default',parts:[{ETag,PartNumber:1}]})
  const location=new URL(url)
  assert(location.protocol==='https:' && !location.search && !location.username && !location.password && decodeURIComponent(location.pathname).endsWith('/'+key),'Unexpected ZIP location')
  return {name:file.name,sizeKB:size/1024,url}
}

export function draftOnly(input) {
  assert(!('id' in input) && input.status==='Draft' && input.publishedAt===null && input.scheduledAt===null,'Only new unscheduled drafts allowed')
  return input
}
export const create=input=>siteCall('/api/trpc/article.upsert',{json:draftOnly(input)})
export function readDraft(id) {
  assert(Number.isSafeInteger(id) && id>0,'Invalid article ID')
  return siteCall('/api/trpc/article.getById?input='+encodeURIComponent(JSON.stringify({json:{id}})))
}
