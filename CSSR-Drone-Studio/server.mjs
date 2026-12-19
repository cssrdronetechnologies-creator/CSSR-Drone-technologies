// CSSR standalone server. Only files under public/ are served directly.
import http from 'node:http'
import {randomBytes,randomUUID,timingSafeEqual} from 'node:crypto'
import {existsSync,createReadStream,createWriteStream,mkdirSync} from 'node:fs'
import {readFile,writeFile,stat,rename,rm,mkdir} from 'node:fs/promises'
import {pipeline} from 'node:stream/promises'
import {resolve,join,extname,sep} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('.',import.meta.url))
if(existsSync(join(root,'.env'))) process.loadEnvFile(join(root,'.env'))
const host=process.env.HOST||'127.0.0.1',port=Number(process.env.PORT||3000)
const local=host==='127.0.0.1' && process.env.NODE_ENV!=='production'
const password=process.env.STUDIO_PASSWORD||(local?randomBytes(18).toString('hex'):'')
if(password.length<16) throw Error('Set STUDIO_PASSWORD to at least 16 characters.')
const auth=Buffer.from('Basic '+Buffer.from('owner:'+password).toString('base64'))
const web=join(root,'public'),data=resolve(root,process.env.DATA_DIR||'data')
if(data===web||data.startsWith(web+sep))throw Error('Keep DATA_DIR outside public/.')
const temp=join(data,'temporary'),media=join(data,'media'),manifest=join(data,'portfolio.json')
for(const dir of [temp,media])mkdirSync(dir,{recursive:true})
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.mp4':'video/mp4','.pdf':'application/pdf'}
const formats=['video/mp4','video/webm','video/quicktime','video/x-matroska','video/x-msvideo','video/mpeg','video/3gpp','video/3gpp2','video/mp2t','video/x-ms-wmv','video/ogg','video/x-flv','application/mxf','image/jpeg','image/png','image/webp','image/avif']
const uuid=/^[a-f0-9-]{36}$/
const mediaURL=/^\/media\/[a-f0-9-]{36}$/
const check=(ok,message='Invalid request',code=400)=>{if(!ok)throw Object.assign(Error(message),{code})}
async function body(req,max=2*1024*1024){
 const chunks=[];let size=0
 for await(const chunk of req){size+=chunk.length;check(size<=max,'Request too large',413);chunks.push(chunk)}
 return Buffer.concat(chunks)
}
async function current(){
 try{return JSON.parse(await readFile(manifest,'utf8'))}
 catch(e){if(e.code==='ENOENT')return {revision:'',site:null};throw e}
}
function links(site){
 return site?[...site.films,...site.photos].flatMap(item=>[item.url,item.thumbnail].filter(Boolean)):[]
}
let saving=false
async function save({site,revision}){
 check(!saving,'Another save is in progress. Try again.',409)
 saving=true
 try{
  const old=await current()
  check(old.revision===revision,'Portfolio changed. Reload before saving.',409)
  check(['Blue','Gold','Emerald'].includes(site?.theme)&&['films','photos','packages','feedback'].every(k=>Array.isArray(site[k])))
  check(site.films.every(f=>f.category?.trim()&&!['all','other'].includes(f.category.trim().toLowerCase())),'Choose a video category.')
  check(site.packages.every(p=>Array.isArray(p.features)&&Number.isFinite(p.price)&&p.price>=0),'Check package prices.')
  const next=new Set(links(site))
  for(const link of next){
   check(typeof link==='string'&&(mediaURL.test(link)||link==='assets/noah.mp4'||link==='/assets/noah-cover.jpg'||/^https:\/\//i.test(link)),'Invalid media link')
   if(mediaURL.test(link))check(existsSync(join(media,link.slice(7),'file')),'Uploaded file missing')
  }
  const record={revision:randomUUID(),site}
  await writeFile(manifest+'.tmp',JSON.stringify(record,null,2))
  await rename(manifest+'.tmp',manifest)
  for(const link of links(old.site))if(mediaURL.test(link)&&!next.has(link))
    await rm(join(media,link.slice(7)),{recursive:true,force:true}).catch(()=>console.warn('Could not clean up removed file'))
  return {revision:record.revision}
 }finally{saving=false}
}
async function upload(req,url,action){
 const isPart=action==='part'
 const input=isPart?Object.fromEntries(url.searchParams):JSON.parse(await body(req))
 if(action==='save')return save(input)
 if(action==='begin'){
  check(formats.includes(input.type),'Unsupported media format')
  const id=randomUUID(),key='media/'+randomUUID()
  await mkdir(join(temp,id))
  await writeFile(join(temp,id,'info'),JSON.stringify({key,type:input.type}))
  return {key,id}
 }
 const {id,key}=input
 check(uuid.test(id)&&mediaURL.test('/'+key))
 const dir=join(temp,id),info=JSON.parse(await readFile(join(dir,'info'),'utf8'))
 check(key===info.key)
 if(action==='abort'){await rm(dir,{recursive:true,force:true});return {}}
 if(isPart){
  const n=Number(input.n)
  check(Number.isInteger(n)&&n>0&&n<=10000)
  const bytes=await body(req,8*1024*1024)
  check(bytes.length>0)
  await writeFile(join(dir,String(n)),bytes)
  return {partNumber:n,etag:String(n)}
 }
 check(action==='finish'&&Array.isArray(input.parts)&&input.parts.length>0)
 const parts=input.parts
 check(parts.length<=10000&&parts.every((p,i)=>p.partNumber===i+1))
 async function* chunks(){
  for(const part of parts)yield* createReadStream(join(dir,String(part.partNumber)))
 }
 await pipeline(chunks(),createWriteStream(join(dir,'file')))
 for(const p of parts)await rm(join(dir,String(p.partNumber)))
 await rename(dir,join(data,key))
 return {url:'/'+key}
}
async function serve(req,res,file,type){
 const s=await stat(file)
 check(s.isFile(),'Not found',404)
 let start=0,end=s.size-1
 const headers={'Content-Type':type,'Accept-Ranges':'bytes','Content-Length':s.size}
 const range=req.headers.range
 if(range){
  const m=/^bytes=(\d*)-(\d*)$/.exec(range)
  if(m){start=m[1]?Number(m[1]):Math.max(0,s.size-Number(m[2]));if(m[1]&&m[2])end=Math.min(end,Number(m[2]))}
  if(!m||start>end){res.writeHead(416,{'Content-Range':'bytes */'+s.size});res.end();return}
  headers['Content-Range']='bytes '+start+'-'+end+'/'+s.size
  headers['Content-Length']=end-start+1
 }
 res.writeHead(range?206:200,headers)
 if(req.method==='HEAD'||!s.size)return res.end()
 await pipeline(createReadStream(file,{start,end}),res)
}
const server=http.createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('Cache-Control','no-cache')
 const json=(value,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value))}
 try{
  const url=new URL(req.url,'http://localhost')
  let path=decodeURIComponent(url.pathname)
  check(!path.includes('\\')&&!path.includes('\0')&&!path.split('/').some(s=>s.startsWith('.')||s.includes(':')))
  if(path==='/studio'){res.writeHead(302,{Location:'/studio/'});res.end();return}
  const studio=path.startsWith('/studio/')
  if(studio){
   const supplied=Buffer.from(req.headers.authorization||'')
   if(supplied.length!==auth.length||!timingSafeEqual(auth,supplied)){
    res.setHeader('WWW-Authenticate','Basic realm="CSSR Studio", charset="UTF-8"')
    return json({error:'Owner sign-in required'},401)
   }
   res.setHeader('Cache-Control','no-store')
  }
  if(req.method==='POST'){
   check(studio&&path.startsWith('/studio/api/')&&req.headers['x-cssr']==='studio','Forbidden',403)
   check(!req.headers.origin||new URL(req.headers.origin).host===req.headers.host,'Origin mismatch',403)
   return json(await upload(req,url,path.slice('/studio/api/'.length)))
  }
  check(['GET','HEAD'].includes(req.method),'Method not allowed',405)
  if(path==='/api/site'||path==='/studio/api/site')return json({...await current(),admin:studio})
  if(mediaURL.test(path)){
   const dir=join(media,path.slice(7)),info=JSON.parse(await readFile(join(dir,'info'),'utf8'))
   return await serve(req,res,join(dir,'file'),info.type)
  }
  if(path.endsWith('/'))path+='index.html'
  if(path==='/flight.html')path='/index.html'
  const file=resolve(web,'.'+path)
  check(file.startsWith(web+sep)&&mime[extname(file)],'Not found',404)
  return await serve(req,res,file,mime[extname(file)])
 }catch(e){
  if(res.headersSent)return res.destroy()
  if(e.code==='ENOENT')return json({error:'Not found'},404)
  if(e instanceof SyntaxError||e instanceof URIError)return json({error:'Malformed request'},400)
  if(typeof e.code==='number')return json({error:e.message},e.code)
  console.error(e.message);json({error:'Storage error. Check your server logs.'},500)
 }
})
server.listen(port,host,()=>{
 console.log('CSSR running on http://'+host+':'+server.address().port+'/')
 if(!process.env.STUDIO_PASSWORD)console.log('Local /studio/ login: owner  Password: '+password)
})
