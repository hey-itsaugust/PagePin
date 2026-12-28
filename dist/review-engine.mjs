
const MONTHS='January February March April May June July August September October November December'.split(' ');
const mr='Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?';
const d='\\d{1,2}(?:st|nd|rd|th)?';
const y='(?:19|20)\\d{2}';
const datePattern='(?<!\\w)(?:'+y+'-\\d{1,2}-\\d{1,2}|\\d{1,2}[/.\\-]\\d{1,2}[/.\\-]'+y+'|'+d+'\\s+(?:'+mr+')\\.?(?:\\s*,?\\s+'+y+')?|(?:'+mr+')\\.?\\s+'+d+'(?:,?\\s+'+y+')?)(?!\\w)';
export function dates(text){
 return [...text.matchAll(new RegExp(datePattern,'gi'))].map(m=>{
  const s=m[0],bits=s.match(/\d+/g).map(Number),word=s.match(/[A-Za-z]{3,}/);
  let mo,day,year;
  if(word){mo=1+MONTHS.findIndex(x=>x.slice(0,3).toLowerCase()===word[0].slice(0,3).toLowerCase());[day,year]=bits}
  else if(/^\d{4}/.test(s))[year,mo,day]=bits;else [day,mo,year]=bits;
  if(mo<1||mo>12||day<1||day>new Date(Date.UTC(year||2000,mo,0)).getUTCDate())return null;
  return {label:s,index:m.index,end:m.index+s.length,sort:year?year*10000+mo*100+day:null};
 }).filter(Boolean);
}
const patterns=[
 ['Message',/\b(?:messag(?:ed|es?|ing)|text(?:ed|ing)|e-?mail(?:ed|s?)|whatsapped|wrote to|replied|called|phoned|sent (?:a |the )?(?:text|message|email|notice)|spoke to|forwarded|sent)\b/i],
 ['Meeting',/\b(?:met|meeting|visited|attended|encountered|saw|discussed|arrived)\b/i],
 ['Agreement',/\b(?:agreed|undertook|signed|consented|promised|assured|approved|accepted|refused|denied)\b/i],
 ['Payment',/\b(?:paid|payment|transferred|credited|debited|refund(?:ed)?|invoiced|remitted)\b/i],
 ['Document',/\b(?:served|filed|lodged|submitted|issued|delivered|produced|received)\b/i],
 ['Statement',/\b(?:stated|said|alleged|claimed|reported|testified|confirmed|admitted|witnessed)\b/i]
];
const actorRx=/^(?:(?:Mr|Mrs|Ms|Dr)\.?\s+)?[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,3}$/;
const pronouns=/^(?:she|he|they|i|we|it|you|someone|a person|the other party)$/i;
function participants(text,hit,allDates){
 const s=text.slice(0,hit.index);
 let before=s;
 if(allDates[0]?.index<8){const remainder=s.slice(allDates[0].end);before=remainder.replace(/^\s*(?:at\s+\d{1,2}(?::\d\d)?\s*(?:[ap]m)?\s*)?[,:\-–]?\s*/i,'');}
 const subj=before.trim().split(/\s*(?:,\s+|;\s+|:\s+|according to )/i).at(-1)?.replace(/\s+(?:then|also|later|allegedly|reportedly|had|has|have|was|were)$/i,'').trim()||'';
 const after=text.slice(hit.index+hit[0].length).trim();
 const noun='(?:(?:Mr|Mrs|Ms|Dr)\\.?\\s+)?[A-Z][a-z]+(?:\\s+[A-Z][a-z]+){0,2}|(?:her|him|them|me|us)\\b|(?:the|a)\\s+(?:client|petitioner|applicant|respondent|complainant|witness|defendant|landlord|tenant|manager|supervisor)\\b';
 const target=new RegExp('^(?:(?:to|with|from)\\s+)?('+noun+')(?=$|[\\s.,;:])').exec(after)?.[1]||
 (/\b(?:messaged|emailed|texted|called|replied|spoke to|met)\b/i.test(hit[0])?new RegExp('\\bto\\s+('+noun+')(?=$|[\\s.,;:])').exec(after)?.[1]:'');
 const role=/^(?:the\s+)?(?:applicant|respondent|petitioner|complainant|witness|defendant|landlord|tenant|manager|supervisor|client|police)$/i;
 return {actor:pronouns.test(subj)||actorRx.test(subj)||role.test(subj)?subj:'',target:target||''};
}
const pronounTarget=/^(?:her|him|them|me|us)$/i;
function reasons(text){return /\b(?:because(?: of)?|in order to|so that|for the purpose of|due to)\s+([^.;!?]{3,190})/i.exec(text)?.[0]||'';}
function segments(text){
 return text.split(/\n\s*\n/).flatMap(block=>
  block.trim().split(/\n/g).flatMap(line=>{
   const cleaned=line.replace(/[ \t]+/g,' ').trim();
   return cleaned.split(/(?<!\b(?:Mr|Ms|Dr|No))(?<!\bMrs)(?<=[.!?;])\s+(?=[A-Z0-9“"'])/);
  })).map(x=>x.trim()).filter(Boolean);
}
function suggest(ev){
 const who=ev.actor&&!pronouns.test(ev.actor)?ev.actor:'the person in this passage';
 const target=ev.target&&!pronounTarget.test(ev.target)?ev.target:'the other party';
 const list=[];
 if(ev.type==='Date'||ev.type==='Calendar')return list;
 if(ev.dates.length>1)list.push('Which of these dates refers to this event, and what does each of the other dates refer to?');
 if(!ev.dates.length)list.push('When did this '+ev.type.toLowerCase()+' occur? Is there a dated record to verify it?');
 if(ev.dates.some(x=>x.sort===null))list.push('What year does “'+ev.dates.find(x=>x.sort===null).label+'” refer to?');
 if(!ev.actor||pronouns.test(ev.actor))list.push('Who does '+(ev.actor?'“'+ev.actor+'”':'the acting person')+' refer to in this passage?');
 if((ev.type==='Message'||ev.type==='Meeting')&&(!ev.target||pronounTarget.test(ev.target)))list.push('Who '+(ev.type==='Message'?'was on the other end of this communication':'else attended this meeting')+'?');
 if(ev.type==='Message')list.push('Can '+who+' provide the full thread or call record with '+target+', including timestamps and any replies?');
 if(ev.type==='Meeting'&&!ev.reason)list.push('Why was this meeting arranged, and is there a follow-up note or another attendee who can confirm what was discussed?');
 if(ev.type==='Agreement')list.push('What precisely was agreed or denied here? Is there a signed or contemporaneous copy?');
 if(ev.type==='Payment')list.push('Which receipt, bank entry or reference confirms this payment or refund?');
 if(ev.type==='Document')list.push('Is the original document or proof of delivery available for this passage?');
 if(ev.type==='Statement')list.push('Is this first-hand information or something the speaker was told? What record could corroborate it?');
 return list;
}
export function analyze(pages){
 const events=[],questions=[];
 for(const [i,page] of pages.entries()){
  let header=[];
  for(const text of segments(page)){
   const own=dates(text);
   const match=patterns.map(([type,re])=>[type,re.exec(text)]).filter(x=>x[1]).sort((a,b)=>a[1].index-b[1].index)[0];
   const isHeader=own.length===1&&text.length<80&&text.replace(own[0].label,'').match(/^\s*(?:(?:date|dated)\s*:?\s*)?[-–.:]?\s*$/i);
   if(isHeader){header=own;continue}
   if(!own.length&&!match)continue;
   const type=match?.[0]||'Date',hit=match?.[1];
   const dateList=own.length?own:header;
   const pos=hit?.index??-1;
   const people=hit?participants(text,hit,own):{};
   const event={id:events.length+1,page:i+1,text,dates:dateList,inherited:!own.length&&!!header.length,type,verb:hit?[pos,pos+hit[0].length]:null,own,reason:reasons(text),...people};
   events.push(event);
   suggest(event).forEach((question,j)=>questions.push({event,question,priority:j}));
  }
 }
 events.sort((a,b)=>(a.dates.length===1?a.dates[0].sort??Infinity:Infinity)-(b.dates.length===1?b.dates[0].sort??Infinity:Infinity)||a.id-b.id);
 questions.sort((a,b)=>a.priority-b.priority||Number(!!b.event.own.length)-Number(!!a.event.own.length)||a.event.id-b.event.id);
 return {events,questions};
}
export const sample=[
 'CLIENT INTERVIEW — FICTIONAL DEMO\nOn 12 May 2026, Meera Rao met Arjun Sen at Gate 2 because he asked to discuss the delivery delay.\nOn 14 May 2026, Arjun Sen messaged Meera Rao to say that the replacement would arrive the next morning.\nShe called him the following evening.\nThe client has provided a cropped screenshot but no full conversation.',
 'SUPPORTING MATERIAL — FICTIONAL DEMO\nOn 18 May 2026, Meera Rao paid INR 24,000 by bank transfer.\nOn 21 May 2026, Arjun Sen denied receiving the full amount.\nThe courier receipt states that the package was delivered on 16 May 2026, but the note beside it says 19 May 2026.\nOn 26 May, Meera Rao emailed the supplier in order to request the original receipt.'
];
