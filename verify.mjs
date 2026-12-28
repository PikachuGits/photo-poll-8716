import {mkdtemp,cp,rm,rename,readFile} from 'node:fs/promises'
import {join,basename} from 'node:path'
import {spawnSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const here=fileURLToPath(new URL('./',import.meta.url))
const temp=await mkdtemp(join(tmpdir(),'web-check-'))
const pkg=join(temp,'release')
const {steps}=JSON.parse(await readFile(join(here,'rubric/expected.json'),'utf8'))
function run(cmd,code=0,needle=''){
 console.log('>',cmd)
 const [exe,...args]=cmd.split(' ')
 const result=spawnSync(exe,args,{cwd:pkg,encoding:'utf8',shell:process.platform==='win32',timeout:360000})
 const output=((result.stdout||'')+(result.stderr||'')).replaceAll(temp,'<temp>').replaceAll(here,'./')
 process.stdout.write(output)
 if(result.error)throw result.error
 assert.equal(result.status,code,'退出码异常 '+cmd)
 assert(output.includes(needle),'预期证据缺失 '+needle)
 console.log('exit',code,code?'预期拒绝':'通过')
}
try{
 assert(+process.versions.node.split('.')[0]>=22,'需要 Node 22 或更高版本')
 console.log('Node',process.version,process.platform,process.arch)
 await cp(here,pkg,{recursive:true,filter:p=>!['node_modules','reports','.git'].includes(basename(p))})
 run('npm --version')
 run('npm run audit:files')
 run('npm ci')
 const staticOnly=process.argv.includes('--static')
 if(!staticOnly)run('npx playwright install chromium')
 run('npm run build')
 run('node rubric/validate-build.mjs')
 for(const file of ['rubric/ego.mjs','rubric/test.mjs','reference/src/page.js'])run('node --check '+file)
 run('npm run audit:files')
 if(!staticOnly){
 run('npm test',0,'PASS all 8 runs')
 run('npm run replay',0,'PASS replay 2 runs')
 run('npm run fault',1,'T4 answer 期望 '+steps[3].answer+' 实测 '+steps[0].answer)
 run('npm run fault:key',1,'T4 selected 期望')
 run('npm run fault:reset',1,'T8 history 期望')
 }
 await rename(join(pkg,'rubric/evidence/normal/390/T2.jpg'),join(temp,'removed.jpg'))
 run('npm run audit:files',1,'缺失 rubric/evidence/normal/390/T2.jpg')
 console.log(staticOnly?'STATIC VERIFY PASS':'VERIFY PASS')
}finally{await rm(temp,{recursive:true,force:true})}
