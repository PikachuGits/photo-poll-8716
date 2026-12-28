import {readFile,writeFile,mkdir,rm} from 'node:fs/promises'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {isDeepStrictEqual} from 'node:util'
const ref=dirname(dirname(fileURLToPath(import.meta.url))),root=dirname(ref)
const read=(file)=>readFile(join(root,file),'utf8')
const targets=[join(root,'dist'),join(ref,'dist')]
try{
 for(const out of targets)await rm(out,{force:true,recursive:true})
 const cases=JSON.parse(await read('inputs/cases.json'))
 const rules=JSON.parse(await read('inputs/rules.json'))
 if(!isDeepStrictEqual(rules,{"total": 15, "numerator": 2, "denominator": 3}))throw Error('rules.json 固定业务参数不符')
 if(!Array.isArray(cases)||!cases.length)throw Error('cases.json 需要非空数组')
 const ids=new Set(),values=new Set()
 let chosen=0
 for(const [i,c] of cases.entries()){
   function bad(s){throw Error('原始第 '+(i+1)+' 行 · '+s)}
   for(const k of ['id','yesVotes','initial'])if(!c||!Object.hasOwn(c,k))bad('缺少 '+k)
   if(typeof c.id!=='string'||!/^[A-Z][0-9]{2}$/.test(c.id))bad('编号格式')
   if(ids.has(c.id))bad('编号重复')
   ids.add(c.id)
   const value=c.yesVotes
   if(!Number.isInteger(value)||value<0||value>15)bad('yesVotes 越界')
   if(values.has(value))bad('选项数值重复')
   values.add(value)
   if(typeof c.initial!=='boolean')bad('initial 需要布尔值')
   if(c.initial&&++chosen>1)bad('默认选项重复')
 }
 if(!chosen)throw Error('缺少初始选项')
 let html=await read('reference/src/page.html')
 const mapping={art:await read('inputs/scene.svg'),css:await read('reference/src/page.css'),app:await read('reference/src/page.js'),data:JSON.stringify({cases,rules})}
 for(const [key,value] of Object.entries(mapping)){
  if(!html.includes('@@'+key+'@@'))throw Error('页面缺少入口 '+key)
  html=html.replace('@@'+key+'@@',()=>value)
 }
 for(const target of targets){
  await mkdir(target,{recursive:true})
  await writeFile(join(target,'index.html'),html)
 }
 console.log('生成 dist/index.html 和 reference/dist/index.html，内嵌 '+cases.length+' 个选项和 SVG')
}catch(e){console.error(e.message);process.exitCode=1}
