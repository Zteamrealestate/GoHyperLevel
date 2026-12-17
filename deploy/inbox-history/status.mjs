const names = new Map([['Offen','Open'],['Wartet auf Kontakt','Waiting for contact'],['Erledigt','Done'],['Wartet','Waiting for contact']])
export default {
 async fetch(request) {
   const response = await fetch(request)
   if(request.method !== 'GET' || !/^\/api\/inbox\/conversations\/[^/]+\/?$/.test(new URL(request.url).pathname)) return response
   const headers = new Headers(response.headers)
   headers.set('x-inbox-history','en-3')
   headers.set('cache-control','private, no-store')
   const unchanged = () => new Response(response.body,{status:response.status,headers})
   if(response.status !== 200 || !headers.get('content-type')?.includes('application/json')) return unchanged()
   try {
     const state = await response.clone().json()
     const rows = state?.timeline ?? state?.data?.timeline
     if(!Array.isArray(rows)) return unchanged()
     let changed = false
     for(const row of rows) {
       if(row?.type !== 'status' || typeof row.body !== 'string') continue
       const body = row.body.replace(/^Status:\s*([^→]+?)\s*→\s*([^·]+?)(?=\s*·|$)/u, (_,a,b) =>
         'Status: '+(names.get(a.trim()) ?? a)+' → '+(names.get(b.trim()) ?? b))
       if(body !== row.body) { row.body = body; changed = true }
     }
     if(!changed) return unchanged()
     for(const key of ['content-length','content-encoding','etag','last-modified','content-md5']) headers.delete(key)
     return new Response(JSON.stringify(state),{headers})
   } catch { return unchanged() }
 }
}