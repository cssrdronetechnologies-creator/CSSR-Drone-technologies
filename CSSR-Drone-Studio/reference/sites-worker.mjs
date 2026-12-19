const owner='REPLACE_WITH_OWNER_EMAIL_SHA256'
const formats=['video/mp4','video/webm','video/quicktime','video/x-matroska','video/x-msvideo','video/mpeg','video/3gpp','video/3gpp2','video/mp2t','video/x-ms-wmv','video/ogg','video/x-flv','application/mxf','image/jpeg','image/png','image/webp','image/avif']
const json=(value,status=200)=>Response.json(value,{status,headers:{'cache-control':'no-store'}})
const fail=(error,status=400)=>json({error},status)
const permitted=async r=>{
 const email=r.headers.get('oai-authenticated-user-email')?.trim().toLowerCase()
 if(!email)return false
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(email))
 return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')===owner
}
const valid=k=>/^media\/[a-f0-9-]{36}$/.test(k)
const manifest='portfolio.json'
export default {async fetch(r,env){
 const u=new URL(r.url),path=u.pathname,b=env.BUCKET
 try{
 if(path.startsWith('/media/')&&['GET','HEAD'].includes(r.method)){
 const k=path.slice(1)
 if(!valid(k))return fail('Missing file',404)
 const obj=await b.get(k,{range:r.headers})
 if(!obj)return fail('Missing file',404)
 const h=new Headers({'accept-ranges':'bytes','x-content-type-options':'nosniff','cache-control':'private, max-age=300'})
 obj.writeHttpMetadata(h)
 const partial=r.headers.has('range')&&obj.range
 if(partial)h.set('content-range','bytes '+partial.offset+'-'+(partial.offset+partial.length-1)+'/'+obj.size)
 h.set('content-length',partial?partial.length:obj.size)
 return new Response(r.method==='HEAD'?null:obj.body,{headers:h,status:partial?206:200})
 }
 if(!path.startsWith('/api/'))return env.ASSETS?env.ASSETS.fetch(r):fail('Page unavailable',404)
 const admin=await permitted(r)
 if(path==='/api/site'&&r.method==='GET'){
 const o=await b.get(manifest)
 return json({admin,revision:o?.etag||'',site:o?await o.json():null})
 }
 if(!admin)return fail('Please sign in with the site owner account.',403)
 if(r.method!=='POST'||r.headers.get('x-cssr')!=='studio'||(r.headers.get('origin')&&r.headers.get('origin')!==u.origin))return fail('Invalid request',403)
 const data=path==='/api/part'?Object.fromEntries(u.searchParams):await r.json()
 if(path==='/api/begin'){
 if(!formats.includes(data.type))return fail('Unsupported file format.')
 const key='media/'+crypto.randomUUID()
 const upload=await b.createMultipartUpload(key,{httpMetadata:{contentType:data.type}})
 return json({key,id:upload.uploadId})
 }
 if(path==='/api/save'){
 const {site,revision}=data
 if(!site||!['Blue','Gold','Emerald'].includes(site.theme)||!['films','photos','packages','feedback'].every(k=>Array.isArray(site[k]))||JSON.stringify(site).length>1000000)return fail('Invalid portfolio settings.')
 const links=s=>[...s.films,...s.photos].flatMap(x=>x.thumbnail?[x.url,x.thumbnail]:[x.url])
 if(site.films.some(x=>!x.category?.trim()||['all','other'].includes(x.category.trim().toLowerCase())))return fail('Choose a specific category for each video.')
 if(links(site).some(x=>typeof x!=='string'||(!valid(x.slice(1))&&x!=='assets/noah.mp4'&&x!=='/assets/noah-cover.jpg'&&!/^https:\/\//.test(x))))return fail('Use a secure HTTPS video link or a Studio upload.')
 const prev=await b.get(manifest)
 if((prev?.etag||'')!==revision)return fail('The portfolio changed elsewhere. Reload before saving.',409)
 const old=prev?await prev.json():null
 const saved=await b.put(manifest,JSON.stringify(site),{onlyIf:revision?{etagMatches:revision}:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/json'}})
 if(!saved)return fail('Reload before saving again.',409)
 if(old)for(const x of links(old))if(x.startsWith('/media/')&&!links(site).includes(x))await b.delete(x.slice(1))
 return json({revision:saved.etag})
 }
 if(!valid(data.key)||!data.id)return fail('Invalid upload.')
 const upload=b.resumeMultipartUpload(data.key,data.id)
 if(path==='/api/part')return json(await upload.uploadPart(Number(data.n),r.body))
 if(path==='/api/finish'){await upload.complete(data.parts);return json({url:'/'+data.key})}
 if(path==='/api/abort'){await upload.abort();return json({})}
 return fail('Unknown action',404)
 }catch(e){return fail('Storage request failed. Please retry.',500)}
}}
