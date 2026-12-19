import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'

test('CSSR homepage, Studio, uploads and persistent edits',async t=>{
 const root=fileURLToPath(new URL('../',import.meta.url))
 const data=await mkdtemp(join(tmpdir(),'cssr-'))
 const password=randomUUID()
 let proc,origin
 async function boot(){
  proc=spawn(process.execPath,['server.mjs'],{cwd:root,env:{...process.env,HOST:'127.0.0.1',PORT:'0',DATA_DIR:data,STUDIO_PASSWORD:password},stdio:['ignore','pipe','inherit']})
  const [line]=await once(proc.stdout,'data')
  origin=line.toString().match(/http:\/\/[^/]+/)[0]
 }
 async function stop(){const done=once(proc,'exit');proc.kill();await done}
 t.after(async()=>{if(proc?.exitCode===null&&!proc.signalCode)await stop();await rm(data,{recursive:true,force:true})})
 await boot()
 const headers={authorization:'Basic '+Buffer.from('owner:'+password).toString('base64'),'x-cssr':'studio'}
 const get=(path,owner=false)=>fetch(origin+path,{headers:owner?headers:{}})
 const post=(path,data)=>fetch(origin+'/studio/api/'+path,{method:'POST',headers:{...headers,origin},body:Buffer.isBuffer(data)?data:JSON.stringify(data)})
 const send=async(path,data)=>{const r=await post(path,data);const j=await r.json();assert.equal(r.status,200,JSON.stringify(j));return j}
 for(const path of ['/','/flight.html','/studio/']){
  const res=await get(path,true);assert.equal(res.status,200)
  for(const [,url] of (await res.text()).matchAll(/(?:src|href)="([^"]+)"/g)){
   if(!url.startsWith('#')&&!url.includes(':')){
    const asset=new URL(url,origin+path)
    const response=await get(asset.pathname,true)
    assert.equal(response.status,200,url);await response.body.cancel()
   }
  }
 }
 assert.equal((await get('/studio/')).status,401)
 assert.equal((await get('/studio/api/site')).status,401)
 assert.equal((await get('/server.mjs')).status,404)
 assert.equal((await get('/.env')).status,400)
 assert.equal((await (await get('/studio/api/site',true)).json()).admin,true)
 assert.equal((await (await get('/api/site')).json()).admin,false)
 assert.equal((await post('begin',{type:'text/html'})).status,400)
 assert.equal((await fetch(origin+'/studio/api/save',{method:'POST',headers:{...headers,origin:'https://example.org'}})).status,403)
 async function upload(type,file){
  const ref=await send('begin',{type}),parts=[]
  for(let i=0;i<file.length;i+=8388608)parts.push(await send('part?'+new URLSearchParams({...ref,n:parts.length+1}),file.subarray(i,i+8388608)))
  return (await send('finish',{...ref,parts})).url
 }
 const video=await readFile(join(root,'public/assets/noah.mp4'))
 const image=await readFile(join(root,'public/assets/noah-cover.jpg'))
 const url=await upload('video/mp4',video),thumbnail=await upload('image/jpeg',image)
 const site={theme:'Gold',packages:[],feedback:[],films:[{title:'Test',url,category:'Sports',thumbnail}],photos:[{title:'Photo',url:await upload('image/jpeg',image)}]}
 const first=await send('save',{site,revision:''})
 await stop();await boot()
 assert.deepEqual((await (await get('/api/site')).json()).site,site)
 assert.equal((await post('save',{site,revision:''})).status,409)
 const r=await fetch(origin+url,{headers:{range:'bytes=8388500-8388750'}})
 assert.equal(r.status,206);assert.deepEqual(Buffer.from(await r.arrayBuffer()),video.subarray(8388500,8388751))
 site.films[0].thumbnail=await upload('image/jpeg',image)
 site.films[0].thumbnailTime=18.431
 const second=await send('save',{site,revision:first.revision})
 assert.equal((await get(thumbnail)).status,404)
 assert.deepEqual(Buffer.from(await (await get(url)).arrayBuffer()),video)
 await send('save',{site:{...site,films:[],photos:[]},revision:second.revision})
 assert.equal((await get(url)).status,404)
 assert.equal((await get(site.photos[0].url)).status,404)
})
