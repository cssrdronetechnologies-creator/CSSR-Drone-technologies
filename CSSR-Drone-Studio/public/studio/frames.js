// Identify media by extension as phones may report a blank or generic MIME type.
const videoTypes={
 mp4:'video/mp4',m4v:'video/mp4',mov:'video/quicktime',qt:'video/quicktime',
 webm:'video/webm',mkv:'video/x-matroska',avi:'video/x-msvideo',
 mpg:'video/mpeg',mpeg:'video/mpeg',mpe:'video/mpeg','3gp':'video/3gpp','3g2':'video/3gpp2',
 mts:'video/mp2t',m2ts:'video/mp2t',ts:'video/mp2t',wmv:'video/x-ms-wmv',
 ogv:'video/ogg',flv:'video/x-flv',mxf:'application/mxf',vob:'video/mpeg'
}
function videoType(file){
 const ext=file.name.split('.').pop().toLowerCase()
 return Object.hasOwn(videoTypes,ext)?videoTypes[ext]:Object.values(videoTypes).includes(file.type)?file.type:null
}
function quality({data,width:w,height:h}){
 const gray=new Float32Array(w*h)
 let sum=0,sq=0,clip=0,chroma=0,edge=0,focus=0
 for(let i=0;i<gray.length;i++){
  const j=i*4,r=data[j],g=data[j+1],b=data[j+2],l=.2126*r+.7152*g+.0722*b
  gray[i]=l;sum+=l;sq+=l*l;clip+=l<14||l>245?1:0
  chroma+=Math.max(r,g,b)-Math.min(r,g,b)
 }
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  const i=y*w+x
  const detail=Math.min(100,Math.abs(4*gray[i]-gray[i-1]-gray[i+1]-gray[i-w]-gray[i+w]))
  edge+=detail
  if(x>w*.22&&x<w*.78&&y>h*.2&&y<h*.8)focus+=detail
 }
 const n=w*h,mean=sum/n,contrast=Math.sqrt(Math.max(0,sq/n-mean*mean))
 return (edge+focus)/n+contrast*.55+Math.min(65,chroma/n)*.16-Math.abs(mean-125)*.22-clip/n*85
}
function waitMedia(video,event,run){
 return new Promise((resolve,reject)=>{
  const finish=ok=>{clearTimeout(timer);video.removeEventListener(event,yes);video.removeEventListener('error',no);ok?resolve():reject(Error('Cannot decode this video'))}
  const yes=()=>finish(true),no=()=>finish(false),timer=setTimeout(no,10000)
  video.addEventListener(event,yes);video.addEventListener('error',no)
  try{run()}catch{no()}
 })
}
async function bestFrame(url,progress){
 const v=document.createElement('video'),sample=document.createElement('canvas'),cover=document.createElement('canvas')
 v.playsInline=true;v.muted=true;v.preload='auto'
 const ctx=sample.getContext('2d',{willReadFrequently:true})
 try{
  await waitMedia(v,'loadedmetadata',()=>{v.src=url;v.load()})
  if(!v.videoWidth||!Number.isFinite(v.duration)||v.duration<=0)throw Error('No readable frames')
  const ratio=v.videoWidth/v.videoHeight
  sample.width=Math.max(8,Math.round(224*Math.min(1,ratio)))
  sample.height=Math.max(8,Math.round(224/Math.max(1,ratio)))
  const scale=Math.min(1,1440/Math.max(v.videoWidth,v.videoHeight))
  cover.width=Math.round(v.videoWidth*scale);cover.height=Math.round(v.videoHeight*scale)
  let best=-Infinity,time=0
  const count=Math.min(16,Math.max(3,Math.ceil(v.duration*2)))
  for(let i=0;i<count;i++){
   if(progress(i+1,count)===false)throw Error('Cancelled')
   const t=v.duration*(.06+.88*i/(count-1))
   try{await waitMedia(v,'seeked',()=>{v.currentTime=t})}catch{break}
   ctx.drawImage(v,0,0,sample.width,sample.height)
   const score=quality(ctx.getImageData(0,0,sample.width,sample.height))
   if(score>best){best=score;time=t;cover.getContext('2d').drawImage(v,0,0,cover.width,cover.height)}
  }
  if(!Number.isFinite(best)||best< -65)throw Error('No usable frame')
  const blob=await new Promise(resolve=>cover.toBlob(resolve,'image/jpeg',.89))
  if(!blob)throw Error('No cover')
  return {file:new File([blob],'thumbnail.jpg',{type:'image/jpeg'}),time}
 }finally{v.removeAttribute('src');v.load()}
}
