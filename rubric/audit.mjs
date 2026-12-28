import {readFile} from 'node:fs/promises'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const here=dirname(fileURLToPath(import.meta.url))
const root=dirname(here)
const load=async file=>JSON.parse(await readFile(join(root,file),'utf8'))
try{
 const manifest=await load('rubric/files.json')
 const names=Object.keys(manifest)
 for(const [file,digest] of Object.entries(manifest)){
   let body
   try{body=await readFile(join(root,file))}catch{throw Error('缺失 '+file)}
   const actual=createHash('sha256').update(body).digest('hex')
   assert.equal(actual,digest,'文件发生改变 '+file)
 }
 assert.deepEqual(await load('package-lock.json'),await load('reference/package-lock.json'))
 assert.equal(manifest['dist/index.html'],manifest['reference/dist/index.html'])
 const report=await load('rubric/evidence/report.json')
 assert.equal(report.mode,'all')
 assert.equal(report.exit,0)
 assert.equal(report.traces.length,8)
 assert(report.checks.length>=40&&report.checks.every(c=>c.match))
 const {steps:answers}=await load('rubric/expected.json')
 for(const width of [1280,390]){
   for(const [kind,size,field] of [['normal',8,null],['stale',4,'answer'],['key',4,'selected'],['reset',8,'history']]){
     const dir='rubric/evidence/'+kind+'/'+width+'/'
     const records=await load(dir+'steps.json')
     const first=await load(dir+'first-difference.json')
     assert.equal(records.length,size)
     assert.equal(first?.field??null,field)
     assert.equal(first?.step??null,field?'T'+size:null)
     for(const [i,r] of records.entries()){
       assert.equal(r.step,'T'+(i+1))
       assert.equal(r.input,answers[i].value)
       assert.equal(r.expected.answer,answers[i].answer)
       assert.deepEqual(r.expected.detail,answers[i].detail)
       assert.deepEqual(r.expected.history,answers[i].history)
       assert(names.includes(dir+r.shot),'截图缺失 '+dir+r.shot)
       if(!first||i<size-1){
         assert.deepEqual(r.faults,[])
         for(const [key,value] of Object.entries(r.expected))assert.deepEqual(r.actual[key],value)
       }else{
         assert.notDeepEqual(r.actual[field],r.expected[field])
         assert.deepEqual(first.actual,r.actual[field])
         assert.deepEqual(first.expected,r.expected[field])
       }
     }
   }
 }
 console.log('AUDIT PASS',names.length,'files, 48 captures, 2 complete runs, 6 fault runs')
}catch(error){console.error(error.message);process.exitCode=1}
