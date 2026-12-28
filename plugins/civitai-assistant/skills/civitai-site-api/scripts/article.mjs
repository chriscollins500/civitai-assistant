import { readFileSync, lstatSync, appendFileSync, writeFileSync } from 'node:fs'
import { basename, extname, resolve, dirname } from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import * as site from './article-client.mjs'

const hash=b=>createHash('sha256').update(b).digest('hex')
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const types={'.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.mp4':'video/mp4','.zip':'application/zip'}

export function plan(path){
  assert(lstatSync(path).isFile() && lstatSync(path).size<=1048576,'Expected a local JSON file under 1 MiB')
  const config=JSON.parse(readFileSync(path,'utf8'))
  const {title,account,blocks,zip,cover}=config
  assert(Object.keys(config).every(k=>['title','account','blocks','zip','cover'].includes(k)),'Unexpected field or existing article ID')
  assert(Number.isSafeInteger(account.id) && account.name && typeof title==='string' && title.trim() && title.length<=100)
  assert(Array.isArray(blocks) && blocks.length>0 && blocks.length<=100)
  const files=[]
  let total=0
  function asset(p,kind){
    const file=resolve(dirname(path),p), name=basename(file), mime=types[extname(name).toLowerCase()]
    assert(/^[a-zA-Z0-9_.-]{1,120}$/.test(name) && mime?.startsWith(kind+'/'),'Invalid file type or name')
    const info=lstatSync(file)
    assert(info.isFile() && info.size>0 && info.size<=(kind==='application'?4:24)*1024*1024 && (total+=info.size)<=64*1024*1024,'File size limit')
    const bytes=readFileSync(file)
    assert(bytes.length===info.size,'Source changed during read')
    const f={name,mime,bytes,sha256:hash(bytes)}
    if(kind==='application') assert(bytes.readUInt32LE(0)===0x04034b50 && bytes.lastIndexOf(Buffer.from('504b0506','hex'))>0,'Expected ZIP')
    else {
      if(kind==='video') assert(bytes.toString('ascii',4,8)==='ftyp','Expected MP4')
      const info=JSON.parse(execFileSync('ffprobe',['-protocol_whitelist','file','-v','error','-show_entries','stream=codec_type,codec_name,width,height,duration','-of','json',file],{timeout:10000,encoding:'utf8'}))
      const v=info.streams.find(x=>x.codec_type==='video')
      assert(v?.width && v.height && ({'image/webp':'webp','image/png':'png','image/jpeg':'mjpeg','video/mp4':'h264'})[mime]===v.codec_name,'Media type mismatch')
      Object.assign(f,{width:v.width,height:v.height})
      if(kind==='video') assert(Number(v.duration)>0 && info.streams.length===1,'Use silent H.264 MP4')
    }
    files.push(f)
    return files.length-1
  }
  asset(cover,'image')
  const body=blocks.map(b=>{
    assert(Object.keys(b).length===1)
    const [k]=Object.keys(b)
    if(k==='image'||k==='video') return {type:k,index:asset(b[k],k)}
    assert(['text','heading'].includes(k) && typeof b[k]==='string' && b[k].length<=10000)
    const tag=k==='text'?'p':'h2'
    return {html:'<'+tag+'>'+escape(b[k])+'</'+tag+'>'}
  })
  if(zip!==undefined) asset(zip,'application')
  assert(files.length<=12 && new Set(files.map(f=>f.name)).size===files.length)
  const manifest=files.map(({bytes,...f})=>({...f,size:bytes.length}))
  return {account,title,files,body,hasZip:zip!==undefined,manifest,fingerprint:hash(JSON.stringify([config,manifest]))}
}

export function payload(p,uploads){
  const cover=p.files[0]
  const content=p.body.map(b=>b.html??('<edge-media url="'+uploads[b.index].id+'" type="'+b.type+'" filename="'+p.files[b.index].name+'"></edge-media>')).join('')
  assert(content.length<=100000 && uploads.slice(0,p.hasZip?-1:undefined).every(x=>site.uuid.test(x.id)))
  return site.draftOnly({title:p.title,content,coverImage:{url:uploads[0].id,type:'image',width:cover.width,height:cover.height,name:cover.name,meta:null,hash:null},userNsfwLevel:1,tags:[],status:'Draft',publishedAt:null,scheduledAt:null,attachments:p.hasZip?[uploads.at(-1)]:[]})
}

