// Local preview: http://localhost:4173/<name> serves D:\hessa-lms\<name>.html wrapped in a minimal page shell.
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','demo');
const MAP={'/':'hessa-lms.html','/mobile':'hessa-mobile.html','/a':'proposal-a.html','/b':'proposal-b.html','/c':'proposal-c.html','/c2':'proposal-c2.html'};
http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);
  if(u==='/audit.js'){const f=path.join(__dirname,'audit.js');r.writeHead(200,{'content-type':'text/javascript','cache-control':'no-store'});return r.end(fs.existsSync(f)?fs.readFileSync(f,'utf8'):'')}
  const name=MAP[u]||(u.slice(1).replace(/[^\w.-]/g,'')+'.html');const file=path.join(ROOT,name);
  r.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});
  let body='';try{body=fs.readFileSync(file,'utf8')}catch(e){body='<p>missing '+name+'</p>'}
  r.end('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0">'+body+'</body></html>')}).listen(4173);
