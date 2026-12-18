import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const load=file=>import(pathToFileURL(resolve('dist-server/server/'+file+'.js')))
const {Db}=await load('core/db')
const {contactDocumentsModule:mod}=await load('modules/contact-documents')
const {submissionPdf}=await load('modules/form-pdf')
const db=new Db(':memory:')
db.raw.exec(`CREATE TABLE locations(id TEXT PRIMARY KEY); INSERT INTO locations VALUES('A'),('B');
CREATE TABLE notes(id TEXT PRIMARY KEY);
CREATE TABLE contacts(id TEXT PRIMARY KEY,location_id,first_name,last_name,email,phone);
INSERT INTO contacts VALUES('abc','A','Test','One','',''),('def','A','Test','Two','',''),('other','B','Other','Team','','');
CREATE TABLE forms(id TEXT PRIMARY KEY,location_id,name);INSERT INTO forms VALUES('f','A','Buyer Form'),('g','A','Survey');
CREATE TABLE form_submissions(id TEXT PRIMARY KEY,location_id,contact_id,form_id,created_at,data,meta);`)
for(const [k,sql] of mod.migrations)db.migrate(k,sql)
let tick
const app={db,services:{},router:new Proxy({},{get:()=>()=>{}}),location:()=>({name:'Example',timezone:'America/Vancouver'}),onTick:fn=>tick=fn}
const start=()=>{mod.register(app);assert.equal(typeof tick,'function')}
start()
const t=Date.now()+1000
function add(id,cid,form='f',time=t){db.insert('form_submissions',{id,location_id:'A',contact_id:cid,form_id:form,created_at:new Date(time).toISOString(),data:JSON.stringify({Answer:id}),meta:'{}'})}
add('past','abc','f',t-86400000);add('one','abc');add('two','def','g');add('three','abc');add('empty',null);add('wrong','other')
const docs=()=>db.all('SELECT * FROM contact_documents')
const real=Date.now
let ms=t+299999; Date.now=()=>ms
tick();assert.equal(docs().length,0)
start();ms++;tick();tick()
assert.equal(docs().length,3)
for(const id of ['one','two','three']){
 const sub=db.get('SELECT * FROM form_submissions WHERE id=?',id)
 const doc=db.get('SELECT d.*,b.data FROM contact_documents d JOIN contact_document_blobs b ON b.doc_id=d.id JOIN zt_submission_archive a ON a.document_id=d.id WHERE a.submission_id=?',id)
 assert.equal(doc.contact_id,sub.contact_id)
 assert.deepEqual(Buffer.from(doc.data),Buffer.from(submissionPdf(app,sub)))
 assert.ok(doc.name.endsWith(id+'.pdf'))
}
db.run('DELETE FROM contact_documents WHERE contact_id=?','abc');tick();assert.equal(docs().length,1)
add('retry','def')
db.raw.exec("CREATE TRIGGER fail BEFORE INSERT ON contact_document_blobs BEGIN SELECT RAISE(ABORT,'fail'); END;")
tick();assert.equal(docs().length,1)
db.raw.exec('DROP TRIGGER fail');ms+=60000;start();tick();tick()
assert.equal(docs().length,2)
Date.now=real
console.log('PASS: five-minute threshold, restart, duplicates, exact PDF, multiple forms, contact isolation, deletions, rollback and retry')