export function verify(p,uploads,a,id){
  assert(a.id===id && (a.user?.id??a.userId)===p.account.id && a.title===p.title && a.status==='Draft' && a.publishedAt===null && !a.scheduledAt,'Draft ownership or visibility mismatch')
  const nodes=[...a.content.matchAll(/<edge-media\b([^>]*)>/gi)].map(m=>Object.fromEntries([...m[1].matchAll(/([\w-]+)="([^"]*)"/g)].map(x=>[x[1],x[2]])))
  const wanted=p.body.filter(b=>b.index)
  const matches=wanted.map((b,i)=>nodes[i]?.url===uploads[b.index].id && nodes[i]?.type===b.type && nodes[i]?.filename===p.files[b.index].name)
  const z=a.attachments?.[0]
  const report={id,status:a.status,publishedAt:a.publishedAt,cover:a.coverImage?.url===uploads[0].id,inline:matches,mediaCount:nodes.length,zip:p.hasZip ? a.attachments?.length===1 && !!z.id && z.entityId===id && z.name===uploads.at(-1).name && z.sizeKB*1024===p.files.at(-1).bytes.length && z.url===uploads.at(-1).url : a.attachments?.length===0,zipBytes:z?.sizeKB*1024,attachmentId:z?.id,ingestion:a.ingestion}
  report.connected=wanted.map(b=>({type:b.type,status:a.contentImages?.find(x=>x.url===uploads[b.index].id && x.userId===p.account.id)?.ingestion}))
  report.coverScan=a.coverImage?.ingestion
  report.bodyMatches=a.content===payload(p,uploads).content
  console.log(JSON.stringify(report))
  assert(report.cover && matches.every(Boolean) && nodes.length===wanted.length && report.zip,'Readback incomplete')
  assert(report.bodyMatches && report.connected.every(x=>x.status),'Body or media linkage mismatch')
  return report
}

export async function run(mode,path,api=site){
  const p=plan(path), log=path+'.jsonl'
  payload(p,p.files.map(()=>({id:'00000000-0000-0000-0000-000000000000'})))
  if(mode==='plan') return console.log(JSON.stringify([p.title,p.manifest,p.fingerprint],null,2))
  assert(['identity','create','verify'].includes(mode),'Choose plan, identity, create or verify')
  console.log(await api.identity(p.account))
  if(mode==='identity')return
  const record=data=>appendFileSync(log,JSON.stringify(data)+'\n',{flush:true})
  if(mode==='create'){
    writeFileSync(log,JSON.stringify({fingerprint:p.fingerprint,started:new Date()})+'\n',{flag:'wx',mode:0o600,flush:true})
    const uploads=[]
    for(const f of p.files){
      record({sending:f.name})
      const r=await api.upload(f,p.account)
      uploads.push(r)
      record({uploaded:r})
      console.log('Uploaded',f.name)
    }
    const input=payload(p,uploads)
    await api.identity(p.account)
    record({creating:hash(JSON.stringify(input))})
    const result=await api.create(input)
    const id=result?.id??result
    assert(Number.isSafeInteger(id)&&id>0,'Unknown create result')
    record({id})
    console.log('Draft',id)
  }
  const events=readFileSync(log,'utf8').trim().split('\n').map(x=>JSON.parse(x))
  assert(events[0].fingerprint===p.fingerprint,'Inputs changed')
  const id=events.find(x=>x.id)?.id
  assert(id,'No recorded draft ID. Do not replay.')
  const uploads=events.filter(x=>x.uploaded).map(x=>x.uploaded)
  const report=verify(p,uploads,await api.readDraft(id),id)
  if(mode==='create')record({report})
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)run(process.argv[2],resolve(process.argv[3])).catch(e=>{
  console.error(e.code==='EEXIST'?'Run already started. Use verify only.':e.message.replace(/https?:\/\/\S+/g,'[URL]'))
  process.exitCode=1
})
