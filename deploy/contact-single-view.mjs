export default {
 async fetch(request) {
   const path = new URL(request.url).pathname;
   if(request.method !== 'GET' || !(path === '/app' || path.startsWith('/app/'))) return fetch(request);
   const headers = new Headers(request.headers);
   headers.delete('if-none-match');
   headers.delete('if-modified-since');
   const res = await fetch(new Request(request,{headers}));
   if(res.status !== 200 || !res.headers.get('content-type')?.includes('text/html')) return res;
   const out = new HTMLRewriter().on('head',{element(el){
     el.append(`<style id="contact-single-view">.md-wrap > .md[data-open="1"]:has(> .md-detail [data-tour="contact-privacy-export"], > .md-list [data-tour="contacts-search"]) {
  display: block;
}
.md-wrap > .md[data-open="1"]:has(> .md-detail [data-tour="contact-privacy-export"], > .md-list [data-tour="contacts-search"]) > .md-list {
  display: none !important;
}</style>`,{html:true});
   }}).transform(res);
   out.headers.delete('etag');
   out.headers.delete('last-modified');
   out.headers.set('cache-control','no-store');
   return out;
 }
};