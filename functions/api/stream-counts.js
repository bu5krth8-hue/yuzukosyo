// Both categories were retired with no consent rows. No PC, account or database access.
export function onRequest(){
  return new Response('{"error":"retired"}',{status:410,headers:{
    'Content-Type':'application/json; charset=utf-8',
    'Cache-Control':'private, no-store, max-age=0',
    'CDN-Cache-Control':'no-store',
    'Cloudflare-CDN-Cache-Control':'no-store'
  }});
}
