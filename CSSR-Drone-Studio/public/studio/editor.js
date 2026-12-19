const q=id=>document.getElementById(id),msg=t=>q('status').textContent=t
let state,revision,dirty=false,busy=false
const pending=new Map()
function changed(){dirty=true;msg('Unsaved changes');q('save').disabled=false}
function button(parent,label,fn){
 const b=document.createElement('button');b.textContent=label;b.onclick=fn;parent.append(b);return b
}
const covers=new Map(),views=new WeakMap()
let jobs=Promise.resolve()
function categories(){
 const names=new Set(['Real estate','Weddings','Sports','Events','Travel','Hospitality','Commercial',...state.films.map(f=>f.category?.trim()).filter(Boolean)])
 q('categories').replaceChildren(...Array.from(names,n=>new Option(n,n)))
}
function refresh(row){
 const ui=views.get(row),entry=covers.get(row)
 if(!ui)return
 const src=entry?.preview||row.thumbnail
 ui.image.hidden=!src
 if(src){ui.image.src=src;if(ui.video)ui.video.poster=src}
 ui.note.textContent=entry?.note||(src?(Number.isFinite(row.thumbnailTime)?'Saved at '+timestamp(row.thumbnailTime):'Saved thumbnail'):'Optional cover image')
}
function setCover(row,file,note){
 const old=covers.get(row)
 if(old?.preview)URL.revokeObjectURL(old.preview)
 covers.set(row,{file,note,preview:URL.createObjectURL(file)})
 refresh(row)
}
function analyse(row,url){
 const task={note:'Waiting to select a thumbnail…'}
 covers.set(row,task)
 jobs=jobs.then(async()=>{
  if(covers.get(row)!==task)return
  try{
   const pick=await bestFrame(url,(i,n)=>{
    if(covers.get(row)!==task)return false
    task.note='Checking frame '+i+' of '+n;refresh(row)
   })
   if(covers.get(row)===task){row.thumbnailTime=pick.time;setCover(row,pick.file,'Auto-selected at '+pick.time.toFixed(1)+' s')}
  }catch{
   if(covers.get(row)===task){task.note='Cannot preview this codec here. Choose a cover, or convert to H.264 MP4 for web playback.';refresh(row)}
  }
 })
}
function coverControls(row,card){
 const wrap=document.createElement('div')
 wrap.className='cover'
 wrap.innerHTML='<img alt="Video thumbnail" hidden><div><p aria-live="polite"></p><label>Upload image<input type="file" accept="image/jpeg,image/png,image/webp,image/avif"></label></div>'
 card.append(wrap)
 views.set(row,{image:wrap.querySelector('img'),video:card.querySelector('video'),note:wrap.querySelector('p')})
 if(views.get(row).video){
  const choose=button(wrap.querySelector('div'),pending.has(row)?'Pick video frame':'Change thumbnail',()=>pickFrame(row))
  wrap.querySelector('label').before(choose)
 }
 wrap.querySelector('input').onchange=e=>{
  const f=e.target.files[0]
  if(!f)return
  if(!f.size||!e.target.accept.split(',').includes(f.type))return msg('Choose a JPEG, PNG, AVIF or WebP image.')
  delete row.thumbnailTime;setCover(row,f,'Custom thumbnail');changed()
 }
 refresh(row)
}

