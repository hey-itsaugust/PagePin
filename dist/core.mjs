
export function normalize(s){return s.normalize('NFKC').replace(/\s+/g,' ').trim()}
export function locate(key,pages){
 const hits=[]; pages.forEach((p,i)=>{if(p.key===key)hits.push(i+1)});
 return {hits,status:hits.length===1?'matched':hits.length?'duplicate':'missing'};
}
export const seed = [
 ['Cover sheet','Bundle index','Commercial Civil Suit · Mock Case 014/2026\nRiverbend Trading v. Cedar Works\nApplicant’s documents for the illustrative hearing.'],
 ['Purchase order','Annexure A','Purchase Order RB-017\nRiverbend Trading ordered 40 equipment stands from Cedar Works. The signed order lists a delivery date of 18 May 2026 and a total price of ₹2,40,000.'],
 ['Delivery receipt','Annexure B','Goods Receipt GR-038\nReceived at Riverbend’s storage facility on 18 May 2026. Quantity recorded: 40 stands. Signed by the receiving supervisor.'],
 ['Invoice','Annexure C','Invoice CW-092\nIssued on 19 May 2026 for ₹2,40,000. The invoice identifies Purchase Order RB-017 and Goods Receipt GR-038.'],
 ['Email acknowledgement','Annexure D','Email from accounts · 21 May 2026\n“We received invoice CW-092 and have entered it for processing.”'],
 ['Account ledger','Annexure E','Ledger extract · 31 May 2026\nInvoice CW-092 appears in the open invoices column. This exhibit is fictional.'],
 ['Bank extract','Annexure F','Bank statement extract · May 2026\nIllustrative entries only. This excerpt does not establish whether a payment was made outside the period shown.'],
 ['Verification page','End of bundle','This bundle and its participants are fictional. Do not file or rely on this mock material.']
].map(([title,label,body])=>({title,label,body,key:normalize(body)}));
export function demo(version){
 const inserts=Array.from({length:10},(_,i)=>({title:'Supplemental index · '+(i+1),label:'New pages',body:'Supplemental bundle page '+(i+1)+'\nInserted for this synthetic demonstration.',key:'supplement-'+i}));
 if(version==='insert')return [seed[0],...inserts,...seed.slice(1)];
 if(version==='review')return [...seed.slice(0,4),seed[2],...seed.slice(5)];
 return [...seed];
}
export const initialPins=[
 {text:'The order specifies a delivery date of 18 May.',key:seed[1].key,original:2},
 {text:'The receipt records delivery of 40 stands.',key:seed[2].key,original:3},
 {text:'Accounts acknowledged invoice CW-092.',key:seed[4].key,original:5}
];
