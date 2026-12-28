// 可选复核入口。只接收已分配的 ego lite 页面，既不启动新浏览器，也不接管用户标签。
import {readFile,writeFile,mkdir,mkdtemp,stat} from 'node:fs/promises'
import {dirname,join} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {isDeepStrictEqual} from 'node:util'

export async function evaluateBallot(page){
const here=dirname(fileURLToPath(import.meta.url)),root=dirname(here)
const read=async file=>JSON.parse(await readFile(file,'utf8'))
const write=async (file,data)=>writeFile(file,JSON.stringify(data,null,2)+'\n')
const {steps,extra,replacement}=await read(join(here,'expected.json'))
const reports=join(root,'reports')
await mkdir(reports,{recursive:true})
const out=await mkdtemp(join(reports,'ego-'))
console.log('reports/'+out.split(/[\\/]/).at(-1))
const checks=(await read(join(reports,'static.json'))).checks
const traces=[]
const repr=x=>typeof x==='string'?x:JSON.stringify(x)
function check(field,actual,expected){
 const match=isDeepStrictEqual(actual,expected)
 checks.push({field,actual,expected,match})
 if(!match)throw Error(field+' 期望 '+repr(expected)+' 实测 '+repr(actual))
}
const snap=()=>page.snapshot({scope:'full_page'})
async function target(value){
 const s=await snap()
 const label=Number.isInteger(value)?value+' 票':value
 const row=s.split('\n').find(line=>line.includes('button @')&&line.includes('"'+label+'"'))
 if(!row)throw Error('找不到按钮 '+label)
 return row.match(/@\d+/)[0]
}
async function open(width,path=join(root,'reference/dist/index.html')){
 await page.cdp('Emulation.setDeviceMetricsOverride',{width,height:width===390?844:900,deviceScaleFactor:1,mobile:width===390})
 await page.cdp('Emulation.setTouchEmulationEnabled',{enabled:width===390})
 await page.goto(pathToFileURL(path).href)
 await snap()
 await page.evaluate(()=>document.fonts.ready.then(()=>true))
 check('视口',await page.evaluate(()=>[innerWidth,innerHeight]),[width,width===390?844:900])
 check('静态资源请求',await page.evaluate(()=>performance.getEntriesByType('resource').filter(r=>/^https?:/.test(r.name)).length),0)
}
async function operate(value,action,width){
 if(action==='open')return
 const ref=await target(action==='reset'?'重置':value)
 if(action==='Enter'||action==='Space'){
   await page.focus(ref)
   await page.keyboard.press(action)
 }else if(width===390&&action==='click'){
   const point=await page.evaluate(v=>{
     const b=document.querySelector('[data-value="'+v+'"]').getBoundingClientRect()
     return {x:b.x+b.width/2,y:b.y+b.height/2}
   },value)
   await page.cdp('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
   await page.cdp('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
   await snap()
 }else await page.click(ref)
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
 await open(width)
 const log=[]
 let first=null
 for(const t of steps){
   const {step,value,action}=t
   if(kind==='key'&&step==='T4')await page.evaluate(v=>document.querySelector('[data-value="'+v+'"]').addEventListener('keydown',e=>e.preventDefault(),{once:true}),value)
   await operate(value,action,width)
   if(kind==='stale'&&step==='T4')await page.evaluate(w=>document.getElementById('result').textContent=w,steps[0].answer)
   if(kind==='reset'&&step==='T8')await page.evaluate(()=>{const el=document.getElementById('history');el.append(el.firstElementChild.cloneNode(true))})
   const actual=await observe(page)
   const expected={selected:[value],answer:t.answer,state:t.state,history:t.history,detail:t.detail}
   if(['Enter','Space'].includes(action))expected.focus=true
   const faults=await layout(page)
   if(step==='T1'&&await page.evaluate(()=>document.getElementById('result').getBoundingClientRect().bottom>innerHeight))faults.push('首屏未见结果')
   const shot=step+'.jpg'
   const clip=await page.evaluate(()=>({x:0,y:0,width:innerWidth,height:Math.max(innerHeight,document.documentElement.scrollHeight),scale:1}))
   const {data}=await page.cdp('Page.captureScreenshot',{format:'jpeg',quality:88,captureBeyondViewport:true,clip})
   await writeFile(join(dir,shot),Buffer.from(data,'base64'))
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

}
async function more(width){
 await open(width)
 const text=id=>page.evaluate(id=>document.getElementById(id).innerText,id)
 for(const [n,want] of extra){
   await page.click(await target(n))
   check(width+' 额外选项 '+n,await text('result'),want)
 }
 await page.click(await target(0))
 check('零同意',await text('pct'),'0%')
 check('零同意时票数',await page.evaluate(()=>document.querySelectorAll('#bar .no').length),15)
 check('最大差额',await text('state'),'还差 10 票')
 await page.click(await target(10))
 check('门槛格',await page.evaluate(()=>document.querySelectorAll('#bar .yes')[9].dataset.index),'10')
 await page.click(await target('放大查看春游合照'))
 await snap()
 check('放大',await page.evaluate(()=>document.querySelector('dialog .scene').getBoundingClientRect().width>0),true)
 await page.keyboard.press('Escape')
 check('关闭',await page.evaluate(()=>document.querySelector('dialog').open),false)
 check('保留选择',await text('result'),'通过')
 check('未记录看图动作',await page.evaluate(()=>document.querySelectorAll('#history li').length),16)
 for(const [name,value,want] of [['baseline',replacement.old,steps[1].answer],['changed',replacement.new,replacement.answer],['restored',replacement.old,steps[1].answer]]){
   await open(width,join(reports,name+'.html'))
   await page.click(await target(value))
   check(name+' '+width,await text('result'),want)
 }
}
for(const width of [1280,390]){
 await scenario(width)
 for(const fault of ['stale','key','reset'])await scenario(width,fault)
 await more(width)
}
await write(join(out,'report.json'),{mode:'all',version:'ego lite · ego-browser 2.3.1',traces,checks,exit:0})
console.log('EGO PASS',traces.length,'runs',checks.length,'checks')
}
