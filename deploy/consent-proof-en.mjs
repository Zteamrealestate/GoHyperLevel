import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
function proofPdf(p){
 const channels={email:'Email',sms:'SMS',whatsapp:'WhatsApp',phone:'Phone',tracking:'Tracking & Cookies'}
 const statuses={unknown:'Unknown',confirmed:'Confirmed',pending:'Pending confirmation',revoked:'Withdrawn'}
 const reasons={'Double-Opt-in ausstehend':'Double opt-in pending',Widerrufen:'Withdrawn',Abgelehnt:'Declined','Bestätigung abgelaufen':'Confirmation expired','Zurückgesetzt (ohne Nachweis)':'Reset without proof','Altbestand (ohne Nachweis)':'Legacy record without proof','Nicht stören (DND) aktiv':'Do not disturb enabled'}
 const purposes={'*':'All purposes',newsletter:'Newsletter',marketing:'Advertising & offers',webinar:'Webinar notices',community:'Community messages',transactional:'Service & contract',statistics:'Statistics',external_media:'External media'}
 const actions={granted:'Consent given',confirmed:'Confirmed by double opt-in',revoked:'Withdrawn',declined:'Declined',expired:'Confirmation expired',reset:'Reset',legacy:'Legacy record without proof'}
 const sources={form:'Form',funnel:'Funnel',webinar:'Webinar',community:'Community',import:'Import',api:'API',manual:'Manual entry',unsubscribe:'Unsubscribe link',preferences:'Preferences page',doi:'Confirmation link',checkout:'Order',cmp:'Cookie banner',system:'System'}
 const basis={confirmed:'Confirmed consent',legacy:'Legacy record without proof',exempt:'Service or contract (consent exempt)',override:'Manual or test override',blocked:'Blocked','':'–'}
 const stamp=v=>Number.isFinite(Date.parse(v))?new Date(v).toISOString().slice(0,19).replace('T',' ')+' UTC':'Unknown'
 const pages=[]
 let page,y
 function fresh(){page=new Page();pages.push(page);page.rect(0,0,A4.w,8,{fill:'#1e3a8a'});y=44}
 function room(n){if(y+n>A4.h-44)fresh()}
 function line(value,size=10,bold=false,color='#334155',gap=4){
  for(const part of String(value).split('\n')){
   let rest=part.trim()
   while(rest){
    let n=Math.floor((A4.w-106)/(size*0.65))
    if(rest.length>n&&rest.lastIndexOf(' ',n)>n/2)n=rest.lastIndexOf(' ',n)
    const chunk=rest.slice(0,n)
    room(size*3+gap)
    y+=page.para(50,y,latin(chunk),A4.w-100,size,{bold,color})
    rest=rest.slice(n).trimStart()
   }
  }
  y+=gap
 }
 function heading(s){room(72);y+=8;line(s,13,true,'#1e3a8a',7)}
 fresh()
 line('Proof of Consent',20,true,'#1e3a8a',8)
 line([p.location.name,p.location.address].filter(Boolean).join(' · '))
 line([p.contact.name,p.contact.email,p.contact.phone].filter(Boolean).join(' · '),12,true)
 line('Contact created: '+stamp(p.contact.created_at)+' · Source: '+(p.contact.source||'Unknown'))
 line('Generated: '+stamp(p.generated_at))
 line('Sending rule: '+(p.policy==='Nur bestätigte Einwilligungen'?'Confirmed consent only':'Confirmed contacts and legacy contacts without proof'))
 heading('Current status')
 for(const c of CHANNELS){
  const s=p.status[c]
  const reason=s.reason?.startsWith('Kein Nachweis gespeichert')?'No proof on file':reasons[s.reason]||s.reason
  line([channels[c]+'  ·  '+statuses[s.status],reason,s.since?'Since '+stamp(s.since):''].filter(Boolean).join('  ·  '),10,true)
 }
 heading('Consent history ('+p.events.length+')')
 if(!p.events.length)line('No consent events have been recorded for this contact.')
 for(const e of p.events){
  room(85)
  line([stamp(e.at),channels[e.channel]||e.channel,purposes[e.purpose]||e.purpose,actions[e.action]||e.action].join(' · '),10,true)
  let label=e.source_label||''
  if(['doi','system'].includes(e.source_kind))for(const k of Object.keys(sources)){
   const de=SOURCE_LABEL[k]
   if(label===de||label.startsWith(de+' „')){label=sources[k]+label.slice(de.length);break}
  }
  line('Source: '+[sources[e.source_kind]||e.source_kind,label].filter(Boolean).join(': '),9.5)
  if(e.ip_net)line('IP network: '+e.ip_net,9.5)
  if(e.ua_digest)line('Browser fingerprint: '+e.ua_digest,9.5)
  if(e.text)line('Consent text'+(e.text_version?' (version '+e.text_version+')':'')+': '+normText(e.text),9.5)
  if(e.proof_url)line('Proof link: '+e.proof_url,9.5)
  if(e.note){
   let note=e.note
   if(e.source_kind==='doi'&&e.actor==='contact')note=note.replace(/^Link aus der E-Mail an (.+) bestätigt$/,'Link in the email to $1 confirmed')
   if(e.actor==='system'&&note==='Bestätigungslink nicht rechtzeitig angeklickt')note='Confirmation link expired before it was used.'
   line('Note: '+note,9.5)
  }
  if(e.doi_id)line('Confirmation ID: '+e.doi_id,9.5)
  y+=6
 }
 if(p.messages.length){
  heading('Sent messages by purpose and basis')
  for(const m of p.messages)line((purposes[m.purpose]||'Conversation')+': '+m.count+' · '+(basis[m.basis]??m.basis))
 }
 room(66);y+=12
 line('Proof of consent under Article 7(1) of the GDPR. Records include the time, source, versioned consent text, IP network (/24 or /48, without the full address) and browser fingerprint.',8.5,false,'#64748b')
 return pdfOf(pages,{title:'Proof of Consent'})
}
const dir='dist-server/server/'
const service=dir+'services/consent-proof.js',route=dir+'modules/consent.js'
const src=fs.readFileSync(service,'utf8'),api=fs.readFileSync(route,'utf8')
const start=src.indexOf('export function proofPdf('),end=src.indexOf('function estimate(',start)
if(start<0||end<0||!src.includes('SOURCE_LABEL')||!api.includes('filename="${name}.pdf"')&&!api.includes('filename="consent-proof-'))throw Error('Unexpected consent export version')
const edits=[[service,src.slice(0,start)+'export '+proofPdf.toString()+'\n'+src.slice(end)],[route,api.replace('filename="${name}.pdf"','filename="consent-proof-${name.slice(name.indexOf("-")+1)}.pdf"')]]
for(const [,code] of edits)execFileSync(process.execPath,['--input-type=module','--check'],{input:code})
if(process.argv.includes('--apply'))for(const [path,code] of edits){fs.writeFileSync(path+'.en',code);fs.renameSync(path+'.en',path)}
console.log('English proof PDF validated')
