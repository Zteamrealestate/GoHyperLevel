function profileLayout(js){
 const original=js
 function swap(a,b){
  if(js.split(a).length!==2)throw Error('Unexpected profile markup')
  js=js.replace(a,()=>b)
 }
 try{
  const start=',y==="tasks"&&',stop=']})]})}),e.jsxs("div",{style:{flex:"1 1 260px",maxWidth:340}'
  const from=js.indexOf(start),to=js.indexOf(stop,from)
  if(from<0||to-from<700||to-from>1400)return original
  const tasks=js.slice(from+start.length,to)
  if(!tasks.endsWith(']})')||!tasks.includes('n.tasks.map'))return original
  const count='a("Aufgaben ({n})",{n:n.tasks.filter(s=>!s.done).length})'
  const follow='e.jsx(Wt,{contactId:t})'
  const middle=',e.jsx("div",{style:{flex:"2 1 420px",minWidth:0}'
  swap('["tasks",'+count+'],','')
  swap(start+tasks,'')
  const controls=tasks.replace('className:"row",children:', 'className:"row",style:{display:"grid",gridTemplateColumns:"minmax(0,1fr) auto",gap:8,marginBottom:10},children:').replace('className:"grow",children:', 'className:"grow",style:{gridColumn:"1 / -1",minWidth:0},children:').replace('style:{width:170}', 'style:{minWidth:0}')
  swap(follow+',!V&&e.jsx(Ce,','!V&&e.jsx(Ce,')
  const appts='(m.data??[]).length>0&&e.jsxs("div",{className:"card"'
  swap(appts,'e.jsxs("div",{className:"card","data-tour":"contact-tasks",style:{overflowWrap:"anywhere"},children:[e.jsx("h2",{children:'+count+'}),'+controls+']}),'+appts)
  swap('e.jsxs("div",{className:"card",style:{flex:"1 1 300px",maxWidth:380},"data-tour":"contact-card"', 'e.jsxs("div",{style:{flex:"1 1 300px",maxWidth:380,minWidth:0},children:[e.jsxs("div",{className:"card","data-tour":"contact-card"')
  swap(middle,','+follow+']})'+middle)
  swap('style:{alignItems:"flex-start"},children:[e.jsxs("div",{style:{flex:"1 1 300px",maxWidth:380,minWidth:0}', 'style:{alignItems:"flex-start"},"data-tour":"contact-profile-grid",children:[e.jsxs("div",{style:{flex:"1 1 300px",maxWidth:380,minWidth:0}')
  js+=';if(!document.getElementById("zt-profile-layout")){const style=document.createElement("style");style.id="zt-profile-layout";style.textContent='+JSON.stringify('.md-wrap>.md[data-open="1"]:has(> .md-detail [data-tour="contact-profile-grid"]){display:block}.md-wrap>.md[data-open="1"]:has(> .md-detail [data-tour="contact-profile-grid"])>.md-list{display:none!important}[data-tour="contact-profile-grid"].row{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}[data-tour="contact-profile-grid"].row>div{min-width:0;max-width:none!important}@container (min-width:950px){[data-tour="contact-profile-grid"].row{grid-template-columns:minmax(0,29fr) minmax(0,44fr) minmax(0,26fr)}}')+';document.head.append(style)}'
  return js
 }catch{return original}
}
function orderContacts(js){
 const original=js
 function swap(a,b){
  if(js.split(a).length!==2)throw Error('Contacts version mismatch')
  js=js.replace(a,()=>b)
 }
 try{
  for(const head of [true,false]){
   const a=head?'e.jsx(H,{k:"name",label:t("Name"),sort:y,dir:b,onSort:P})':'e.jsxs("td",{children:[e.jsx("strong",{children:Je(r)})'
   const b=head?'e.jsx(Ut,{keys:Y,fields:ce,sort:y,dir:b,onSort:P})':'e.jsx(Gt,{keys:Y,contact:r,fields:ce})'
   const start=js.indexOf(a,js.indexOf('contacts-table')),end=js.indexOf(b,start)
   if(start<0||end<0)throw Error('Columns unavailable')
   const fixed=js.slice(start,end)
   const keys=['name','email','phone','tags','score','source','health','created']
   const boundaries=[0,...keys.slice(1).map(k=>fixed.indexOf('A("'+k+'")&&')),fixed.length]
   const cases=keys.map((key,i)=>{
    if(boundaries[i]>=boundaries[i+1])throw Error('Invalid column')
    return 'case "'+key+'":return '+fixed.slice(boundaries[i],boundaries[i+1]-1)+';'
   })
   swap(fixed+b,'Y.map(colKey=>e.jsx(e.Fragment,{children:(()=>{switch(colKey){'+cases.join('')+'default:return '+b.replace('keys:Y','keys:[colKey]')+'}})()},colKey))')
  }
  swap('Y=v??ne.visible,A=r=>Y.includes(r)',`ztKey="zt.columns.contacts.v1:"+(localStorage.getItem("pghl.location")||""),ztDefault=(()=>{try{const stored=JSON.parse(localStorage.getItem(ztKey));if(!ne.picker&&Array.isArray(stored)&&stored.includes("name")&&stored.every(k=>typeof k==="string"))return [...new Set(stored)]}catch{}return ne.visible})(),Y=v??ztDefault,A=r=>Y.includes(r)`)
  swap('columns:ne.visible,sort:""','columns:ztDefault,sort:""')
  swap('fields:ce,value:Y,onChange:T','fields:ce,value:Y,onChange:next=>{if(!W)try{localStorage.setItem(ztKey,JSON.stringify(next))}catch{}T(next)}')
  return js
 }catch{return original}
}
export default {
 async fetch(request){
   if(request.method!=='GET'||new URL(request.url).pathname!=='/assets/Contacts-BeuRGVbo.js')return fetch(request)
   const headers=new Headers(request.headers)
   for(const k of ['if-none-match','if-modified-since','range','if-range'])headers.delete(k)
   const res=await fetch(new Request(request,{headers}))
   if(res.status!==200||!res.headers.get('content-type')?.includes('javascript'))return res
   const js=await res.text(),out=new Headers(res.headers)
   const code=profileLayout(orderContacts(js))
   for(const k of ['etag','content-length','content-encoding','last-modified','content-md5'])out.delete(k)
   out.set('cache-control','no-cache')
   if(code!==js)out.set('x-contact-columns','ordered')
   return new Response(code,{headers:out})
 }
}