(()=>{
const tour=(root,key)=>root.querySelector('[data-tour="'+key+'"]')
function node(tag,text='',cls=''){
 const el=document.createElement(tag);el.textContent=text;el.className=cls;return el
}
function button(text,fn,cls='btn small secondary'){
 const b=node('button',text,cls);b.type='button'
 b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){alert(e.message)}finally{b.disabled=false}}
 return b
}
const pending=new Set()
const notices=node('div','','zt-notices')
notices.setAttribute('aria-live','polite')
document.body.append(notices)
window.addEventListener('beforeunload',e=>{if(pending.size){e.preventDefault();e.returnValue=''}})
function attach(card,tabs,link){
 const url=new URL(link.href),root=url.pathname.replace(/\/privacy-export$/,''),loc=url.searchParams.get('locationId')
 const base=root+'/documents',cid=decodeURIComponent(root.split('/').pop())
 const active=()=>card.isConnected&&tour(card.closest('.md-detail')||document,'contact-privacy-export')?.href===url.href
 async function api(path,method='GET',body){
  if(method!=='DELETE'&&!active())throw Error('Reopen this contact.')
  const r=await fetch(path,{method,headers:{'x-pghl':'1','x-location-id':loc||'','x-pghl-lang':'en','content-type':'application/json'},body:JSON.stringify(body),cache:'no-store'})
  const data=await r.json().catch(()=>null)
  if(!r.ok||!data)throw Error(data?.error||'Request failed. Check your access and try again.')
  return data
 }
 let countRequest=0
 async function docs(){
  const request=++countRequest
  const list=(await api(base)).filter(d=>d.contact_id===cid&&!pending.has(key(d)))
  if(request===countRequest&&active()&&tab.isConnected)tab.textContent='Files ('+list.length+')'
  return list
 }
 function updateCount(){
  const request=countRequest+1
  docs().catch(()=>{if(request===countRequest&&tab.isConnected)tab.textContent='Files (–)'})
 }
 const path=d=>base+'/'+encodeURIComponent(d.id)
 const panel=node('section','','zt-panel'),content=card.children[1]
 const key=d=>JSON.stringify([loc,cid,d.id])
 function changed(){
  for(const view of document.querySelectorAll('[data-tour="contact-timeline"]'))
   view.dispatchEvent(new CustomEvent('zt-files-changed',{detail:url.href}))
 }
 function onChange(e){
  if(e.detail!==url.href||!active())return
  if(panel.hidden)updateCount()
  else refresh().catch(()=>{panel.textContent='Unable to refresh files. Reopen Files to retry.'})
 }
 card.addEventListener('zt-files-changed',onChange)
 function remove(d,row){
  const k=key(d)
  if(!active()||pending.has(k)||!row.isConnected)return
  pending.add(k)
  row.remove()
  const count=panel.querySelectorAll('.zt-file').length
  tab.textContent='Files ('+count+')'
  panel.querySelector('h4').textContent='Uploaded files ('+count+')'
  if(!count)panel.append(node('p','No files uploaded yet.','muted'))
  const toast=node('div','','zt-toast')
  const undo=button('Undo',()=>{
   clearTimeout(timer)
   pending.delete(k)
   toast.remove()
   changed()
  },'zt-undo')
  toast.append(node('span',d.name+' has been deleted.'),undo)
  notices.append(toast)
  notices.scrollTop=notices.scrollHeight
  const timer=setTimeout(async()=>{
   undo.disabled=true
   toast.remove()
   try{
    const result=await api(path(d),'DELETE')
    if(!result.ok)throw Error()
   }catch{
    toast.replaceChildren(node('span','Could not confirm deletion of '+d.name+'. Check Files before retrying.'),button('Dismiss',()=>toast.remove(),'zt-undo'))
    notices.append(toast)
   }finally{
    pending.delete(k)
    changed()
   }
  },8000)
  changed()
 }
 let seq=0
 async function refresh(){
  const ticket=++seq
  const list=await docs()
  if(!active()||ticket!==seq)return
  const input=node('input');input.type='file';input.multiple=true;input.hidden=true
  const priv=node('input');priv.type='checkbox'
  const label=node('label');label.append(priv,' Private (cannot send)')
  const upload=button('↑ Upload files',()=>input.click(),'btn')
  const info=node('small','8 MB per file · PDF, photos and office documents','muted')
  input.onchange=async()=>{
   upload.disabled=true
   const errors=[]
   for(const f of input.files){
    try{
     info.textContent='Uploading '+f.name
     if(!f.size||f.size>8388608)throw Error('Choose a non-empty file up to 8 MB.')
     const data=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(r.error);r.readAsDataURL(f)})
     await api(base,'POST',{name:f.name,mime:f.type||undefined,data,private:priv.checked})
    }catch(e){errors.push(f.name+' — '+e.message)}
   }
   if(errors.length)alert(errors.join('\n'))
   upload.disabled=false;input.value=''
   try{await refresh()}catch(e){alert(e.message)}
  }
  const head=node('div','','zt-actions');head.append(upload,input,label)
  panel.replaceChildren(head,info,node('h4','Uploaded files ('+list.length+')'))
  if(!list.length)panel.append(node('p','No files uploaded yet.','muted'))
  const shared=await api(root+'/portal-files').catch(()=>null)
  if(ticket!==seq)return
  for(const d of list){
   const row=node('div','','zt-file'),bar=node('div','','zt-actions')
   const download=node('a','Download','btn small secondary')
   download.href=path(d)+'?locationId='+encodeURIComponent(loc||'');download.download=d.name
   const title=node('div','','zt-name')
   const del=button('×',()=>remove(d,row),'zt-delete')
   del.title='Delete '+d.name;del.setAttribute('aria-label',del.title)
   title.append(del,node('strong',d.name))
   row.append(title,node('small',[Math.ceil(d.size/1024)+' KB',new Date(d.created_at).toLocaleDateString('en-CA'),d.private?'Private':'',d.note_id?'Note attachment':''].filter(Boolean).join(' · '),'muted'),bar)
   bar.append(download,button('Rename',async()=>{
    const name=prompt('New filename including extension. Update any workflows that use the old name.',d.name)?.trim()
    if(!name||name===d.name)return
    if(/[\\/\r\n]/.test(name)||name.split('.').pop().toLowerCase()!==d.name.split('.').pop().toLowerCase())throw Error('Keep the original file extension.')
    await api(path(d),'PATCH',{name});await refresh()
   }))
   if(!d.private){
    if(shared){
     const on=shared.files.some(x=>x.doc_id===d.id&&x.shared)
     bar.append(button(on?'Stop portal sharing':'Share in portal',async()=>{
      if(!confirm(on?'Remove this file from the contact’s portal? Existing links will stop working.':'Make this file available to this contact in their private portal now?'))return
      await api(path(d)+'/portal','PUT',{shared:!on});await refresh()
     }))
    }
    bar.append(button('Workflow',()=>{
     if(list.filter(f=>f.name===d.name).length!==1||/[\]\r\n]/.test(d.name))throw Error('Rename this file to a unique name without brackets first.')
     prompt('Copy into an email or SMS workflow body with your message. For WhatsApp use the caption or approved document header. Matches this exact filename for each contact. SMS requires prior portal sharing.','[[file:'+d.name+']]')
    }))
   }
   panel.append(row)
  }
 }
 const tab=button('Files (…)',async()=>{
  content.hidden=true;panel.hidden=false;tab.className='on';tab.setAttribute('aria-pressed','true')
  tabs.classList.add('zt-open');panel.textContent='Loading files…'
  try{await refresh()}catch(e){panel.textContent=e.message}
 },'')
 tab.dataset.tour='tab-files';panel.hidden=true;card.append(panel);tabs.append(tab)
 const close=()=>{content.hidden=false;panel.hidden=true;tab.className='';tab.setAttribute('aria-pressed','false');tabs.classList.remove('zt-open')}
 const switchTab=e=>{if(!tab.contains(e.target)&&e.target.closest('button'))close()}
 tabs.addEventListener('click',switchTab,true)
 async function compose(box){
  const list=(await docs()).filter(d=>!d.private)
  if(!active()||!box.isConnected)return
  if(!list.length)throw Error('Upload a non-private document in Files first.')
  const form=node('div','','zt-attach'),pick=node('select'),channel=node('select'),subject=node('input'),body=node('textarea'),hint=node('small','','muted')
  pick.setAttribute('aria-label','Contact file');channel.setAttribute('aria-label','Delivery channel')
  for(const d of list)pick.add(new Option(d.name+' · '+new Date(d.created_at).toLocaleString(),d.id))
  for(const [key,name] of [['email','Email attachment'],['sms','SMS · private portal link'],['whatsapp','WhatsApp attachment']])channel.add(new Option(name,key))
  const composer=tour(card,'composer')
  channel.value=['whatsapp','sms'].find(k=>tour(composer||card,'tab-'+k)?.classList.contains('on'))||'email'
  body.placeholder='Message';body.rows=4;subject.placeholder='Email subject'
  body.value=composer?.querySelector('textarea')?.value||''
  subject.value=composer?.querySelector('input[type=text],input:not([type])')?.value||''
  const templates=node('select'),slots=node('div');let approved=[]
  templates.add(new Option('Reply in open 24-hour window',''))
  templates.onchange=()=>{
   slots.replaceChildren();body.hidden=!!templates.value
   for(const s of approved[Number(templates.value)]?.slots||[])if(templates.value&&s.kind==='text'){const input=node('input');input.placeholder=s.label;input.dataset.slot=s.key;slots.append(input)}
  }
  channel.onchange=()=>{
   const wa=channel.value==='whatsapp'
   subject.hidden=channel.value!=='email';templates.hidden=!wa;templates.value='';templates.onchange()
   hint.textContent=wa?'Outside the reply window, select an approved document template.':channel.value==='sms'?'Share this file in Files first. The recipient must sign in.':'One document will be attached to this email.'
  }
  channel.onchange()
  const send=button('Send with file',async()=>{
   const d=list.find(x=>x.id===pick.value)
   const t=templates.value?approved[Number(templates.value)]:null
   if(!t&&!body.value.trim())throw Error('Enter a message.')
   const template=t?{name:t.name,language:t.language,values:Object.fromEntries([...slots.children].map(x=>[x.dataset.slot,x.value]))}:undefined
   if(!active()||!form.isConnected||!confirm('Send '+d.name+' to the current contact via '+channel.value+'?'))return
   const result=await api(path(d)+'/send','POST',{channel:channel.value,subject:subject.value,body:t?'':body.value,template})
   if(result.status==='failed'||result.error)throw Error(result.error||'Delivery failed')
   form.replaceChildren(node('strong',result.status==='sent'?'Sent · '+d.name:'CRM status: '+(result.status||'submitted')+' · Check delivery in Messages.'))
  },'btn')
  form.append(node('strong','Send a contact file'),pick,channel,hint,templates,slots,subject,body,send,button('Cancel',()=>form.remove()))
  box.append(form)
  if(channel.value==='whatsapp'||tour(composer||card,'tab-whatsapp')){
   const data=await api('/api/messages/meta/templates').catch(()=>[])
   approved=(Array.isArray(data)?data:data.templates||[]).filter(t=>t.supported&&t.slots?.some(s=>s.kind==='document'))
   approved.forEach((t,i)=>templates.add(new Option(t.name+' · '+t.language,String(i))))
  }
 }
 function notePicker(modal){
  if(modal.querySelector('.zt-picker'))return
  const area=modal.closest('.md-editor')?.querySelector('textarea.md-area')
  const images=modal.querySelector('.modal-body'),exit=modal.querySelector('.modal-head button')
  if(!area||!images||!exit)return
  const title=modal.querySelector('.modal-head h3')
  if(title)title.textContent='Attach to note'
  modal.setAttribute('aria-label','Attach to note')
  const tabs=node('div','','tabs zt-picker'),files=node('div','','modal-body zt-library')
  const search=node('input'),results=node('div','','zt-results')
  search.type='search';search.placeholder='Search contact files…';search.setAttribute('aria-label','Search contact files')
  files.append(search,results)
  const img=node('button','Images'),doc=node('button','Contact Files')
  img.type=doc.type='button'
  tabs.append(img,doc);images.before(tabs);images.after(files)
  let list=[]
  function render(){
   const q=search.value.trim().toLowerCase()
   results.replaceChildren()
   for(const d of list){
    if(!d.name.toLowerCase().includes(q)||pending.has(key(d)))continue
    const choose=button('',()=>{
     if(!active()||!modal.isConnected||pending.has(key(d)))throw Error('Reopen the contact and choose the file again.')
     const href=location.origin+path(d)+'?locationId='+encodeURIComponent(loc||'')
     const label=d.private?'Private attachment':d.name.replace(/[\[\]<>*_~\x60\\!\r\n]/g,' ').trim()||'Document'
     const start=area.selectionEnd??area.value.length
     const before=area.value.slice(0,start),after=area.value.slice(start)
     const entry=(before&&!before.endsWith('\n')?'\n':'')+'['+label+']('+href+')\n'
     Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(area,before+entry+after)
     area.dispatchEvent(new Event('input',{bubbles:true}))
     exit.click()
     requestAnimationFrame(()=>{if(area.isConnected){area.focus();area.setSelectionRange(start+entry.length,start+entry.length)}})
    },'zt-pickfile')
    choose.append(node('strong',d.name),node('small',[Math.ceil(d.size/1024)+' KB',new Date(d.created_at).toLocaleDateString('en-CA'),d.private?'Private':''].filter(Boolean).join(' · '),'muted'),node('span','Attach'))
    results.append(choose)
   }
   if(!results.children.length)results.append(node('p',q?'No matching files.':'No files yet. Upload a document in the contact’s Files tab.','muted'))
  }
  search.oninput=render
  let version=0
  async function show(useFiles){
   const v=++version
   img.className=useFiles?'':'on';doc.className=useFiles?'on':''
   img.setAttribute('aria-pressed',String(!useFiles));doc.setAttribute('aria-pressed',String(useFiles))
   images.hidden=useFiles;files.hidden=!useFiles
   if(!useFiles)return
   search.disabled=true;results.textContent='Loading files…'
   try{
    const data=await docs()
    if(version!==v||!active()||!modal.isConnected)return
    list=data;search.disabled=false;render();search.focus()
   }catch{
    if(version===v)results.replaceChildren(node('p','Unable to load contact files.'),button('Retry',()=>show(true)))
   }
  }
  img.onclick=()=>show(false);doc.onclick=()=>show(true);show(false)
 }
 let notesCount=''
 updateCount()
 function sync(){
  if(!active()||!tabs.isConnected){card.removeEventListener('zt-files-changed',onChange);close();panel.remove();tab.remove();tabs.removeEventListener('click',switchTab,true);card.querySelector('.zt-send')?.remove();return false}
  for(const modal of card.querySelectorAll('.note-form .md-editor .modal[role="dialog"]'))notePicker(modal)
  const heading=tour(card,'contact-documents')?.querySelector('strong')?.textContent||''
  if(heading!==notesCount){notesCount=heading;updateCount()}
  const composer=tour(card,'composer')
  const old=card.querySelector('.zt-send')
  if(!composer){old?.remove();return true}
  if(!old){
   const box=node('div','','zt-send')
   box.append(button('Attach contact file',async()=>{if(!box.querySelector('.zt-attach'))await compose(box)}))
   composer.before(box)
  }
  return true
 }
 return sync
}
const fieldNames={Vorname:'First name',Nachname:'Last name','E-Mail':'Email',Telefon:'Phone',Firma:'Company',Adresse:'Address',Ort:'City',PLZ:'Postal code',Land:'Country',Quelle:'Source',Zuständig:'Owner',Geburtstag:'Date of birth','Nicht stören':'Do not disturb',Wert:'Value',Währung:'Currency',Stufe:'Stage','Erwarteter Abschluss':'Expected close date',Verlustgrund:'Lost reason'}
function englishActivity(text){
 const row=text.replace(/„([^„“]*)“/g,'“$1”')
 const match=row.match(/^(Deal “.*?” – )?([^:]+?)(: | geändert · )(.*)$/)
 if(!match)return row
 const [,prefix='',key,separator,details]=match
 if(!Object.hasOwn(fieldNames,key)&&!['Name','Pipeline','Status','Website','Source'].includes(key))return row
 const rest=key==='Quelle'||key==='Source'?details.replace(/(^| → )Formular: /g,'$1Form: '):details
 return prefix+(fieldNames[key]||key)+(separator===': '?separator:' changed · ')+rest
}
const tracked=new WeakMap()
function scan(){
 for(const card of document.querySelectorAll('[data-tour="contact-timeline"]')){
  for(const span of card.querySelectorAll('ul.timeline > li > span:last-child')){
   if(span.childElementCount)continue
   const value=englishActivity(span.textContent)
   if(value!==span.textContent)span.textContent=value
  }
  if(tracked.get(card)?.())continue
  const tabs=tour(card,'tab-consent')?.parentElement,link=tour(card.closest('.md-detail')||document,'contact-privacy-export')
  if(tabs&&link&&card.children[1]){const sync=attach(card,tabs,link);tracked.set(card,sync);sync()}
 }
}
new MutationObserver(scan).observe(document.body,{subtree:true,characterData:true,childList:true,attributes:true,attributeFilter:['href']});scan()
})()
