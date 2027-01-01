import {Book,Photo,Spread,themes,LabelConfig} from './types';
export const BOOK_W=1200,BOOK_H=790;
const imageCache=new Map<string,Promise<HTMLImageElement>>();
export function loadImage(src:string){if(!imageCache.has(src))imageCache.set(src,new Promise<HTMLImageElement>((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>{imageCache.delete(src);reject(new Error('照片加载失败，请重试'));};img.src=src;}));return imageCache.get(src)!;}
function fit(ctx:CanvasRenderingContext2D,img:HTMLImageElement,x:number,y:number,w:number,h:number,mode='contain',fx=50,fy=50){const ratio=mode==='cover'?Math.max(w/img.naturalWidth,h/img.naturalHeight):Math.min(w/img.naturalWidth,h/img.naturalHeight);const iw=img.naturalWidth*ratio,ih=img.naturalHeight*ratio;ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.drawImage(img,x+(w-iw)*fx/100,y+(h-ih)*fy/100,iw,ih);ctx.restore();}
function text(ctx:CanvasRenderingContext2D,value:string,x:number,y:number,size:number,color:string,serif=false,align:CanvasTextAlign='left',maxWidth?:number){ctx.fillStyle=color;ctx.font=`${size}px ${serif?'Georgia,"Songti SC",SimSun,serif':'Arial,"Microsoft YaHei",sans-serif'}`;ctx.textAlign=align;ctx.fillText(value,x,y,maxWidth);}
function wrapped(ctx:CanvasRenderingContext2D,value:string,x:number,y:number,maxWidth:number,size:number,color:string,serif=true,lines=3){let line='',row=0;ctx.font=`${size}px ${serif?'Georgia,"Songti SC",SimSun,serif':'Arial,sans-serif'}`;for(const char of value){if(ctx.measureText(line+char).width>maxWidth&&line){text(ctx,line,x,y+row*size*1.5,size,color,serif);line='';row++;if(row===lines)return;}line+=char;}if(line)text(ctx,line,x,y+row*size*1.5,size,color,serif);}
export async function renderSpread(canvas:HTMLCanvasElement,book:Book,index:number,photos:Photo[],scale=1.5){
  const s=book.spreads[index];if(!s)return;const palette=themes[book.theme];canvas.width=BOOK_W*scale;canvas.height=BOOK_H*scale;const ctx=canvas.getContext('2d')!;ctx.scale(scale,scale);ctx.fillStyle=palette.paper;ctx.fillRect(0,0,BOOK_W,BOOK_H);
  const selected=s.photoIds.map(id=>photos.find(p=>p.id===id)).filter((p):p is Photo=>!!p);const images=await Promise.all(selected.map(p=>loadImage(p.src)));
  const draw=(i:number,x:number,y:number,w:number,h:number,mode=s.fit)=>{if(images[i])fit(ctx,images[i],x,y,w,h,mode,s.focusX,s.focusY);};
  if(s.layout==='cover'){
    text(ctx,'F O L I O   /   P H O T O G R A P H S',68,76,12,palette.muted);
    wrapped(ctx,book.title,68,210,400,58,palette.ink,true,3);text(ctx,book.subtitle||'把沿途的光，装订成册。',70,472,17,palette.muted,false,'left',400);
    ctx.fillStyle=palette.accent;ctx.fillRect(70,525,34,2);text(ctx,book.author||'A PERSONAL COLLECTION',70,570,13,palette.ink);text(ctx,'VOL. 01',70,730,12,palette.muted);
    draw(0,650,106,480,574,'contain');text(ctx,'每一次翻页，都是一次重逢。',890,730,12,palette.muted,false,'center');
  }else{
    text(ctx,s.chapter||book.title,54,45,12,palette.muted,false,'left',470);text(ctx,book.theme==='journal'?'THE TRAVEL JOURNAL':'SELECTED PHOTOGRAPHS',1146,45,10,palette.muted,false,'right');
    if(s.layout==='single'){draw(0,90,125,1020,520);}
    if(s.layout==='duo'){draw(0,55,110,495,552);draw(1,650,140,495,492);}
    if(s.layout==='editorial'){draw(0,50,170,500,470);draw(1,650,125,350,295);draw(2,835,470,300,200);}
    if(s.layout==='grid'){draw(0,65,120,470,245);draw(1,65,420,470,245);draw(2,665,120,470,245);draw(3,665,420,470,245);}
    if(s.layout==='full'){draw(0,50,85,1100,610,'cover');}
    if(s.caption)text(ctx,s.caption,600,721,15,palette.ink,true,'center',1000);
    text(ctx,String(index*2-1).padStart(2,'0'),54,756,11,palette.muted);text(ctx,String(index*2).padStart(2,'0'),1146,756,11,palette.muted,false,'right');
  }
  const shadow=ctx.createLinearGradient(588,0,612,0);shadow.addColorStop(0,'rgba(0,0,0,0)');shadow.addColorStop(.5,'rgba(0,0,0,.055)');shadow.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=shadow;ctx.fillRect(588,0,24,790);
}

