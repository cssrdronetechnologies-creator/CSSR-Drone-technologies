
function timestamp(t){
 const ms=Math.round(t*1000)
 return String(Math.floor(ms/60000)).padStart(2,'0')+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')
}
function pickFrame(row){
 const original=views.get(row).video
 if(!original)return
 original.pause()
 const dialog=document.createElement('dialog')
 dialog.className='picker'
 dialog.setAttribute('aria-labelledby','pickerTitle')
 dialog.innerHTML=`
 <div class="line"><strong id="pickerTitle">Choose a thumbnail</strong><button class="cancel">Cancel</button></div>
 <video muted playsinline preload="auto"></video>
 <div class="strip" aria-label="Suggested moments"></div>
 <input type="range" aria-label="Video position" min="0" step="0.001" value="0" disabled>
 <div class="line"><button class="back" disabled>− 0.03 s</button><output>Loading…</output><button class="next" disabled>+ 0.03 s</button></div>
 <p role="status">Drag the slider or pick a shot above. Fine-tune with the buttons.</p>
 <button class="use" disabled>Use this frame</button>`
 document.body.append(dialog)
 const el=s=>dialog.querySelector(s),v=el('video'),slider=el('input'),note=el('p'),use=el('.use')
 let active=true,limit=0,scout=null
 el('.cancel').onclick=()=>dialog.close()
 dialog.onclose=()=>{
  active=false
  for(const media of [v,scout])if(media){media.removeAttribute('src');media.load()}
  dialog.remove()
 }
 if(row.thumbnail){
  el('strong').textContent='Change thumbnail'
  const current=document.createElement('div')
  current.className='previous'
  const img=new Image();img.src=row.thumbnail;img.alt='Current saved thumbnail'
  current.append(img,document.createTextNode('Current thumbnail · '+row.title))
  v.before(current)
 }
 dialog.showModal()
 const unavailable=()=>{
  if(!active)return
  use.disabled=true;note.textContent='This browser cannot read this video. Try another browser or upload an image instead.'
  el('output').textContent='Unavailable'
 }
 v.onerror=unavailable
 function seek(t){
  const at=Math.min(limit,Math.max(0,t))
  slider.value=String(at)
  el('output').textContent=timestamp(at)
  use.disabled=true
  v.currentTime=at
 }
 function ready(){
  if(!v.seeking&&v.readyState>=2&&v.videoWidth)use.disabled=false
 }
 v.onseeked=ready;v.onloadeddata=ready;v.oncanplay=ready
 slider.oninput=()=>seek(Number(slider.value))
 el('.back').onclick=()=>seek(Number(slider.value)-.03)
 el('.next').onclick=()=>seek(Number(slider.value)+.03)
 async function strip(){
  scout=document.createElement('video');scout.muted=true;scout.playsInline=true
  try{
   await waitMedia(scout,'loadedmetadata',()=>{scout.src=v.src})
   for(let i=0;i<8&&active;i++){
    const t=(i+.5)*limit/8
    await waitMedia(scout,'seeked',()=>{scout.currentTime=t})
    if(!active)return
    const image=document.createElement('canvas')
    image.width=144;image.height=81
    const k=Math.max(144/scout.videoWidth,81/scout.videoHeight)
    const w=k*scout.videoWidth,h=k*scout.videoHeight
    image.getContext('2d').drawImage(scout,(144-w)/2,(81-h)/2,w,h)
    const b=button(el('.strip'),'',()=>seek(t))
    b.setAttribute('aria-label','Jump to '+timestamp(t));b.append(image)
   }
  }catch{/* The main timeline remains usable without the strip. */}
 }
 v.onloadedmetadata=()=>{
  if(!Number.isFinite(v.duration)||!v.duration)return unavailable()
  limit=Math.max(0,v.duration-.001)
  slider.max=String(limit)
  for(const selector of ['input','.next','.back'])el(selector).disabled=false
  seek(row.thumbnailTime??(original.currentTime||limit*.25))
  strip()
 }
 use.onclick=async()=>{
  if(v.seeking||v.readyState<2)return
  use.disabled=true
  try{
   const canvas=document.createElement('canvas'),scale=Math.min(1,1440/Math.max(v.videoWidth,v.videoHeight))
   canvas.width=Math.round(v.videoWidth*scale);canvas.height=Math.round(v.videoHeight*scale)
   const time=v.currentTime
   canvas.getContext('2d').drawImage(v,0,0,canvas.width,canvas.height)
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.93))
   if(!active)return
   if(!blob)throw Error()
   row.thumbnailTime=time
   setCover(row,new File([blob],'selected-frame.jpg',{type:'image/jpeg'}),'Selected at '+timestamp(time))
   original.load();changed();dialog.close()
  }catch{unavailable()}
 }
 v.src=original.src
}
