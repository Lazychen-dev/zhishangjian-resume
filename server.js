import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const port=Number(process.env.PORT||5173)
const address='http://127.0.0.1:'+port
const assets=new Set(['index.html','style.css','paper.css','app.js','icons.js','paper.js','model.js','mark.svg','portrait.svg','scenery.svg'])
const types={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript; charset=utf-8',svg:'image/svg+xml'}
let busy=false

async function printResume(resume){
  const browser=await chromium.launch({channel:'chrome',headless:true}).catch(()=>chromium.launch({headless:true}))
  try{
    const page=await browser.newPage()
    await page.route('**/*',route=>route.request().url().startsWith(address+'/')?route.continue():route.abort())
    await page.goto(address,{waitUntil:'load',timeout:12000})
    await page.evaluate(async data=>{
      const resume=parseDoc(data)
      document.title=resume.title
      renderSheets(resume)
      await Promise.all(Array.from(document.images,img=>img.decode().catch(()=>{})))
      await document.fonts.ready
    },resume)
    return await page.pdf({format:'A4',printBackground:true,preferCSSPageSize:true,tagged:true})
  }finally{await browser.close()}
}

createServer(async(req,res)=>{
  try{
    const path=req.url.split('?')[0]
    if(req.method==='POST'&&path==='/pdf'){
      if(![address,'http://localhost:'+port].includes(req.headers.origin)||req.headers['content-type']!=='application/json')return res.writeHead(403).end()
      if(busy)return res.writeHead(429).end()
      const chunks=[]
      let length=0
      for await(const chunk of req){
        length+=chunk.length
        if(length>4000000)return res.writeHead(413).end()
        chunks.push(chunk)
      }
      busy=true
      try{
        const pdf=await printResume(JSON.parse(Buffer.concat(chunks).toString()))
        return res.writeHead(200,{'Content-Type':'application/pdf','Cache-Control':'no-store'}).end(pdf)
      }finally{busy=false}
    }
    const file=['/','/editor'].includes(path)?'index.html':path.slice(1)
    if(req.method!=='GET'||!assets.has(file))return res.writeHead(404).end()
    const data=await readFile(fileURLToPath(new URL(file,import.meta.url)))
    res.writeHead(200,{'Content-Type':types[file.split('.').pop()],'Cache-Control':'no-cache'}).end(data)
  }catch(error){
    console.error('Request failed:',error.name)
    res.writeHead(500).end()
  }
}).listen(port,'127.0.0.1',()=>console.log('纸上见已启动 '+address))
