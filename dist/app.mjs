
import {demo,initialPins,locate} from './core.mjs';
const el=id=>document.getElementById(id);
const make=(tag,text,cls)=>{const n=document.createElement(tag); if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
let mode='demo',version='base',pages=demo('base'),pins=initialPins.map(p=>({...p})),current=2,request='base',serial=0,busy=false,pdfModule,localPdfEnabled=false;
const tell=s=>el('note').textContent=s;
function button(label,fn,cls){const b=make('button',label,cls);b.type='button';b.onclick=fn;return b}
function refresh(){
 el('meta').textContent=mode==='demo'?({base:'Fictional case · Original bundle',insert:'Fictional case · Revised bundle · 10 pages inserted',review:'Fictional case · Revised bundle · One removal, one duplicate'}[version]):'Local PDF · '+(version==='base'?'Original bundle':'Revised bundle');
 el('count').textContent=pins.length+' '+(pins.length===1?'pin':'pins');
 el('pageno').textContent=current+' / '+pages.length;
 el('prev').disabled=busy||current<=1;
 el('next').disabled=busy||current>=pages.length;
 el('insert').disabled=busy||mode!=='demo'||version==='insert';
 el('review').disabled=busy||mode!=='demo'||version==='review';
 el('reset').disabled=busy;
 el('base').disabled=busy;
 el('revised').disabled=busy||mode!=='pdf';
 el('argument').disabled=busy;
 el('pinform').querySelector('button').disabled=busy;
 const list=el('pins');list.replaceChildren();
 if(!pins.length)list.append(make('p','No pins yet. Open an evidence page and add an argument below.'));
 for(const pin of pins){
  const {hits,status}=locate(pin.key,pages);
  const article=make('article',undefined,'pin'+(status==='matched'&&hits[0]===current?' active':''));
  article.append(make('p',pin.text));
  const row=make('div',undefined,'pinrow');
  const moved=status==='matched'&&pin.original!==hits[0];
  row.append(make('span',moved?'Page '+pin.original+' to '+hits[0]:status==='duplicate'?'Multiple matches':status==='missing'?'Needs review · Original page '+pin.original:'Page '+hits[0],'loc'+(status!=='matched'?' needs':moved?' move':'')));
  for(const n of hits)row.append(button('Open page '+n,()=>jump(n)));
  const remove=button('Remove',()=>{pins=pins.filter(x=>x!==pin);refresh()},'del');
  remove.setAttribute('aria-label','Remove note: '+pin.text);
  row.append(remove);article.append(row);list.append(article);
 }
 renderPage();
}
async function renderPage(){
 const n=++serial,page=pages[current-1],host=el('document');
 if(!page)return;
 if(!page.pdf){
  const sheet=make('div',undefined,'sheet');
  sheet.append(make('small',page.label.toUpperCase()),make('h3',page.title),make('hr'),make('p',page.body),make('small','MOCK EXHIBIT · BUNDLE PAGE '+current,'faux'));
  host.replaceChildren(sheet);return;
 }
 host.replaceChildren(make('p','Rendering PDF page…'));
 try{
  const vp=page.pdf.getViewport({scale:Math.min(1.8,1050/page.pdf.getViewport({scale:1}).width)});
  const canvas=make('canvas',undefined,'pdfcanvas');
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label','PDF evidence page '+current);
  canvas.width=Math.ceil(vp.width);canvas.height=Math.ceil(vp.height);
  await page.pdf.render({canvas,viewport:vp,annotationMode:0}).promise;
  if(n===serial)host.replaceChildren(canvas);
 }catch{if(n===serial)host.replaceChildren(make('p','This page couldn’t be rendered.'))}
}
function jump(n){if(n<1||n>pages.length||busy)return;current=n;refresh()}
function swap(newPages){
 const prev=pages[current-1]?.key;
 pages=newPages;
 const prior=locate(prev,pages);
 current=prior.status==='matched'?prior.hits[0]:1;
 refresh();
}
function setVersion(next){
 if(busy||mode!=='demo')return;
 version=next;swap(demo(next));
 tell(next==='insert'?'10 pages inserted after the cover. All original evidence pages were located. Open any pinned page to check.':'The email was removed and the receipt duplicated. PagePin flags both instead of guessing.');
}
el('insert').onclick=()=>setVersion('insert');
el('review').onclick=()=>setVersion('review');
el('reset').onclick=()=>{
 mode='demo';version='base';pages=demo('base');pins=initialPins.map(p=>({...p}));current=2;
 el('matter').textContent='Riverbend Trading v. Cedar Works';refresh();tell('Click “Insert 10 pages,” then open a pinned argument to verify its new page.');
};
el('prev').onclick=()=>jump(current-1);el('next').onclick=()=>jump(current+1);
el('pinform').onsubmit=e=>{
 e.preventDefault();const input=el('argument'),text=input.value.trim();if(!text||busy)return;
 pins.push({text,key:pages[current-1].key,original:current});input.value='';refresh();tell('Note pinned to the evidence on page '+current+'.');
};
async function fingerprint(pdf){
 const vp=pdf.getViewport({scale:Math.min(1,700/Math.max(pdf.view[2]-pdf.view[0],pdf.view[3]-pdf.view[1]))});
 const canvas=make('canvas');canvas.width=Math.ceil(vp.width);canvas.height=Math.ceil(vp.height);
 await pdf.render({canvas,viewport:vp,annotationMode:0}).promise;
 const bytes=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
 const hash=await crypto.subtle.digest('SHA-256',bytes);
 return canvas.width+'x'+canvas.height+':'+[...new Uint8Array(hash)].map(n=>n.toString(16).padStart(2,'0')).join('');
}
el('base').onclick=()=>{if(busy)return;request='base';el('pick').click()};
el('revised').onclick=()=>{if(busy||mode!=='pdf')return;request='revised';el('pick').click()};
el('pick').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f||busy||!localPdfEnabled)return;
 if(f.size>35*1024*1024){tell('This prototype accepts PDFs up to 35 MB. Try a smaller test bundle.');return}
 const kind=request;busy=true;refresh();tell('Reading PDF in this tab…');let task;let applied=false;let outcome='';
 try{
  task=pdfModule.getDocument({data:await f.arrayBuffer(),isEvalSupported:false,useWasm:false,standardFontDataUrl:new URL('./vendor/standard_fonts/',location.href).href});
  const doc=await task.promise;
  if(doc.numPages>120)throw Error('This prototype accepts up to 120 PDF pages.');
  const read=[];
  for(let i=1;i<=doc.numPages;i++){
   const pdf=await doc.getPage(i);read.push({pdf,key:await fingerprint(pdf)});
   if(i===doc.numPages||i%5===0)tell('Indexed '+i+' of '+doc.numPages+' pages locally…');
  }
  if(kind==='base'){
   mode='pdf';version='base';pages=read;pins=[];current=1;el('matter').textContent=f.name;
   outcome='Original loaded. Add one or more notes, then open a revised copy.';
  }else{
   version='revised';swap(read);el('matter').textContent=f.name;
   const unresolved=pins.filter(p=>locate(p.key,pages).status!=='matched').length;
   outcome=unresolved?unresolved+' pin(s) need review. The others point to their new pages.':'Revised bundle loaded. Open a pin to verify the match.';
  }
  applied=true;
 }catch(err){outcome=err?.message?.startsWith('This prototype')?err.message:'Could not read this PDF. Use a valid, unlocked test PDF.'}
 finally{if(!applied&&task)void task.destroy().catch(()=>{});busy=false;refresh();tell(outcome)}
};
el('reset').onclick();
if (location.protocol!=='file:') {
 (async()=>{
  try{
   pdfModule=await import('./vendor/build/pdf.mjs');
   pdfModule.GlobalWorkerOptions.workerSrc=new URL('./vendor/build/pdf.worker.mjs',location.href).href;
   localPdfEnabled=!!globalThis.crypto?.subtle;el('pdfBar').hidden=!localPdfEnabled;
  }catch{/* The fictional demo is fully independent of PDF support. */}
 })();
}