// Quantize real photo pixels, trace contiguous color regions and simplify their contours.
// This geometric abstraction is deterministic; it does not claim semantic AI generation.
type Point=[number,number];
type Shape={points:Point[];color:string;area:number};
const shapeCache=new Map<string,{shapes:Shape[];width:number;height:number;colors:string[]}>();
function distance(p:Point,a:Point,b:Point){const dx=b[0]-a[0],dy=b[1]-a[1];const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);}
function simplify(points:Point[],eps:number):Point[]{if(points.length<3)return points;let max=0,at=0;for(let i=1;i<points.length-1;i++){const d=distance(points[i],points[0],points[points.length-1]);if(d>max){max=d;at=i;}}if(max<=eps)return [points[0],points[points.length-1]];return [...simplify(points.slice(0,at+1),eps).slice(0,-1),...simplify(points.slice(at),eps)];}
function abstraction(img:HTMLImageElement,key:string,detail:number){
  const cacheKey=key+detail;if(shapeCache.has(cacheKey))return shapeCache.get(cacheKey)!;
  const w=Math.round(35+detail*.65),h=Math.max(20,Math.round(w*img.naturalHeight/img.naturalWidth));const c=document.createElement('canvas');c.width=w;c.height=h;const cx=c.getContext('2d',{willReadFrequently:true})!;cx.drawImage(img,0,0,w,h);const pixels=cx.getImageData(0,0,w,h).data;
  const samples:number[][]=[];for(let i=0;i<pixels.length;i+=4)samples.push([pixels[i],pixels[i+1],pixels[i+2]]);
  const luminance=(p:number[])=>p[0]*.21+p[1]*.72+p[2]*.07;const sorted=[...samples].sort((a,b)=>luminance(a)-luminance(b));const k=5;let centers=Array.from({length:k},(_,i)=>[...sorted[Math.floor((i+.5)*sorted.length/k)]]);let labels=new Int16Array(samples.length);
  for(let n=0;n<8;n++){const sums=centers.map(()=>[0,0,0,0]);samples.forEach((p,i)=>{let best=0,d=Infinity;centers.forEach((v,j)=>{const diff=p.reduce((s,x,z)=>s+(x-v[z])**2,0);if(diff<d){d=diff;best=j;}});labels[i]=best;p.forEach((v,z)=>sums[best][z]+=v);sums[best][3]++;});centers=centers.map((v,i)=>sums[i][3]?sums[i].slice(0,3).map(x=>x/sums[i][3]):v);}
  const smooth=new Int16Array(labels);for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const counts=Array(k).fill(0);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)counts[labels[(y+dy)*w+x+dx]]++;smooth[y*w+x]=counts.indexOf(Math.max(...counts));}labels=smooth;
  const colors=centers.map(p=>`rgb(${p.map(v=>Math.round(v*.85+18)).join(',')})`);const shapes:Shape[]=[];const visited=new Uint8Array(w*h);const minArea=Math.max(3,Math.round((100-detail)/8));
  for(let start=0;start<w*h;start++){if(visited[start])continue;const color=labels[start],cells:number[]=[start];visited[start]=1;for(let qi=0;qi<cells.length;qi++){const i=cells[qi],x=i%w,y=Math.floor(i/w);for(const [nx,ny] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(nx>=0&&ny>=0&&nx<w&&ny<h){const at=ny*w+nx;if(!visited[at]&&labels[at]===color){visited[at]=1;cells.push(at);}}}if(cells.length<minArea)continue;
    const edges=new Map<string,Point[]>();const add=(a:Point,b:Point)=>{const key=a.join(',');if(!edges.has(key))edges.set(key,[]);edges.get(key)!.push(b);};const same=(x:number,y:number)=>x>=0&&y>=0&&x<w&&y<h&&labels[y*w+x]===color;
    cells.forEach(i=>{const x=i%w,y=Math.floor(i/w);if(!same(x,y-1))add([x,y],[x+1,y]);if(!same(x+1,y))add([x+1,y],[x+1,y+1]);if(!same(x,y+1))add([x+1,y+1],[x,y+1]);if(!same(x-1,y))add([x,y+1],[x,y]);});
    while(edges.size){const first=[...edges.keys()][0].split(',').map(Number) as Point;const loop:Point[]=[first];let pos=first;for(let guard=0;guard<w*h*4;guard++){const key=pos.join(','),next=edges.get(key)?.pop();if(!next)break;if(!edges.get(key)?.length)edges.delete(key);loop.push(next);pos=next;if(pos[0]===first[0]&&pos[1]===first[1])break;}if(loop.length>3){const area=Math.abs(loop.reduce((a,p,i)=>{const q=loop[(i+1)%loop.length];return a+p[0]*q[1]-q[0]*p[1];},0)/2);if(area>=minArea)shapes.push({points:simplify(loop,.65+(80-detail)*.013),color:colors[color],area});}}
  }
  const result={shapes:shapes.sort((a,b)=>b.area-a.area),width:w,height:h,colors};if(shapeCache.size>30)shapeCache.clear();shapeCache.set(cacheKey,result);return result;
}
export async function renderLabel(canvas:HTMLCanvasElement,photo:Photo,config:LabelConfig,scale=1.5){
  const W=700,H=config.showPhoto?1000:750;canvas.width=W*scale;canvas.height=H*scale;const ctx=canvas.getContext('2d')!;ctx.scale(scale,scale);const paper=config.style==='ivory'?'#f2eee5':config.style==='noir'?'#252822':'#fcfcf9';const ink=config.style==='noir'?'#f1eee7':'#3b4034';ctx.fillStyle=paper;ctx.fillRect(0,0,W,H);const img=await loadImage(photo.src);if(config.showPhoto)fit(ctx,img,0,0,W,410,'cover');
  const model=abstraction(img,photo.src,config.detail);const y=config.showPhoto?455:80;const boxH=config.showPhoto?350:450;const ratio=Math.min(520/model.width,boxH/model.height);const ox=(W-model.width*ratio)/2,oy=y+(boxH-model.height*ratio)/2;
  ctx.save();ctx.translate(ox,oy);ctx.scale(ratio,ratio);model.shapes.forEach(shape=>{ctx.beginPath();shape.points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fillStyle=shape.color;ctx.fill();});ctx.restore();
  ctx.fillStyle=config.style==='noir'?'#d3a785':'#ac573e';ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=1.5;ctx.strokeRect(300,H-140,20,20);ctx.fillRect(305,H-135,4,4);ctx.fillRect(312,H-128,4,4);text(ctx,'F',337,H-124,18,ink,true);text(ctx,config.title,W/2,H-75,29,ink,true,'center',560);text(ctx,config.subtitle||'A MOMENT, REIMAGINED.',W/2,H-40,11,ink,false,'center',560);
}
export function download(blob:Blob,name:string){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);}
export function canvasBlob(canvas:HTMLCanvasElement,type='image/png',quality=.94){return new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('导出失败')),type,quality));}
export async function exportBookPdf(book:Book,photos:Photo[],progress:(n:number)=>void){
  const pages:Uint8Array[]=[];for(let i=0;i<book.spreads.length;i++){const canvas=document.createElement('canvas');await renderSpread(canvas,book,i,photos,2);pages.push(new Uint8Array(await (await canvasBlob(canvas,'image/jpeg',.94)).arrayBuffer()));progress(i+1);}
  const enc=new TextEncoder(),chunks:Uint8Array[]=[];let length=0;const offsets:number[]=[0];const push=(data:string|Uint8Array)=>{const bytes=typeof data==='string'?enc.encode(data):data;chunks.push(bytes);length+=bytes.length;};const obj=(n:number,body:string)=>{offsets[n]=length;push(`${n} 0 obj\n${body}\nendobj\n`);};
  push('%PDF-1.4\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_,i)=>`${3+i*3} 0 R`).join(' ')}] >>`);
  pages.forEach((jpeg,i)=>{const n=3+i*3;obj(n,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 395] /Resources << /XObject << /Im ${n+1} 0 R >> >> /Contents ${n+2} 0 R >>`);offsets[n+1]=length;push(`${n+1} 0 obj\n<< /Type /XObject /Subtype /Image /Width 2400 /Height 1580 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);push(jpeg);push('\nendstream\nendobj\n');const content='q 600 0 0 395 0 0 cm /Im Do Q';obj(n+2,`<< /Length ${enc.encode(content).length} >>\nstream\n${content}\nendstream`);});
  const xref=length;push(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);offsets.slice(1).forEach(o=>push(`${String(o).padStart(10,'0')} 00000 n \n`));push(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);download(new Blob(chunks.map(c=>c.buffer as ArrayBuffer),{type:'application/pdf'}),`${book.title}.pdf`);
}
