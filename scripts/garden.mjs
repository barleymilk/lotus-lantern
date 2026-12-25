// Optional standalone sky server. No npm installation is required.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { list, add } from '../lib/board.mjs'
const files = new Map([['index.html','text/html'],['garden.css','text/css'],['garden.js','text/javascript'],['model.js','text/javascript'],['editor.js','text/javascript'],['cloud.js','text/javascript']])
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
    if(url.pathname==='/') return res.writeHead(302,{location:'/garden/index.html'}).end()
    const file = url.pathname.slice('/garden/'.length)
    if(!url.pathname.startsWith('/garden/') || !files.has(file)) return res.writeHead(404).end()
    const bytes = await readFile(new URL('../public/garden/'+file,import.meta.url))
    res.writeHead(200,{'Content-Type':files.get(file)+'; charset=utf-8'})
    res.end(bytes)
  } catch(e) { console.error(e.message); res.writeHead(500).end() }
}).listen(port,process.env.HOST || '127.0.0.1',()=>console.log('소원의 하늘 http://localhost:'+port))
