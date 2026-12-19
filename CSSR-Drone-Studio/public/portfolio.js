const $ = selector => document.querySelector(selector);
const whatsapp = 'https://wa.me/919353858123?text=';
const safe = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
document.querySelectorAll('.wa').forEach(a=>a.href=whatsapp+encodeURIComponent('Hello CSSR, I would like to discuss a drone shoot.'));
$('#brochure').href='assets/CSSR_Brochure.pdf';
$('.ticker div').textContent='　✳　 AERIAL PERSPECTIVES　 ✳　 REAL ESTATE　 ✳　 DESTINATIONS　 ✳　 CINEMATIC STORIES　'.repeat(6);
$('#replay').onclick=()=>{window.scrollTo({top:0,behavior:'instant'});fly()};
const services=[
 ['Real estate','More than a property. A place in perspective.','Show the architecture, the approach and everything around it. Give buyers a reason to stop scrolling, and a clearer feel for the place.','Villas & apartments|Plots & developments|Property promotions'],
 ['Hospitality','Make them feel the escape. Before they arrive.','From a poolside retreat to a destination surrounded by nature, reveal the setting that makes your stay worth the journey.','Resorts & stays|Destinations|Travel stories'],
 ['Events & brands','Big moments. A bigger point of view.','Give your outdoor event or brand story a cinematic sense of scale. Thoughtful aerial visuals set the scene and bring the whole experience together.','Outdoor events|Brand films|Promotional campaigns']
];
function service(i){
 const [name,title,description,tags]=services[i];
 $('#service').innerHTML='<small>The '+name+' perspective</small><h3>'+title+'</h3><p>'+description+'</p>'+tags.split('|').map(t=>'<span class="tag">'+t+'</span>').join('')+'<div class="row"><a href="#contact">Let’s plan your shoot　　 ↗</a><small>0'+(i+1)+' / 03</small></div>';
 $('#service a').onclick=()=>$('select').selectedIndex=i+1;
 document.querySelectorAll('#tabs button').forEach((btn,j)=>{btn.classList.toggle('active',j===i);btn.setAttribute('aria-pressed',j===i)});
}
services.forEach(([name],i)=>{
 const btn=document.createElement('button');
 btn.innerHTML='<small>0'+(i+1)+'</small>　'+name;
 btn.onclick=()=>service(i);
 $('#tabs').append(btn);
});
service(0);
async function portfolio(){
 try{
  const response=await fetch('/api/site',{cache:'no-store'})
  const config=await response.json()
  if(config.site)Object.assign(content,config.site)
  document.documentElement.dataset.theme=content.theme||'Blue'
 }catch{}
 for(const f of content.films){
  if(f.url==='assets/noah.mp4'&&!f.thumbnail)f.thumbnail='/assets/noah-cover.jpg'
  if(!f.category||f.category==='Other')f.category=f.url==='assets/noah.mp4'?'Sports':'Films'
 }
 const dialog=$('dialog'), player=$('dialog video');
$('#close').onclick=()=>dialog.close();
dialog.onclose=()=>{player.pause();player.removeAttribute('src');player.load();player.hidden=false;$('dialog img').hidden=true;$('dialog a').hidden=false};
function showFilms(category){
 $('#films').replaceChildren();
 if(!content.films.length)$('#filters').hidden=true;
 for(const film of content.films){
  if(category!=='All'&&category!==film.category)continue;
  const card=document.createElement('button');
  card.className='film';
  card.setAttribute('aria-label','Watch '+film.title);
  card.innerHTML='<small>CSSR ORIGINAL FILM</small><svg viewBox="-245 -180 490 360" aria-hidden="true"><image href="assets/flight/f0.png" x="-245" y="-160" width="490" height="320"/></svg><span>▶</span><small>AERIAL FILM</small>';
  if(film.thumbnail){
   const img=new Image();img.src=film.thumbnail;img.alt='';img.loading='lazy';img.className='poster'
   card.querySelector('svg').replaceWith(img)
  }else{
  const preview=document.createElement('video')
  preview.muted=true;preview.playsInline=true;preview.preload='metadata';preview.src=film.url+'#t=0.2'
  card.querySelector('svg').replaceWith(preview)
  }
  card.onclick=()=>{
   $('dialog h3').textContent=film.title;
   $('dialog p').textContent=film.description;
   if(film.thumbnail)player.poster=film.thumbnail;else player.removeAttribute('poster')
   player.src=film.url;
   dialog.showModal();
   player.play().catch(()=>{if(player.error)$('dialog p').textContent='Film unavailable. Contact CSSR for the showreel.'});
  };
  const wrapper=document.createElement('div');wrapper.append(card);$('#films').append(wrapper);
  wrapper.insertAdjacentHTML('beforeend','<p><small>'+safe(film.category)+'</small></p><h3>'+safe(film.title)+'</h3>');
 }
}
for(const name of new Set(['All',...content.films.map(f=>f.category)])){
 const btn=document.createElement('button');
 btn.textContent=name+'　'+content.films.filter(f=>name==='All'||f.category===name).length;
 btn.onclick=()=>{document.querySelectorAll('#filters button').forEach(b=>b.classList.toggle('active',b===btn));showFilms(name)};
 $('#filters').append(btn);
}
$('#filters button').click();
for(const shot of content.photos||[]){
 $('#photos').hidden=false
 const b=document.createElement('button'),img=new Image()
 img.loading='lazy';img.alt=shot.description||shot.title;img.src=shot.url
 b.append(img,document.createTextNode(shot.title));$('.gallery').append(b)
 b.onclick=()=>{
   player.hidden=true;$('dialog a').hidden=true
   const full=$('dialog img');full.hidden=false;full.src=shot.url;full.alt=img.alt
   $('dialog h3').textContent=shot.title;$('dialog p').textContent=shot.description
   dialog.showModal()
 }
}
if(content.feedback.length)$('#stories').innerHTML=content.feedback.map(f=>'<h3>“'+safe(f.quote)+'”</h3><p>'+safe(f.name)+'</p>').join('');
content.packages.forEach(({name,price,features},i)=>{
 const plan=document.createElement('article');
 plan.innerHTML='<small>'+['The still story','The complete picture','The extended story'][i]+'</small><h3>'+safe(name)+'</h3><div class="price '+(i===1?'active':'')+'"><sup>₹ </sup>'+Number(price).toLocaleString('en-IN')+'</div><ul>'+features.map(t=>'<li>'+safe(t)+'</li>').join('')+'</ul><a class="btn '+(i===1?'blue':'')+'" href="#contact">Choose '+safe(name)+'　 ↗</a>';
 plan.querySelector('a').onclick=()=>{$('#choice').textContent=name+' — ₹'+Number(price).toLocaleString('en-IN');const remove=document.createElement('button');remove.type='button';remove.textContent='　×';remove.ariaLabel='Clear package';remove.onclick=()=>$('#choice').replaceChildren();$('#choice').append(remove)};
 $('#plans').append(plan);
});
}
portfolio();
$('#steps').innerHTML=[
 ['Share your vision','The location. The idea. Where the visuals need to take you.'],
 ['We plan the flight','Location checks, permissions, scope and a clear quotation.'],
 ['We capture the story','Considered flight paths. Purposeful framing. Cinematic movement.'],
 ['Your story takes off','Edited files, delivered digitally on an agreed timeline.']
].map(([title,text],i)=>'<div><b>0'+(i+1)+'</b><h3>'+title+'</h3><p>'+text+'</p></div>').join('');
$('#faq').innerHTML=[
 ['Can you fly at my location?','Send your map pin on WhatsApp. We review flight feasibility and any required permissions before confirming a shoot. Flights depend on airspace, safety, weather and local requirements.'],
 ['How do we choose the right package?','Start with the type of content you need: photographs, a cinematic film, or both. Share the location and how you plan to use the visuals, and we will help you choose the scope.'],
 ['When will I receive the edited files?','We agree the delivery date when confirming the project. Editing scope, film length and revisions affect the schedule. High-resolution files are delivered digitally.'],
 ['Do you offer mapping, inspections or drone shows?','These are part of our future vision. Our current services focus on aerial photography and cinematic videography.']
].map(([q,a],i)=>'<details '+(i?'':'open')+'><summary>'+q+'</summary><p>'+a+'</p></details>').join('');
$('form').onsubmit=e=>{
 e.preventDefault();
 const lines=['Hello CSSR, I would like to discuss a drone shoot.',$('#choice').firstChild?.textContent,...Array.from(new FormData(e.target),([key,value])=>key+': '+value)];
 window.open(whatsapp+encodeURIComponent(lines.filter(Boolean).join('\n')),'_blank','noopener');
};

// Use the actual pointing device, including a mouse connected to a tablet.
(()=>{
 const pilot=document.querySelector('#pilot'),root=document.documentElement;
 const hide=()=>{root.classList.remove('drone-pointer');pilot.classList.remove('on')};
 let timer;
 function point(e){
   if(e.target.closest('input,textarea,select,dialog,[contenteditable]'))return hide();
   const touch=e.pointerType==='touch';
   clearTimeout(timer);
   pilot.style.transform='translate3d('+e.clientX+'px,'+(e.clientY-(touch?36:0))+'px,0) translate(-50%,-50%)';
   pilot.classList.add('on');
   root.classList.toggle('drone-pointer',!touch);
   if(touch)timer=setTimeout(hide,800);
 }
 for(const event of ['pointerover','pointermove','pointerdown'])document.addEventListener(event,point,{passive:true});
 document.documentElement.addEventListener('pointerleave',hide);
 window.addEventListener('blur',hide);
 document.addEventListener('pointercancel',hide);
})();
