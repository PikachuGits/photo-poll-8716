import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
const body=await readFile(new URL('../dist/index.html',import.meta.url))
const s=createServer((req,res)=>{
 const path=new URL(req.url,'http://127.0.0.1').pathname
 if(path==='/'||path.endsWith('/index.html'))res.writeHead(200,{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'}).end(body)
 else res.writeHead(404).end()
})
s.listen(Number(process.env.PORT||0),'127.0.0.1',()=>console.log('http://127.0.0.1:'+s.address().port+'/'))
