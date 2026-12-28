import {mkdtemp,readFile,writeFile,mkdir,rm,cp,stat} from 'node:fs/promises'
import {dirname,join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createRequire} from 'node:module'
import {isDeepStrictEqual} from 'node:util'
import {spawnSync} from 'node:child_process'
import {tmpdir} from 'node:os'
const here=dirname(fileURLToPath(import.meta.url)),root=dirname(here)
const {chromium}=createRequire(join(root,'reference/package.json'))('playwright')
const read=async file=>JSON.parse(await readFile(file,'utf8'))
const write=async (file,data)=>writeFile(file,JSON.stringify(data,null,2)+'\n')
const source=await read(join(root,'inputs/cases.json'))
const {steps,extra,replacement}=await read(join(here,'expected.json'))
const mode=process.argv[2]||'all'
if(!['all','replay','stale','key','reset'].includes(mode))throw Error('Unknown run mode')
const reports=join(root,'reports')
await mkdir(reports,{recursive:true})
const out=await mkdtemp(join(reports,mode+'-'))
console.log('reports/'+out.split(/[\\/]/).at(-1))
const traces=[],checks=[],issues=[]
let browser,page
const repr=x=>typeof x==='string'?x:JSON.stringify(x)
function check(field,actual,expected){
 const match=isDeepStrictEqual(actual,expected)
 checks.push({field,actual,expected,match})
 if(!match)throw Error(field+' 期望 '+repr(expected)+' 实测 '+repr(actual))
}
async function open(width,folder=root){
 const ctx=await browser.newContext({viewport:{width,height:width===390?844:900},deviceScaleFactor:1,isMobile:width===390,hasTouch:width===390,locale:'zh-CN',offline:true})
 const p=await ctx.newPage()
 p.setDefaultTimeout(4500)
 p.on('pageerror',e=>issues.push(e.message))
 p.on('requestfailed',r=>issues.push('加载失败 '+r.resourceType()))
 p.on('request',r=>{if(/^https?:/.test(r.url()))issues.push('外部请求')})
 await p.goto(pathToFileURL(join(folder,'reference/dist/index.html')).href)
 await p.evaluate(()=>document.fonts.ready.then(()=>true))
 return p
}
async function observe(page){
 const detail=await page.evaluate(()=>({
    rows:[...document.querySelectorAll('#counts b')].map(e=>e.innerText),
    key:document.getElementById('pct').innerText,
    marks:[document.querySelectorAll('#bar .yes').length,document.querySelectorAll('#bar .no').length,document.querySelector('#badge').className]
  }))
 const rest=await page.evaluate(()=>({
  selected:[...document.querySelectorAll('[data-value][aria-pressed="true"]')].map(b=>+b.dataset.value),
  answer:document.querySelector('#result').innerText,
  state:document.querySelector('#state').innerText,
  history:[...document.querySelectorAll('#history li')].map(e=>e.innerText),
  focus:getComputedStyle(document.activeElement).outlineStyle!=='none'&&document.activeElement.matches(':focus-visible')
 }))
 return {...rest,detail}
}
async function layout(p){
 return p.evaluate(()=>{
  const faults=[]
  for(const group of document.querySelectorAll('#options,.top,.ballot,.choice,#bar,#counts,.stamp,.heading')){
    const children=Array.from(group.children).filter(n=>n.offsetWidth&&n.offsetHeight)
    for(const [index,el] of children.entries()){
      const a=el.getBoundingClientRect()
      if(a.left<-.5||a.right>innerWidth+.5)faults.push('截断 '+el.tagName)
      for(const next of children.slice(index+1)){
        const b=next.getBoundingClientRect()
        if(Math.min(a.right,b.right)>Math.max(a.left,b.left)+1&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+1)faults.push('重叠 '+el.tagName+' '+next.tagName)
      }
    }
  }
  for(const el of document.querySelectorAll('[data-value],#result,#state,#reset')){
    const b=el.getBoundingClientRect()
    if(!b.width||!b.height||el.scrollWidth>el.clientWidth+1)faults.push('不可读 '+el.id)
  }
  if(document.documentElement.scrollWidth>innerWidth)faults.push('页面溢出')
  if(!document.querySelector('.scene')?.getBoundingClientRect().width)faults.push('缺场景图')
  return faults
 })
}
async function scenario(width,kind='normal'){
 const dir=join(out,kind,String(width))
 await mkdir(dir,{recursive:true})
 page=await open(width)
 const log=[]
 let first=null
 try{
  for(const target of steps){
   const {step,value,action}=target
   let locator=page.locator('[data-value="'+value+'"]')
   if(kind==='key'&&step==='T4')await locator.evaluate(b=>b.addEventListener('keydown',e=>e.preventDefault(),{once:true}))
   if(action==='click')await locator[width===390?'tap':'click']()
   else if(action==='reset')await page.click('#reset')
   else if(action!=='open'){await locator.focus();await page.keyboard.press(action)}
   if(kind==='stale'&&step==='T4')await page.locator('#result').evaluate((el,w)=>el.textContent=w,steps[0].answer)
   if(kind==='reset'&&step==='T8')await page.locator('#history').evaluate(el=>el.append(el.firstElementChild.cloneNode(true)))
   await page.mouse.move(1,1)
   const actual=await observe(page)
   const expected={selected:[value],answer:target.answer,state:target.state,history:target.history,detail:target.detail}
   if(['Enter','Space'].includes(action))expected.focus=true
   const faults=await layout(page)
   if(await page.locator('#result').evaluate(el=>el.getBoundingClientRect().bottom>innerHeight)&&step==='T1')faults.push('首屏未见结果')
   const shot=step+'.jpg'
   await page.screenshot({path:join(dir,shot),quality:88,fullPage:true,animations:'disabled'})
   const record={step,action,input:value,expected,actual,faults,shot}
   log.push(record)
   for(const [field,want] of Object.entries({...expected,layout:[]})){
    const obtained=field==='layout'?faults:actual[field]
    if(!isDeepStrictEqual(want,obtained)){
      first={step,field,expected:want,actual:obtained}
      break
    }
   }
   if(first)break
  }
  await write(join(dir,'steps.json'),log)
  await write(join(dir,'first-difference.json'),first)
  for(const row of log){
    if((await stat(join(dir,row.shot))).size<4000)throw Error('截图过小 '+row.shot)
  }
  traces.push({kind,width,steps:log.length,first})
  const msg=first?first.step+' '+first.field+' 期望 '+repr(first.expected)+' 实测 '+repr(first.actual):'T1–T8 全部相符'
  console.log(kind,width,msg)
  if(kind==='normal'){
    if(first)throw Error(msg)
    check('步骤齐全 '+width,log.length,8)
  }else{
    const wanted={stale:['T4','answer'],key:['T4','selected'],reset:['T8','history']}[kind]
    check(kind+' 首偏差 '+width,first?[first.step,first.field]:[],wanted)
    if(kind==='stale'){
      check('旧值 '+width,first.actual,steps[0].answer)
      check('应得 '+width,first.expected,steps[3].answer)
    }
  }
 }finally{await page.context().close()}
}
async function more(width){
 const page=await open(width)
 try{
   for(const [n,want] of extra){
     await page.click('[data-value="'+n+'"]')
     check(width+' 额外选项 '+n,await page.innerText('#result'),want)
   }
   await page.click('[data-value="0"]')
    check('零同意',await page.innerText('#pct'),'0%')
    check('零同意时票数',await page.locator('#bar .no').count(),15)
    check('最大差额',await page.innerText('#state'),'还差 10 票')
    await page.click('[data-value="10"]')
    check('门槛格',await page.locator('#bar .yes').nth(9).evaluate(e=>e.dataset.index),'10')
    await page.click('#enlarge')
    check('合照放大',await page.locator('dialog .scene').isVisible(),true)
    await page.keyboard.press('Escape')
    check('合照关闭',await page.locator('dialog').isVisible(),false)
    check('保留投票',await page.innerText('#result'),'通过')
    check('未记录看图动作',await page.locator('#history li').count(),16)
 }finally{await page.context().close()}
}
async function rebuild(){
 const work=await mkdtemp(join(tmpdir(),'offline-check-'))
 try{
   for(const key of ['inputs','reference/tools','reference/src'])await cp(join(root,key),join(work,key),{recursive:true})
   const compile=async(rows)=>{
     await write(join(work,'inputs/cases.json'),rows)
     return spawnSync(process.execPath,['reference/tools/build.mjs'],{cwd:work,encoding:'utf8',timeout:15000})
   }
   const {old,new:value,answer}=replacement
   const cold=source.filter(row=>row.yesVotes!==value).map(row=>({...row,yesVotes:row.yesVotes===old?value:row.yesVotes}))
   for(const [tag,rows,n,want] of [['基线',source,old,steps[1].answer],['替换',cold,value,answer],['复原',source,old,steps[1].answer]]){
     check(tag+'构建', (await compile(rows)).status,0)
     for(const width of [1280,390]){
       const page=await open(width,work)
       try{
         await page.click('[data-value="'+n+'"]')
         check(tag+' '+n+' / '+width,await page.innerText('#result'),want)
       }finally{await page.context().close()}
     }
   }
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
 }finally{await rm(work,{recursive:true,force:true})}
}
try{
 browser=await chromium.launch()
 console.log('Chromium',browser.version())
 for(const width of [1280,390]){
   if(['all','replay'].includes(mode))await scenario(width)
   if(mode==='all'){
     await more(width)
     for(const fault of ['stale','key','reset'])await scenario(width,fault)
   }else if(mode!=='replay')await scenario(width,mode)
 }
 if(mode==='all')await rebuild()
 check('页面及请求异常',issues,[])
 if(!['all','replay'].includes(mode))process.exitCode=1
 else console.log('PASS',mode,traces.length,'runs',checks.length,'extra checks')
}catch(error){console.error(error.message);process.exitCode=1}
finally{
 await browser?.close()
 await write(join(out,'report.json'),{mode,version:browser?.version(),traces,checks,exit:process.exitCode||0})
}
