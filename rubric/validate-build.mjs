import {mkdtemp,readFile,writeFile,mkdir,rm,cp,stat} from 'node:fs/promises'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {isDeepStrictEqual} from 'node:util'
import {spawnSync} from 'node:child_process'
const here=dirname(fileURLToPath(import.meta.url)),root=dirname(here)
const read=async file=>JSON.parse(await readFile(file,'utf8'))
const write=async (file,data)=>writeFile(file,JSON.stringify(data,null,2)+'\n')
const source=await read(join(root,'inputs/cases.json'))
const {replacement}=await read(join(here,'expected.json'))
const reports=join(root,'reports')
await mkdir(reports,{recursive:true})
const checks=[]
function check(field,actual,expected){
 const match=isDeepStrictEqual(actual,expected)
 checks.push({field,actual,expected,match})
 if(!match)throw Error(field+' 与预期不符')
 console.log(field,actual)
}
const work=await mkdtemp(join(reports,'variant-'))
try{
   for(const key of ['inputs','reference/tools','reference/src'])await cp(join(root,key),join(work,key),{recursive:true})
   const compile=async(rows)=>{
     await write(join(work,'inputs/cases.json'),rows)
     return spawnSync(process.execPath,['reference/tools/build.mjs'],{cwd:work,encoding:'utf8',timeout:15000})
   }
   const {old,new:value,answer}=replacement
   const cold=source.filter(row=>row.yesVotes!==value).map(row=>({...row,yesVotes:row.yesVotes===old?value:row.yesVotes}))
   for(const [name,rows] of [['baseline',source],['changed',cold],['restored',source]]){
     check(name+' 构建',(await compile(rows)).status,0)
     await cp(join(work,'dist/index.html'),join(reports,name+'.html'))
   }
   const built=await readFile(join(reports,'baseline.html'))
   check('复原',built.equals(await readFile(join(reports,'restored.html'))),true)
   check('改值',built.equals(await readFile(join(reports,'changed.html'))),false)
   for(const [title,alter,expects] of [
     ['缺列',rows=>delete rows[1].yesVotes,'原始第 2 行 · 缺少 yesVotes'],
     ['重复',rows=>rows[2].id=rows[0].id,'原始第 3 行 · 编号重复'],
     ['取值超限',rows=>rows[0].yesVotes=100,'原始第 1 行 · yesVotes 越界']
   ]){
     const rows=structuredClone(source);alter(rows)
     const result=await compile(rows)
     check(title+'退出码',result.status,1)
     check(title+'诊断',result.stderr.trim(),expects)
     check(title+'不留旧产物',await stat(join(work,'dist/index.html')).then(()=>true,()=>false),false)
   }
   await write(join(reports,'static.json'),{checks})
}finally{await rm(work,{recursive:true,force:true})}
