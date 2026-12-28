'use strict'
const {cases,rules}=JSON.parse(document.getElementById('inputs').textContent)
const $=id=>document.getElementById(id)
const historyList=$('history'),options=$('options')
let current
const threshold=Math.ceil(rules.total*rules.numerator/rules.denominator)
for(let i=1;i<=rules.total;i++){
  const cell=document.createElement('i')
  cell.dataset.index=i
  $('bar').append(cell)
}
$('photo').append(document.querySelector('.scene').cloneNode(true))
const large=$('photo').querySelector('svg')
for(const grad of large.querySelectorAll('[id]')){
  for(const el of large.querySelectorAll('[fill="url(#'+grad.id+')"]'))el.setAttribute('fill','url(#large-'+grad.id+')')
  grad.id='large-'+grad.id
}
$('enlarge').addEventListener('click',()=>$('zoom').showModal())
$('close').addEventListener('click',()=>$('zoom').close())
function render(votes){
  const passed=votes*rules.denominator>=rules.total*rules.numerator
  const gap=votes-threshold
  const verdict=passed?'通过':'继续征集'
  $('badge').className=passed?'passed':'open'
  $('result').textContent=verdict
  $('state').textContent=gap===0?'刚好达标':gap>0?'超过门槛 '+gap+' 票':'还差 '+(-gap)+' 票'
  $('yes').textContent='同意 '+votes+' 票'
  $('no').textContent='不同意 '+(rules.total-votes)+' 票'
  $('pct').textContent=Number((votes*100/rules.total).toFixed(1))+'%'
  for(const cell of $('bar').children)cell.className=+cell.dataset.index<=votes?'yes':'no'
  return votes+' 票 · '+verdict
}
function choose(value,reset=false){
  if(value===current&&!reset)return
  if(reset){
    historyList.replaceChildren()
    document.querySelectorAll('details[open]').forEach(row=>row.open=false)
  }
  current=value
  for(const b of options.children)b.setAttribute('aria-pressed',String(+b.dataset.value===value))
  const item=document.createElement('li')
  item.textContent=render(value)
  historyList.append(item)
}
for(const row of cases){
  const value=row.yesVotes
  const button=document.createElement('button')
  button.type='button'
  button.dataset.value=value
  button.textContent=value
  button.setAttribute('aria-label',value+' 票')
  button.addEventListener('click',()=>choose(value))
  options.append(button)
}
const initial=cases.find(row=>row.initial).yesVotes
$('reset').addEventListener('click',()=>choose(initial,true))
choose(initial)