function render(){
 categories()
 document.documentElement.dataset.theme=state.theme
 q('colours').replaceChildren()
 for(const [name,color] of Object.entries({Blue:'#77dcfa',Gold:'#f4c66d',Emerald:'#62e5b2'})){
  const el=button(q('colours'),name,()=>{state.theme=name;render();changed()})
  el.setAttribute('aria-pressed',state.theme===name);el.style.setProperty('--swatch',color)
 }
 for(const k of ['films','photos','other'])q(k).replaceChildren()
 for(const k of ['films','photos','packages','feedback'])for(const row of state[k]){
  const card=document.createElement('article');q(k==='films'||k==='photos'?k:'other').append(card)
  const file=pending.get(row),video=k==='films'
  if(row.url||file){
   const media=document.createElement(video?'video':'img')
   media.src=file?.preview||(row.url==='assets/noah.mp4'?'/assets/noah.mp4':row.url)
   if(video){media.controls=true;media.preload='metadata';media.playsInline=true}else media.alt=row.title
   card.append(media)
  }
  if(video)coverControls(row,card)
  for(const [key,value] of Object.entries(row)){
   if(key==='thumbnail'||key==='thumbnailTime')continue
   if(key==='url'&&(file||value.startsWith('/media/')||value==='assets/noah.mp4'))continue
   const label=document.createElement('label')
   label.textContent=({features:'Features · one per line',price:'Price (₹)',url:'Direct HTTPS video link',description:k==='photos'?'Image description':'Description'})[key]||key[0].toUpperCase()+key.slice(1)
   const input=document.createElement(Array.isArray(value)||key==='description'?'textarea':'input')
   if(key==='category'){
    input.setAttribute('list','categories');input.placeholder='Type your own or choose a category';input.onchange=categories
   }
   if(key==='price')input.type='number'
   input.value=Array.isArray(value)?value.join('\n'):value
   input.oninput=()=>{row[key]=Array.isArray(value)?input.value.split('\n').filter(Boolean):key==='price'?Number(input.value):input.value;changed()}
   label.append(input);card.append(label)
  }
  if(k!=='packages')button(card,video?'Delete video':k==='photos'?'Delete photo':'Remove feedback',()=>{
   if(!confirm('Remove “'+(row.title||row.name||'this item')+'” when you save changes?'))return
   if(file)URL.revokeObjectURL(file.preview);pending.delete(row)
   const cover=covers.get(row);if(cover?.preview)URL.revokeObjectURL(cover.preview);covers.delete(row)
   state[k].splice(state[k].indexOf(row),1);render();changed()
  })
 }
}
function add(k,row){state[k].push(row);render();changed()}
q('link').onclick=()=>add('films',{title:'',category:'',url:'',description:''})
q('review').onclick=()=>add('feedback',{name:'',quote:''})
for(const [id,k] of [['videos','films'],['pictures','photos']])q(id).onchange=e=>{
 const files=Array.from(e.target.files);if(!files.length)return
 if(files.some(f=>!(k==='films'?videoType(f):e.target.accept.split(',').includes(f.type))||!f.size))return msg('Choose a non-empty file in a supported format.')
 for(const f of files){
 const row={title:f.name.replace(/\.[^.]+$/,''),url:'',description:''}
 if(k==='films')row.category=''
 const type=k==='films'?videoType(f):f.type
 const file=type===f.type?f:new File([f],f.name,{type})
 const preview=URL.createObjectURL(file)
 pending.set(row,{file,preview});state[k].push(row)
 if(k==='films')analyse(row,preview)
 }
 e.target.value='';render();changed()
}
async function api(path,data){
 const r=await fetch('/studio/api/'+path,data?{method:'POST',headers:{'x-cssr':'studio'},body:data instanceof Blob?data:JSON.stringify(data)}:{cache:'no-store'})
 if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Connection failed. Sign in again and retry.')
 const j=await r.json();if(!r.ok)throw Error(j.error);return j
}
async function upload(file){
 const ref=await api('begin',{type:file.type,size:file.size}),parts=[],chunk=8*1024*1024
 try{
 for(let i=0;i<file.size;i+=chunk){
  msg('Uploading '+file.name+' · '+Math.floor(i*100/file.size)+'%')
  parts.push(await api('part?'+new URLSearchParams({...ref,n:parts.length+1}),file.slice(i,i+chunk)))
 }
 return (await api('finish',{...ref,parts})).url
 }catch(e){await api('abort',ref).catch(()=>{});throw e}
}
q('save').onclick=async()=>{
 if(state.packages.some(x=>!Number.isFinite(x.price)||x.price<0))return msg('Check package prices.')
 if([...state.films,...state.photos].some(x=>!x.title.trim()))return msg('Every video and photo needs a title.')
 if(state.films.some(x=>!pending.has(x)&&!x.url.startsWith('/media/')&&x.url!=='assets/noah.mp4'&&!/^https:\/\//.test(x.url)))return msg('Enter a direct HTTPS video link.')
 for(const f of state.films){
  f.category=f.category.trim()
  if(!f.category||['other','all'].includes(f.category.toLowerCase()))return msg('Choose a specific category for “'+f.title+'”.')
 }
 busy=true;q('editor').disabled=q('save').disabled=true
 try{
 msg('Preparing thumbnails…');await jobs
 for(const [row,cover] of covers){
  if(!cover.file)continue
  row.thumbnail=await upload(cover.file)
  covers.delete(row);URL.revokeObjectURL(cover.preview)
 }
 for(const [row,{file,preview}] of pending){
   row.url=await upload(file);pending.delete(row);URL.revokeObjectURL(preview)
 }
 msg('Saving changes…');revision=(await api('save',{site:state,revision})).revision;dirty=false
 msg('Saved. Your website is up to date.');cssrStorage()
 }catch(e){msg(e.message)}finally{busy=false;render();q('editor').disabled=false;q('save').disabled=!dirty}
}
window.onbeforeunload=e=>{if(dirty||busy){e.preventDefault();e.returnValue=''}}
api('site').then(r=>{
 if(!r.admin)return msg('Sign in to Owner Studio to edit.')
 revision=r.revision;state=r.site||{...content,photos:[],theme:'Blue'}
 for(const f of state.films){
  if(!f.category||f.category==='Other')f.category=f.url==='assets/noah.mp4'?'Sports':''
  if(!f.thumbnail&&f.url==='assets/noah.mp4')f.thumbnail='/assets/noah-cover.jpg'
 }
 render();q('editor').disabled=false;msg('Changes appear on the website when you save.')
}).catch(e=>msg(e.message))

// Cloudflare storage meter, omitted on the local Node server.
async function cssrStorage(){
 try{
  const info=await api('storage')
  if(!Number.isFinite(info.used))return
  let region=document.getElementById('cssr-storage')
  if(!region){
   region=document.createElement('p');region.id='cssr-storage'
   document.querySelector('.bar').after(region)
  }
  const gb=n=>(Math.max(0,n)/1e9).toFixed(3)
  region.textContent='Portfolio storage · '+gb(info.used)+' GB used · '+gb(info.limit-info.used)+' GB available before the 9 GB upload limit.'
 }catch{}
}
cssrStorage()
