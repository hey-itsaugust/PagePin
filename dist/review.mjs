
import {analyze,sample,dates} from './review-engine.mjs';
const el=id=>document.getElementById(id);
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
let pages=[],data={events:[],questions:[]},tab='events',selected=null,limit=16,blob='',job=0;
const say=text=>el('status').textContent=text;
const num=e=>'Page '+e.page;
const sub=e=>e.dates.length===1?e.dates[0].label+(e.inherited?' · page heading':e.dates[0].sort===null?' · year missing':''):e.dates.length?'Multiple dates · verify':'No explicit date';
function appendHighlights(target,e){
 const raw=e.text;
 const time=[...raw.matchAll(/\b(?:[01]?\d|2[0-3]):[0-5]\d(?:\s?[ap]\.?m\.?)?|\b(?:1[0-2]|[1-9])\s?[ap]m\b/gi)].map(x=>[x.index,x.index+x[0].length,'date']);
 const ranges=[...e.own.map(d=>[d.index,d.end,'date']),...time];
 if(e.verb)ranges.push([...e.verb,'action']);
 if(e.reason){const i=raw.indexOf(e.reason);if(i>=0)ranges.push([i,i+e.reason.length,'action']);}
 ranges.sort((a,b)=>a[0]-b[0]||b[1]-a[1]);
 let end=0;for(const [a,b,cls] of ranges){
  if(a<end)continue;target.append(document.createTextNode(raw.slice(end,a)),node('mark',raw.slice(a,b),cls));end=b}
 target.append(document.createTextNode(raw.slice(end)));
}
function showSource(e,focus=false){
 selected=e; el('sourceNo').textContent=e?num(e):'No passage selected';
 const sheet=el('sheet');sheet.replaceChildren();
 if(!e){sheet.append(node('h3','No evidence selected'),node('p','Open a case file, paste text, or try the sample.'));return;}
 sheet.append(node('small',e.type.toUpperCase()),node('h3',sub(e)));
 const excerpt=node('p',undefined,'sourceExcerpt');appendHighlights(excerpt,e);sheet.append(excerpt);
 if(blob){const link=node('a','Open original PDF at '+num(e).toLowerCase());link.href=blob+'#page='+e.page;link.target='_blank';link.rel='noopener';sheet.append(link);}
 const context=node('p',undefined,'pageText'), text=pages[e.page-1]||'';
 const at=text.indexOf(e.text);
 if(at>=0){context.append(document.createTextNode(text.slice(0,at)),node('mark',e.text),document.createTextNode(text.slice(at+e.text.length)));}
 else context.textContent=text;
 const details=node('details');details.append(node('summary','Read extracted text from '+num(e).toLowerCase()),context);sheet.append(details);
 if(focus&&matchMedia('(max-width:780px)').matches){el('sourceHead').tabIndex=-1;el('sourceHead').focus({preventScroll:true});el('sourceHead').scrollIntoView({block:'start'});}
}
function render(){
 const filter=el('filter').value.toLocaleLowerCase().trim();
 el('events').setAttribute('aria-pressed',String(tab==='events'));
 el('questions').setAttribute('aria-pressed',String(tab==='questions'));
 el('events').textContent='Timeline ('+data.events.length+')';
 el('questions').textContent='Questions ('+data.questions.length+')';
 const list=el('results');list.replaceChildren();
 const rows=data[tab].filter(x=>{const e=x.event||x;return [x.question,e.text,e.actor,e.target,e.type,sub(e)].join(' ').toLocaleLowerCase().includes(filter)});
 if(!rows.length)list.append(node('p',filter?'No findings match this filter.':tab==='questions'?'No follow-up questions generated. This does not mean the file is complete.':'No dated passages or event phrases found in this text.'));
 for(const x of rows.slice(0,limit)){
  const e=x.event||x, card=node('article',undefined,'pin');
  const top=node('div',undefined,'overline');top.append(node('span',e.type,'chip'),node('span',sub(e),'date-read'));card.append(top);
  if(x.question){card.append(node('p',x.question,'question'));const quote=node('p',undefined,'via');appendHighlights(quote,e);card.append(quote);}
  else{
   const p=node('p');appendHighlights(p,e);card.append(p);
   const named=[e.actor?'Actor as written: '+e.actor:'',e.target?'Other party as written: '+e.target:''].filter(Boolean);
   if(named.length)card.append(node('p',named.join(' · '),'details'));
   if(e.reason)card.append(node('p','Stated reason: '+e.reason,'details'));
  }
  const show=node('button','View source · '+num(e));show.type='button';show.onclick=()=>showSource(e,true);card.append(show);list.append(card);
 }
 el('more').hidden=rows.length<=limit;
}
function release(){if(blob){URL.revokeObjectURL(blob);blob='';}}
function apply(title,items,{file=null,meta='',ocr=0}={}){
 release();if(file)blob=URL.createObjectURL(file);
 pages=items;data=analyze(pages);tab='events';limit=16;el('filter').value='';
 el('matter').textContent=title;el('meta').textContent=meta||items.length+' '+(items.length===1?'page':'pages')+' reviewed in this browser tab.';
 showSource(data.events[0]||null);render();
 const stats=data.events.length+' candidate passages · '+data.questions.length+' follow-up questions.';
 say((ocr?'No readable text on '+ocr+' '+(ocr===1?'page':'pages')+'. Those pages were skipped. ':'')+stats+' Check the original wording before relying on a finding.');
}
el('events').onclick=()=>{tab='events';limit=16;render()};
el('questions').onclick=()=>{tab='questions';limit=16;render()};
el('filter').oninput=()=>{limit=16;render()};
el('more').onclick=()=>{limit+=16;render()};
el('open').onclick=()=>el('file').click();
el('pasteToggle').onclick=()=>{
 const box=el('pasteBox');box.hidden=!box.hidden;el('pasteToggle').setAttribute('aria-expanded',String(!box.hidden));if(!box.hidden)el('pasteText').focus()
};
el('pasteBox').onsubmit=e=>{
 e.preventDefault();const input=el('pasteText'),text=input.value.trim();if(!text){say('Paste some case text first.');input.focus();return;}
 if(text.length>700000){say('That text is too large for this demo. Paste a shorter excerpt.');return;}
 ++job;input.value='';el('pasteBox').hidden=true;el('pasteToggle').setAttribute('aria-expanded','false');
 apply('Pasted case notes',text.split(/\f/),{meta:'Pasted text stays in this tab. Page numbers follow form-feed breaks, if present.'})
};
const loadDemo=()=>apply('Mock client interview',sample,{meta:'Fictional example · 2 pages · No file required.'});
el('sample').onclick=async()=>{
 const id=++job;say('Opening the fictional test PDF…');
 try{
  const res=await fetch('./sample-case.pdf');
  if(!res.ok)throw Error('Sample unavailable');
  const file=new File([await res.arrayBuffer()],'Sample case (fictional).pdf',{type:'application/pdf'});
  if(id===job)await readFile(file);
 }catch{if(id===job){loadDemo();say('Sample PDF unavailable; showing the text-only example instead.');}}
};
el('clear').onclick=()=>{++job;apply('No case file loaded',[]);el('pasteText').value='';el('meta').textContent='Load your own file or the fictional example.';say('Case cleared from this tab.');};
function pdfText(items){
 let rows=[],lines=[],line='',lastY;
 for(const item of items){
  if(typeof item.str!=='string')continue;
  const y=item.transform?.[5];
  if(line&&lastY!==undefined&&y!==undefined&&Math.abs(lastY-y)>7){rows.push(line);line=''}
  line+=(line?' ':'')+item.str;
  if(item.hasEOL){if(line.trim())rows.push(line);line=''}
  lastY=y;
 }
 if(line.trim())rows.push(line);
 for(const row of rows.map(x=>x.replace(/[ \t]+/g,' ').trim()).filter(Boolean)){
  const prev=lines.at(-1);
  const looksLikeHeading=row.length<90&&row===row.toUpperCase()&&/[A-Z]/.test(row);
  const priorHeading=prev&&prev.length<90&&prev===prev.toUpperCase()&&/[A-Z]/.test(prev);
  const priorDate=prev&&dates(prev).some(d=>/^\s*(?:date[d]?:?)?\s*$/i.test(prev.replace(d.label,'')));
  if(!prev||/[.!?;:]$/.test(prev)||looksLikeHeading||priorHeading||priorDate||/^(?:\d+[.)]|[•●]|(?:On|At|From|Subject|Date):? )/.test(row))lines.push(row);
  else lines[lines.length-1]+=' '+row;
 }
 return lines.join('\n');
}
async function readFile(file){
 if(!file)return;
 if(file.size>35*1024*1024){say('Open a PDF or TXT file smaller than 35 MB.');return;}
 const id=++job;let task;
 try{
  if(/\.txt$/i.test(file.name)||file.type==='text/plain'){
   const text=await file.text();if(id!==job)return;
   if(!text.trim()||text.length>700000){say('Use a non-empty TXT document with fewer than 700,000 characters.');return;}
   apply(file.name,text.split(/\f/));return;
  }
  if(!(file.type==='application/pdf'||/\.pdf$/i.test(file.name))){say('Use a PDF or TXT case file.');return}
  say('Reading the PDF in this browser tab…');
  const pdf=await import('./vendor/build/pdf.mjs');
  pdf.GlobalWorkerOptions.workerSrc=new URL('./vendor/build/pdf.worker.mjs',location.href).href;
  task=pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,useWasm:false,standardFontDataUrl:new URL('./vendor/standard_fonts/',location.href).href});
  const doc=await task.promise;
  if(id!==job)return;
  if(doc.numPages>120){say('This prototype handles up to 120 PDF pages. Try a shorter case bundle.');return;}
  const content=[];let chars=0;
  for(let i=1;i<=doc.numPages;i++){
   if(id!==job)return;
   const page=await doc.getPage(i);const text=pdfText((await page.getTextContent()).items);content.push(text);chars+=text.length;
   if(chars>700000){say('The extracted text is too large for this demo. Try a shorter bundle.');return;}
   if(i%5===0&&id===job)say('Read '+i+' of '+doc.numPages+' pages…');
  }
  if(id!==job)return;
  const ocr=content.filter(x=>!x.match(/[\p{L}\p{N}]/u)).length;
  if(ocr===content.length){say('This PDF has no readable text. Paste OCR text or use a text-searchable PDF. The previous review is unchanged.');return;}
  apply(file.name,content,{file,ocr});
 }catch{if(id===job)say('Could not read this PDF. Use a valid, unlocked PDF with selectable text, or paste the case text.');}
 finally{if(task)await task.destroy().catch(()=>{})}
}
el('file').onchange=e=>{const file=e.target.files[0];e.target.value='';void readFile(file);};
loadDemo();
