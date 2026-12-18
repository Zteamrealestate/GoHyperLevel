import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

// Installed in the contact document module, after its normal migrations.
export function installSubmissionArchive(app, deps, clock=Date.now){
 const {db}=app
 const {submissionPdf,docsCap,cleanName,id,contentMatches,DOC_MAX,PER_CONTACT}=deps
 const migration='zt:submission-archive-v1'
 db.migrate(migration,[
  'CREATE TABLE zt_submission_archive (submission_id TEXT PRIMARY KEY REFERENCES form_submissions(id) ON DELETE CASCADE, document_id TEXT, archived_at TEXT, retry_at TEXT, attempts INTEGER NOT NULL DEFAULT 0, fault TEXT)',
  'CREATE INDEX IF NOT EXISTS zt_submission_time ON form_submissions(created_at) WHERE contact_id IS NOT NULL'
 ].join(';'))
 const start=db.get('SELECT applied_at FROM _migrations WHERE name=?',migration).applied_at
 const iso=t=>new Date(t).toISOString()
 const jobs='SELECT s.id,coalesce(a.attempts,0) AS attempts FROM form_submissions s LEFT JOIN zt_submission_archive a ON a.submission_id=s.id WHERE s.contact_id IS NOT NULL AND s.created_at>=? AND s.created_at<=? AND a.document_id IS NULL AND (a.retry_at IS NULL OR a.retry_at<=?) ORDER BY s.created_at LIMIT 12'
 app.onTick(()=>{
  const t=clock(), cutoff=iso(t-300000)
  for(const job of db.all(jobs,start,cutoff,iso(t))){
   let fault='render'
   try{
    db.tx(()=>{
     const sub=db.get('SELECT s.*, f.name AS form_title FROM form_submissions s JOIN contacts c ON c.id=s.contact_id AND c.location_id=s.location_id JOIN forms f ON f.id=s.form_id AND f.location_id=s.location_id WHERE s.id=? AND s.created_at>=? AND s.created_at<=?',job.id,start,cutoff)
     if(!sub){fault='unlinked';throw Error()}
     if(db.get('SELECT document_id FROM zt_submission_archive WHERE submission_id=?',sub.id)?.document_id)return
     const bytes=Buffer.from(submissionPdf(app,sub))
     if(!bytes.length||bytes.length>DOC_MAX||!contentMatches('application/pdf',bytes)){fault='pdf_limit';throw Error()}
     const cap=docsCap()
     if(db.get('SELECT COUNT(*) AS n FROM contact_documents WHERE contact_id=?',sub.contact_id).n>=PER_CONTACT){fault='contact_limit';throw Error()}
     if(cap!==null&&db.get('SELECT COALESCE(SUM(size),0) AS n FROM contact_documents WHERE location_id=?',sub.location_id).n+bytes.length>cap){fault='storage_limit';throw Error()}
     const title=String(sub.form_title||'Form').replace(/[\\/]/g,'-').replace(/\s+/g,' ').trim().slice(0,115)
     const name=cleanName(title+' - '+sub.created_at.slice(0,10)+' - '+sub.id+'.pdf')
     const doc=id(),at=iso(t)
     fault='storage'
     db.insert('contact_documents',{id:doc,location_id:sub.location_id,contact_id:sub.contact_id,note_id:null,name,mime:'application/pdf',size:bytes.length,private:0,created_by:null,created_at:at})
     db.insert('contact_document_blobs',{doc_id:doc,data:bytes})
     db.run('INSERT INTO zt_submission_archive(submission_id,document_id,archived_at) VALUES(?,?,?) ON CONFLICT(submission_id) DO UPDATE SET document_id=excluded.document_id,archived_at=excluded.archived_at,retry_at=NULL,fault=NULL',sub.id,doc,at)
    })
   }catch{
    const retry=iso(t+Math.min(3600000,60000*2**Math.min(job.attempts,6)))
    db.run('INSERT INTO zt_submission_archive(submission_id,attempts,retry_at,fault) SELECT id,1,?,? FROM form_submissions WHERE id=? ON CONFLICT(submission_id) DO UPDATE SET attempts=attempts+1,retry_at=excluded.retry_at,fault=excluded.fault WHERE document_id IS NULL',retry,fault,job.id)
    console.warn('[submission-archive] retry scheduled',fault,retry)
   }
  }
 })
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const file='dist-server/server/modules/contact-documents.js'
 const original=fs.readFileSync(file,'utf8')
 if(original.includes('function installSubmissionArchive(')){console.log('Archive already installed');process.exit(0)}
 const marker='const { db, router } = app;'
 if(original.split(marker).length!==2||!original.includes('const PER_CONTACT')||!fs.readFileSync('dist-server/server/modules/form-pdf.js','utf8').includes('export function submissionPdf('))throw Error('Incompatible CRM build')
 const next="import {submissionPdf as ztSubmissionPdf} from './form-pdf.js';\n"+installSubmissionArchive.toString()+'\n'+original.replace(marker,()=>marker+'\ninstallSubmissionArchive(app,{submissionPdf:ztSubmissionPdf,docsCap,cleanName,id,contentMatches,DOC_MAX,PER_CONTACT});')
 execFileSync(process.execPath,['--check','--input-type=module'],{input:next})
 if(process.argv.includes('--apply')){fs.writeFileSync(file+'.archive',next);fs.renameSync(file+'.archive',file)}
 console.log('Archive module validated')
}
