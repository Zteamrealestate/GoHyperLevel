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
   const code=orderContacts(js)
   for(const k of ['etag','content-length','content-encoding','last-modified','content-md5'])out.delete(k)
   out.set('cache-control','no-cache')
   if(code!==js)out.set('x-contact-columns','ordered')
   return new Response(code,{headers:out})
 }
}