// Optional standalone sky server. No npm installation is required.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { legacyPaths, skyPaths, skyDocument } from '../lib/routes.mjs'
import { list, add } from '../lib/board.mjs'
const siteFiles = new Map([
  ['/favicon.ico','image/x-icon'],
  ['/favicon.svg','image/svg+xml'],
  ['/apple-touch-icon.png','image/png'],
  ['/robots.txt','text/plain; charset=utf-8'],
  ['/sitemap.xml','application/xml; charset=utf-8'],
])
const files = new Map([['cover.jpg','image/jpeg'],['sky.mp3','audio/mpeg'],['chime.mp3','audio/mpeg'],['index.html','text/html'],['garden.css','text/css'],['garden.js','text/javascript'],['model.js','text/javascript'],['editor.js','text/javascript'],['cloud.js','text/javascript']])
const port = Number(process.env.PORT || 3000)
createServer(async (req,res)=>{
  try {
    const url=new URL(req.url,'http://localhost')
    if (url.pathname==='/api/lanterns') {
      if (!['GET','POST'].includes(req.method)) return res.writeHead(405).end()
      const r = new Request(url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:req,duplex:'half'}:{})})
      const response=await (req.method==='GET'?list(r):add(r))
      res.writeHead(response.status,Object.fromEntries(response.headers))
      return res.end(Buffer.from(await response.arrayBuffer()))
    }
    const path=url.pathname
    if(siteFiles.has(path)){
      const bytes=await readFile(new URL('../public'+path,import.meta.url))
      res.writeHead(200,{'Content-Type':siteFiles.get(path)})
      return res.end(bytes)
    }
    const clean=path==='/'?path:path.replace(/\/$/,'')
    if(legacyPaths.includes(clean))return res.writeHead(308,{location:'/'+url.search}).end()
    if(skyPaths.includes(clean)&&clean!==path)return res.writeHead(308,{location:clean+url.search}).end()
    if(skyPaths.includes(path)&&(path==='/demo'||url.searchParams.has('demo')||url.searchParams.has('lantern'))){
      res.setHeader('X-Robots-Tag','noindex, follow')
    }
    const resource=skyPaths.includes(path)?skyDocument:path
    const file=resource.slice('/garden/'.length)
    if(!resource.startsWith('/garden/')||!files.has(file))return res.writeHead(404).end()
    const bytes = await readFile(new URL('../public/garden/'+file,import.meta.url))
    res.writeHead(200,{'Content-Type':files.get(file)+((/\.(mp3|jpg)$/).test(file)?'':'; charset=utf-8')})
    res.end(bytes)
  } catch(e) { console.error(e.message); res.writeHead(500).end() }
}).listen(port,process.env.HOST || '127.0.0.1',()=>console.log('소원의 하늘 http://localhost:'+port))
