interface Env { ASSETS:{fetch(request:Request):Promise<Response>} }
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const pages=new Set(['/','/tools/url-shortener','/tools/qr-generator','/plans','/help','/privacy','/terms','/report','/sign-in']);
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"};
function page(title:string,message:string,status:number,head=false){return new Response(head?null:`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title} | Miyo Tools</title><style>body{font:16px system-ui;background:#f7f9f8;color:#101820;padding:48px;margin:auto;max-width:600px}a{color:#047857}</style><h1>${title}</h1><p>${message}</p><a href="/">Miyo Tools</a></html>`,{status,headers:{...headers,'Content-Type':'text/html; charset=utf-8'}})}
export default {async fetch(req:Request,env:Env):Promise<Response>{
 const {pathname}=new URL(req.url);
 if(pathname==='/api/v1/health'&&req.method==='GET')return json({status:'ok',stage:'foundation',creationEnabled:false});
 if(pathname.startsWith('/api/'))return json({error:{code:'SERVICE_NOT_CONFIGURED',message:'Authenticated operations are not enabled yet.'}},503);
 if(pathname.startsWith('/r/')) {
   if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405,headers:{...headers,Allow:'GET, HEAD'}});
   return page('Link service unavailable','The redirect service is not configured yet.',503,req.method==='HEAD');
 }
 if(pathname.startsWith('/auth/'))return page('Sign-in unavailable','Google authentication is not configured yet.',503,req.method==='HEAD');
 const normalized=pathname.replace(/\/$/,'')||'/';
 if(pages.has(normalized))return env.ASSETS.fetch(new Request(new URL('/index.html',req.url),req));
 if(pathname.startsWith('/assets/')||pathname==='/miyo.svg')return env.ASSETS.fetch(req);
 return page('Page not found','This page does not exist.',404,req.method==='HEAD');
}};
