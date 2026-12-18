import {setup,uploadDocument} from './install.mjs'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
const db=new DatabaseSync(':memory:')
db.exec(`create table contact_documents(id,name,mime,private,location_id,contact_id);
create table contact_document_blobs(doc_id,data);
create table portal_files(location_id,contact_id,doc_id,shared);
insert into contact_documents values ('x','A.pdf','application/pdf',0,'L','A'),('y','A.pdf','application/pdf',0,'L','B'),('z','B.pdf','application/pdf',1,'L','A');
insert into contact_document_blobs values ('x',x'01'),('y',x'02');
insert into portal_files values ('L','A','x',1)`)
let route,app={services:{}}
setup(app,{all:(s,...p)=>db.prepare(s).all(...p),get:(s,...p)=>db.prepare(s).get(...p)},{post:(u,a,f)=>route=f},()=>{},Error,()=> 'https://example.test/portal/team',(_,ctx,m,path,b)=>b)
const f=(cid,channel='email',name='A.pdf')=>app.services.contactFileStep('L',cid,channel,'Hello [[file:'+name+']]')
assert.equal(f('A').file.content,'AQ==')
assert.equal(f('B').file.content,'Ag==')
assert.equal(f('A','sms').text,'Hello https://example.test/portal/team/documents/x')
assert.throws(()=>f('B','sms'))
assert.throws(()=>f('A','email','B.pdf'))
assert.throws(()=>f('C'))
const ctx={user:{},locationId:'L',params:{id:'A',docId:'y'},body:{channel:'email',body:'Hello'}}
await assert.rejects(route(ctx))
ctx.params.docId='x'
assert.equal((await route(ctx))[Symbol.for('contact.file')].content,'AQ==')
for(const template of [true,false]){
 const param={type:'document'},p=template?{template:{components:[{type:'header',parameters:[param]}]}}:{text:{body:'hello'}}
 await uploadDocument(f('B','whatsapp').file,{wa_phone_number_id:'123'},'fake','v21.0',async (url,o)=>{assert.equal(o.body.get('file').name,'A.pdf');return Response.json({id:'media'})},p)
 assert.equal((template?param:p).document.id,'media')
}
db.exec("insert into contact_documents values ('dup','A.pdf','application/pdf',0,'L','A')")
assert.throws(()=>f('A'))
console.log('Isolation, private files, duplicates, portal, email and WhatsApp mocks passed')
