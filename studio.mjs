import http from 'node:http'
import {readFile, writeFile} from 'node:fs/promises'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {join} from 'node:path'

const directory = process.argv[2] || import.meta.dirname
const files = new Map([
  ['PRD','01_硬件产品需求规格书_PRD_V1.0.md'],
  ['HDS','02_硬件总体方案与规格书_HDS_V1.0.md'],
  ['LLD','03_详细电路与PCB约束规范_LLD_V1.0.md']
])
const port=Number(process.env.STUDIO_PORT || 8776)
const address = '127.0.0.1:'+port
async function eda(...args) {
  const {stdout} = await promisify(execFile)('/Applications/嘉立创EDA(专业版).app/Contents/MacOS/LCEDA-Pro', args, {maxBuffer:32000000,timeout:15000})
  return JSON.parse(stdout).value
}
async function snapshot() {
  const sessions = (await eda('session','list')).filter(s=>s.status==='alive' && !s.headless)
  if(sessions.length!==1) throw Error('请保留一个嘉立创 EDA 窗口，并打开目标图纸')
  return eda('invoke','--session',sessions[0].sessionId,'--code',`
    const doc = await eda.dmt_SelectControl.getCurrentDocumentInfo()
    if (!doc) return null
    const blob = await eda.dmt_EditorControl.getCurrentRenderedAreaImage()
    if (!blob) return null
    const bytes = new Uint8Array(await blob.arrayBuffer())
    let binary = ''
    for(let i=0;i<bytes.length;i+=8192) binary += String.fromCharCode(...bytes.subarray(i,i+8192))
    return {name:doc.title || doc.name || '嘉立创 EDA', image:'data:image/png;base64,'+btoa(binary)}
  `)
}
const writing = new Set()
http.createServer(async (req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Frame-Options','DENY')
  const reply = (value,status=200)=>res.writeHead(status,{'Content-Type':'application/json'}).end(JSON.stringify(value))
  try {
    if(req.headers.host!==address) return reply({},403)
    const path = req.url.split('?')[0]
    if(req.method==='GET' && path==='/exceljs.min.js') return res.writeHead(200,{'Content-Type':'application/javascript'}).end(await readFile(new URL('./exceljs.min.js',import.meta.url)))
    if(req.method==='GET' && ['/','/roastctrl.html','/index.html'].includes(path)){
      const page = await readFile(new URL(path==='/index.html'?'index.html':'roastctrl.html',import.meta.url))
      return res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'}).end(page)
    }
    if(req.method!=='POST'|| req.headers.origin!=='http://'+address || req.headers['x-studio']!=='1') return reply({},403)
    if(path==='/snapshot') return reply(await snapshot())
    if(path==='/sources'){
      const docs = {}
      for(const [key,name] of files) docs[key]=await readFile(join(directory,name),'utf8')
      return reply(docs)
    }
    if(path!=='/save') return reply({},404)
    let body=''
    req.setEncoding('utf8')
    for await(const chunk of req){body+=chunk;if(body.length>2000000) return reply({},413)}
    const {key,original,text}=JSON.parse(body)
    if(!files.has(key)||typeof text!=='string'||!text.trim()||writing.has(key)) return reply({error:'文件忙或内容无效'},409)
    writing.add(key)
    try{
      const file=join(directory,files.get(key))
      if(await readFile(file,'utf8')!==original) return reply({error:'磁盘文件已更新，请先导出当前修改再刷新'},409)
      await writeFile(file,text)
      reply({ok:true})
    }finally{writing.delete(key)}
  }catch(error){reply({error:error.message.slice(0,160)},500)}
}).listen(port,'127.0.0.1')
