const fs=require('node:fs')
const id=process.argv[2]
if(!/^[a-f0-9]{32}$/i.test(id))throw Error('Supply the 32-character KV namespace ID')
const root='CSSR-Drone-Studio/public'
if(fs.existsSync('kv-public'))throw Error('Run in a clean build directory')
fs.cpSync(root,'kv-public',{recursive:true,filter:p=>p!==root+'/studio'&&!p.split('/').some(s=>s.startsWith('.'))})
let html=fs.readFileSync('kv-public/index.html','utf8')
if(!html.includes('portfolio.js')||!html.includes('content.js'))throw Error('Check the site script names')
fs.writeFileSync('kv-public/index.html',html.replace(/<script[^>]*src=["'](?:\.\/|\/)?portfolio\.js[^"']*["'][^>]*>/i,m=>'<script src="/kv-player.js"></script>'+m))
fs.writeFileSync('kv-public/kv-player.js',youtube.toString()+';('+player.toString()+')()')
function youtube(s){
 try{
 const u=new URL(s),h=u.hostname.replace(/^(www\.|m\.|music\.)/,'')
 if(u.protocol!=='https:')return
 const v=h==='youtu.be'?u.pathname.slice(1):['youtube.com','youtube-nocookie.com'].includes(h)?u.searchParams.get('v')||u.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1]:null
 if(v&&/^[\w-]{11}$/.test(v))return v
 }catch{}
}
function player(){
 document.addEventListener('click',e=>{
 const card=e.target.closest('#films button')
 if(!card)return
 const cards=[...document.querySelectorAll('#films button')]
 const category=document.querySelector('#filters .active')?.textContent.split('　')[0]
 const list=content.films.filter(f=>!category||category==='All'||f.category===category)
 let film=list[cards.indexOf(card)]
 const label=card.getAttribute('aria-label')
 if(label&&label!=='Watch '+film?.title)film=content.films.find(f=>'Watch '+f.title===label)||film
 const v=youtube(film?.url)
 if(!v)return
 const d=document.querySelector('dialog'),video=d?.querySelector('video')
 if(!video)return
 e.preventDefault();e.stopImmediatePropagation()
 const frame=document.createElement('iframe')
 frame.title=film.title;frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen'
 frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin'
 frame.style='display:block;width:100%;aspect-ratio:16/9;border:0'
 frame.src='https://www.youtube-nocookie.com/embed/'+v+'?autoplay=1&playsinline=1'
 d.querySelector('h3').textContent=film.title;d.querySelector('p').textContent=film.description||''
 video.hidden=true;video.style.display='none';video.after(frame)
 d.addEventListener('close',()=>{frame.remove();video.style.display='';video.hidden=false},{once:true})
 d.showModal()
 },true)
}
function studio(){
 const el=id=>document.getElementById(id),status=t=>el('status').textContent=t
 let site,revision,dirty=false
 function changed(){dirty=true;status('Unsaved changes')}
 function draw(){
 document.body.dataset.theme=site.theme
 el('theme').value=site.theme
 for(const key of ['films','photos','packages','feedback']){
 const box=el(key);box.replaceChildren()
 site[key].forEach((item,i)=>{
 const card=document.createElement('article');box.append(card)
 const film=key==='films',photo=key==='photos'
 const fields=film||photo?['title','url','category','description',...(film?['thumbnail']:[])]:key==='packages'?['name','price','features']:['name','quote']
 const preview=new Image();preview.hidden=true;card.append(preview)
 const refresh=()=>{
 const v=youtube(item.url)
 const url=photo?item.url:film?(item.thumbnail||(v?'https://i.ytimg.com/vi/'+v+'/hqdefault.jpg':'')):''
 preview.hidden=!url
 if(url&&/^https:\/\//.test(url))preview.src=url
 else if(url==='/assets/noah-cover.jpg')preview.src=url
 }
 refresh()
 for(const field of fields){
 const label=document.createElement('label')
 label.textContent=({url:film?'YouTube link':'Direct HTTPS image link',thumbnail:'Optional cover image URL',features:'Features, one per line',price:'Price in ₹'})[field]||field
 const input=document.createElement(['description','features','quote'].includes(field)?'textarea':'input')
 input.value=field==='features'?item.features.join('\n'):item[field]??''
 if(field==='url'&&item.url==='assets/noah.mp4')input.readOnly=true
 input.oninput=()=>{item[field]=field==='features'?input.value.split('\n'):field==='price'?Number(input.value):input.value.trim();changed()}
 input.onchange=refresh;label.append(input);card.append(label)
 }
 if(key!=='packages'){
 const b=document.createElement('button');b.textContent='Remove';b.onclick=()=>{if(confirm('Remove from the portfolio on your next publish?')){site[key].splice(i,1);changed();draw()}};card.append(b)
 }
 })
 }
 }
 async function api(data){
 const r=await fetch('/studio/api/site',data?{method:'POST',headers:{'Content-Type':'application/json','X-CSSR':'studio'},body:JSON.stringify(data)}:{cache:'no-store'})
 if(!r.ok)throw Error(await r.text())
 return r.json()
 }
 async function load(){
 const data=await api();revision=data.revision
 site=data.site||{theme:'Blue',photos:[],...structuredClone(content)}
 for(const f of site.films)if(f.autoCover)f.thumbnail=''
 draw();el('editor').hidden=false;el('save').disabled=false;status('Ready')
 }
 for(const b of document.querySelectorAll('[data-add]'))b.onclick=()=>{
 const k=b.dataset.add;site[k].unshift({});draw();changed();el(k).querySelector('input').focus()
 }
 el('theme').onchange=e=>{site.theme=e.target.value;changed();draw()}
 el('save').onclick=async()=>{
 el('save').disabled=true;el('editor').inert=true
 try{
 const result=await api({site,revision});revision=result.revision;dirty=false;status('Published. Updates can take a minute or longer.')
 }catch(e){status(e.message)}finally{el('save').disabled=false;el('editor').inert=false}
 }
 window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=''}}
 load().catch(e=>status(e.message))
}
const page=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>CSSR Owner Studio</title>
<style>*{box-sizing:border-box}body{background:#080f1b;color:#edf6ff;font:16px system-ui;max-width:880px;margin:auto;padding:16px;--a:#79daff}body[data-theme=Gold]{--a:#ffd17c}body[data-theme=Emerald]{--a:#64ecc0}header{position:sticky;top:0;background:#080f1bf7;padding:12px 0;border-bottom:1px solid #27405b}a,h2{color:var(--a)}article{background:#111f30;padding:18px;margin:16px 0;border-radius:14px}label{display:block;margin:10px 0;text-transform:capitalize}input,textarea,select,button{font:inherit;color:inherit;background:#081421;border:1px solid #39536e;padding:10px;border-radius:7px}input,textarea{display:block;width:100%;margin-top:5px}textarea{min-height:95px}button{background:var(--a);color:#09121e;cursor:pointer}article button{background:#ffd4ca}img{max-width:100%;max-height:160px}#status{display:block;margin:8px 0}</style>
<header><button disabled id="save">Publish</button>　<a href="/" target="_blank" rel="noopener">View website ↗</a><span role="status" id="status">Loading…</span></header>
<main hidden id="editor"><h1>CSSR Owner Studio</h1>Theme <select id="theme"><option>Blue</option><option>Gold</option><option>Emerald</option></select>
<h2>Films</h2><button data-add="films">Add YouTube video</button><div id="films"></div>
<h2>Photography</h2><button data-add="photos">Add photo link</button><div id="photos"></div>
<h2>Packages</h2><div id="packages"></div><h2>Client feedback</h2><button data-add="feedback">Add feedback</button><div id="feedback"></div></main>
<script src="/content.js"></script><script>${youtube.toString()};(${studio.toString()})()</script>`
async function handler(r,env){
 const u=new URL(r.url),p=u.pathname,admin=p==='/studio'||p.startsWith('/studio/')
 const respond=(s,status=200,headers={})=>new Response(s,{status,headers:{'Cache-Control':'private, no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff',...headers}})
 const json=x=>respond(JSON.stringify(x),200,{'Content-Type':'application/json'})
 if(admin){
 if(!/^[!-~]{16,128}$/.test(env.STUDIO_PASSWORD||''))return respond('Set STUDIO_PASSWORD in Worker secrets.',503)
 const hash=s=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))
 if(!crypto.subtle.timingSafeEqual(await hash(r.headers.get('authorization')||''),await hash('Basic '+btoa('owner:'+env.STUDIO_PASSWORD))))return respond('Login required',401,{'WWW-Authenticate':'Basic realm="CSSR Studio"'})
 if(p==='/studio'||p==='/studio/')return respond(page,200,{'Content-Type':'text/html; charset=utf-8'})
 if(p!=='/studio/api/site')return respond('Missing',404)
 }else if(p!=='/api/site')return env.ASSETS.fetch(r)
 if(!env.PORTFOLIO)return respond('Missing KV binding',503)
 if(r.method==='GET')return json(await env.PORTFOLIO.get('portfolio-v1','json')||{revision:'',site:null})
 if(!admin||r.method!=='POST'||r.headers.get('origin')!==u.origin||r.headers.get('x-cssr')!=='studio')return respond('Forbidden',403)
 const raw=await r.text()
 if(raw.length>500000)return respond('Portfolio too large',413)
 try{
 const {site,revision}=JSON.parse(raw)
 const valid=s=>{try{const url=new URL(s);return url.protocol==='https:'&&!url.username&&!url.password}catch{return false}}
 const title=x=>typeof x==='string'&&x.trim()
 if(!['Blue','Gold','Emerald'].includes(site.theme)||!['films','photos','feedback','packages'].every(k=>Array.isArray(site[k])))throw Error()
 for(const f of site.films){
 const v=youtube(f.url)
 if(!title(f.title)||!title(f.category)||/^(all|other)$/i.test(f.category)||(!v&&f.url!=='assets/noah.mp4'))return respond('Check film titles, specific categories and YouTube URLs.',400)
 if(f.thumbnail&&f.thumbnail!=='/assets/noah-cover.jpg'&&!valid(f.thumbnail))return respond('Use HTTPS for cover images.',400)
 f.autoCover=!!v&&!f.thumbnail
 if(f.autoCover)f.thumbnail='https://i.ytimg.com/vi/'+v+'/hqdefault.jpg'
 f.description||=''
 }
 for(const a of site.photos){if(!title(a.title)||!valid(a.url))return respond('Each photo needs a title and direct HTTPS image link.',400);a.description||=''}
 if(site.packages.some(x=>!title(x.name)||!Number.isFinite(x.price)||x.price<0||!Array.isArray(x.features))||site.feedback.some(x=>!title(x.name)||!title(x.quote)))throw Error()
 const old=await env.PORTFOLIO.get('portfolio-v1','json')
 if((old?.revision||'')!==revision)return respond('Version changed. Wait a minute and reload before editing.',409)
 const next=crypto.randomUUID()
 await env.PORTFOLIO.put('portfolio-v1',JSON.stringify({site,revision:next}))
 return json({revision:next})
 }catch{return respond('Check your fields and KV availability, then retry.',400)}
}
fs.writeFileSync('kv-worker.mjs','const page='+JSON.stringify(page)+';\n'+youtube.toString()+'\nexport default {fetch:'+handler.toString()+'}')
fs.writeFileSync('kv-config.json',JSON.stringify({name:'cssr-drone-technologies',main:'kv-worker.mjs',compatibility_date:'2026-01-01',workers_dev:true,preview_urls:false,assets:{directory:'./kv-public',binding:'ASSETS',run_worker_first:['/studio','/studio/*','/api/*']},kv_namespaces:[{binding:'PORTFOLIO',id}]}))
