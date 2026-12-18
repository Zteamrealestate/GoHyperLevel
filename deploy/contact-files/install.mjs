import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
const paths=['modules/contact-documents','modules/conversations','modules/meta-channels','services/workflow-engine'].map(x=>'dist-server/server/'+x+'.js')
const replace=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Incompatible build: '+a);return s.replace(a,()=>b)}
function setup(app,db,router,contactOf,bad,portalUrl,callRoute){
 const load=(loc,cid,key,value,channel)=>{
   const rows=db.all('SELECT id,name,mime,private FROM contact_documents WHERE location_id=? AND contact_id=? AND '+(key==='name'?'name':'id')+'=? LIMIT 2',loc,cid,value)
   if(rows.length!==1||rows[0].private)throw bad('One unique, non-private contact file is required. Check the filename.')
   const d=rows[0]
   if(channel==='sms'){
     if(!db.get('SELECT 1 AS ok FROM portal_files WHERE location_id=? AND contact_id=? AND doc_id=? AND shared=1',loc,cid,d.id))throw bad('Share this file in the contact portal first.')
     const url=portalUrl(app,loc)+'/documents/'+encodeURIComponent(d.id)
     if(!url.startsWith('https://'))throw bad('An HTTPS portal is required.')
     return {url}
   }
   if(!['email','whatsapp'].includes(channel))throw bad('Unsupported file channel')
   const data=db.get('SELECT data FROM contact_document_blobs WHERE doc_id=?',d.id)?.data
   if(!data?.length)throw bad('Empty or missing document')
   return {filename:d.name,contentType:d.mime,content:Buffer.from(data).toString('base64'),encoding:'base64'}
 }
 app.services.contactFileStep=(loc,cid,channel,raw)=>{
   const text=String(raw??'')
   if(!text.includes('[[file:'))return {text}
   const matches=[...text.matchAll(/\[\[file:([^\]\r\n]+)\]\]/g)]
   if(matches.length!==1||text.split('[[file:').length!==2)throw bad('Use one [[file:Exact name.pdf]] per step.')
   const file=load(loc,cid,'name',matches[0][1],channel)
   return {text:text.replace(matches[0][0],()=>file.url||'').trim(),file}
 }
 router.post('/api/contacts/:id/documents/:docId/send','location',async ctx=>{
   if(!ctx.user)throw bad('User login required')
   const cid=ctx.params.id
   contactOf(ctx,cid)
   const {channel,subject,body,template}=ctx.body
   const doc=load(ctx.locationId,cid,'id',ctx.params.docId,channel)
   const text=[String(body||'').trim(),doc.url].filter(Boolean).join('\n')
   if(!text&&!template)throw bad('Enter a message.')
   return callRoute(app,ctx,'POST','/api/messages',{contact_id:cid,channel,subject,body:text,template:channel==='whatsapp'?template:undefined,[Symbol.for('contact.file')]:doc})
 })
}
async function uploadDocument(file,a,token,version,fetcher,payload){
 const header=payload.template?.components?.find(c=>c.type==='header')?.parameters?.[0]
 if(payload.template&&header?.type!=='document')throw Error('Choose an approved document template')
 if(!payload.template&&payload.text.body.length>1024)throw Error('Caption exceeds 1024 characters')
 if(!/^v\d+\.\d+$/.test(version)||!/^\d+$/.test(a.wa_phone_number_id))throw Error('Invalid WhatsApp configuration')
 const form=new FormData()
 form.set('messaging_product','whatsapp')
 form.set('file',new Blob([Buffer.from(file.content,'base64')],{type:file.contentType}),file.filename)
 const res=await fetcher('https://graph.facebook.com/'+version+'/'+a.wa_phone_number_id+'/media',{method:'POST',redirect:'error',headers:{authorization:'Bearer '+token},body:form,signal:AbortSignal.timeout(30000)})
 const id=res.ok&&(await res.json()).id
 if(!id)throw Error('WhatsApp rejected the file upload.')
 const document={id,filename:file.filename}
 if(header)header.document=document
 else {payload.document={...document,caption:payload.text.body};delete payload.text;payload.type='document'}
}
const edits=[
 s=>"import {portalUrl as filePortalUrl} from '../services/courses.js';import {callRoute as fileRoute} from '../services/route-call.js';\n"+replace(s,'const out = (d) =>', '('+setup.toString()+')(app,db,router,contactOf,bad,filePortalUrl,fileRoute);\n const out = (d) =>'),
 s=>replace(s,'subject: str(ctx.body.subject,',"...(channel==='email'&&ctx.body[Symbol.for('contact.file')]?{attachments:[ctx.body[Symbol.for('contact.file')]]}:{}),subject: str(ctx.body.subject,"),
 s=>{
   s=replace(s,'const sendFromRequest = (ctx, channel) => sendMeta(ctx.locationId, {', "const sendFromRequest = (ctx, channel) => sendMeta(ctx.locationId, { contactFile:ctx.body[Symbol.for('contact.file')],")
   s=replace(s,'built = buildTemplate(t, input.template.values', "built = buildTemplate(t, input.contactFile ? {...input.template.values,'header.media':'https://example.invalid/placeholder'} : input.template.values")
   s=replace(s,"const r = await graph(a, ch, 'POST', ch === 'whatsapp'", "if(input.contactFile)await ("+uploadDocument.toString()+")(input.contactFile,a,tokenFor(a,ch),a.api_version||DEFAULT_GRAPH_VERSION,fetcher(),payload); const r = await graph(a, ch, 'POST', ch === 'whatsapp'")
   return replace(s,'const r = await sendMeta(run.location_id, {',`const cf=app.services.contactFileStep(run.location_id,run.contact_id,'whatsapp',useText?step.body:step.values?.['header.media']);
   if(!useText&&String(step.body||'').includes('[[file:')&&!cf.file)throw bad('Set the document template header file before sending outside the reply window.')
   const r = await sendMeta(run.location_id, {contactFile:cf.file,`).replace('useText ? { body: t(step.body) }','useText ? { body: t(cf.text) }')
 },
 s=>{
   s=replace(s,"const body = step.isHtml ? render(String(step.body ?? ''), vars, { escape: true }) : t(step.body);","const cf=app.services.contactFileStep(loc,cid,'email',step.body);const body=step.isHtml?render(cf.text,vars,{escape:true}):t(cf.text);")
   s=replace(s,"channel: 'email', subject, body, text: step.text ? t(step.text)", "channel: 'email', subject, body, attachments:cf.file?[cf.file]:undefined,text: step.text ? t(String(step.text).replace(/\\[\\[file:[^\\]]+\\]\\]/g,''))")
   return replace(s,'const smsBody = t(step.body);',"const smsBody = t(app.services.contactFileStep(loc,cid,'sms',step.body).text);")
 }
]
const plan=paths.map((p,i)=>[p,edits[i](fs.readFileSync(p,'utf8'))])
for(const [p,src] of plan)execFileSync(process.execPath,['--input-type=module','--check'],{input:src})
if(process.argv.includes('--apply'))for(const [p,src] of plan){fs.writeFileSync(p+'.new',src);fs.renameSync(p+'.new',p)}
console.log('Contact file modules validated')
export {setup,uploadDocument}
