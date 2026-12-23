import {renderer} from './renderer.js'
import {scenery} from './scenery.js'
import {button,guide,title,snow,sheet,audioIcon,wardrobe} from './ui.js'
import {lights} from './holiday.js'
import {skins,available,rewards} from './skins.js'
import {spriteSheet} from './skier.js'
import {course} from './course.js'
import {courseView} from './terrain.js'
import {tricks,actionCooldown} from './run.js'
import {RecordedRun} from './replay.js'
import {Scores} from './scores.js'
import {play,audio,motionSound} from './audio.js'
import {text,ice} from './pixels.js'

const render=renderer(document.getElementById('screen'))
const main=document.querySelector('main'),status=document.getElementById('status')
async function image(name){
  const img=new Image()
  img.src='./assets/'+name+'.webp'
  await img.decode()
  return img
}
const [ridge,hero]=await Promise.all([image('ridge'),image('holiday')])
const world=scenery(ridge)
function load(key) {
  try {return Number(localStorage.getItem('rush.'+key))||0} catch {return 0}
}
function save(key,value) {
  try {localStorage.setItem('rush.'+key,value)}catch {}
}
let best=load('best'),sound=!load('mute'),touch=matchMedia('(pointer:coarse)').matches
let skin=load('skin')
if(!available(skin,best)) skin=0
let preview=skin,skier=spriteSheet(skin)
let mode='home',r,record,message='',expires=0,t=0,last=0,lastDraw=0,layout='',held=null
const scores=new Scores(status,()=>{
  mode=scores.run?'game':'home'
  status.textContent=scores.run?.result||'Main menu'
})
function resize(){
  const ratio=main.clientWidth/main.clientHeight
  const w=Math.min(1280,Math.max(218,Math.round(ratio*240)*2))
  render.resize(w,480)
  layout=''
}
resize()
new ResizeObserver(resize).observe(main)
function announce(value) {
  message=value
  expires=t+.85
  status.textContent=value
}
function event(name) {
  if(name==='go') r.pass=scores.begin()
  if(name==='finish') {
    record=r.score>best
    r.rewards=rewards(best,r.score)
    if(record) { best=r.score; save('best',best) }
    r.nextSkin=skins.find(s=>s.goal>best)
    play(r.rewards.length?'unlock':r.result==='CRASH'?'crash':'finish')
    announce(r.result)
    if(r.rewards.length) status.textContent+=' Unlocked '+r.rewards.map(s=>s.name).join(', ')
    return
  }
  play(name)
  if(name==='special') status.textContent=r.move.name
  if(name==='moon') announce('MOON +5000')
}
let startKey=null,startTime=0
function start(key) {
  startKey=typeof key==='string'?key:null
  startTime=t
  r=new RecordedRun(event)
  mode='game'
  message=''
  status.textContent='Tap Skate or Space for speed. Hold and release on the gold ramp to jump.'
}
function toggle() {
  sound=!sound
  save('mute',Number(!sound))
  audio(sound)
  play('tap')
  layout=''
}
function pause() {
  if(mode==='game'&&r.phase!=='results') {
    if(held!==null) release(held,true)
    motionSound(null)
    mode='pause'
    held=null
  } else if(mode==='pause') mode='game'
}
function release(id,cancel=false) {
  if(id===held) {
    if(mode==='game') r.lift(cancel)
    held=null
  }
}
function press(id) {
  if(held!==null) return
  if(r.phase==='ready'&&id===startKey&&t-startTime<actionCooldown) return
  held=id
  r.press()
}
function act(name,id) {
  audio(sound)
  if(name==='sound') {toggle();return}
  if(mode==='scores'){
    play('tap')
    scores.action(name)
    return
  }
  if(name==='go') {press(id);return}
  if(typeof name==='number') {r.trick(name);return}
  if(name==='equip') {
    if(!available(preview,best)) return
    skin=preview
    save('skin',skin)
    skier=spriteSheet(skin)
    announce(skins[skin].name+' EQUIPPED')
    play('equip')
    mode='home'
    return
  }
  play('tap')
  if(name==='scores'){
    scores.open(mode==='game'?r:null,skin)
    mode='scores'
  }
  if(name==='skins') {
    preview=mode==='game'&&r.rewards?.length?skins.indexOf(r.rewards.at(-1)):skin
    mode='skins'
  }
  if(name==='next'||name==='prev') {
    preview=(preview+(name==='next'?1:-1)+skins.length)%skins.length
  }
  if(mode==='skins') {
    const s=skins[preview]
    status.textContent=s.name+(available(preview,best)?preview===skin?' equipped':' unlocked':' needs a best score of '+s.goal)
  }
  if(name==='start') start(id)
  if(name==='pause') pause()
  if(name==='home'||name==='guide') mode=name
  held=null
}
function controls() {
  const phase=mode==='game'?r.phase:''
  // Keep the action button mounted while held. The same hit target serves
  // the inrun and the whole flight, independent of proximity to the ground.
  const approach=phase==='ready'||phase==='ski'
  const state=mode+(approach?r.actionLabel:phase)+(mode==='skins'?preview:mode==='scores'?scores.layout:'')
  if(state===layout) return
  const action=layout&&(approach||phase==='air')&&main.querySelector('[data-action]')
  if(action) {
    action.setAttribute('aria-label',r.actionLabel)
    if(phase==='air') main.querySelectorAll('[data-trick]').forEach(b=>b.hidden=false)
    layout=state
    return
  }
  layout=state
  main.querySelectorAll('button').forEach(el=>el.remove())
  const w=render.ctx.canvas.width,m=w/2
  function add(name,label,x,y,bw,bh) {
    const b=document.createElement('button')
    b.setAttribute('aria-label',label)
    if(name==='go') b.dataset.action=''
    if(typeof name==='number') {
      b.dataset.trick=''
      b.hidden=phase!=='air'
    }
    Object.assign(b.style,{left:(x-bw/2)/w*100+'%',top:(y-bh/2)/4.8+'%',width:bw/w*100+'%',height:bh/4.8+'%'})
    b.onpointerdown=e=>{
      if(e.button!==0) return
      e.preventDefault()
      if(name==='go') main.setPointerCapture(e.pointerId)
      touch=e.pointerType!=='mouse'
      act(name,e.pointerId)
    }
    b.onclick=e=>{
      if(e.detail!==0) return
      act(name,'keyboard')
      release('keyboard')
    }
    main.appendChild(b)
  }
  if(mode==='home') {
    add('start','Play',m,321,172,44)
    add('scores','High scores',m,365,172,40)
    add('skins','Skins',m,405,172,40)
    add('guide','Controls',m,445,172,40)
  }
  if(mode==='scores') scores.controls(add,m)
  if(mode==='skins') {
    add('prev','Previous skin',m-78,199,44,58)
    add('next','Next skin',m+78,199,44,58)
    if(available(preview,best)) {
      if(skin===preview) add('start','Play',m,314,158,46)
      else add('equip','Equip '+skins[preview].name,m,314,158,46)
    }
    add('home','Back',m,366,158,46)
  }
  if(mode==='guide') add('home','Back',m,364,158,48)
  if(mode==='pause') {
    add('pause','Resume',m,235,172,48)
    add('start','Restart',m,295,172,48)
    add('home','Menu',m,355,172,48)
  }
  if(mode!=='game') add('sound',sound?'Mute':'Enable sound',w-25,25,46,46)
  else if(phase==='results') {
    add('start','Try again',m,305,172,37)
    add('scores',r.score&&!r.posted?'Submit score':'High scores',m,342,172,37)
    add('home','Menu',m-44,379,84,37)
    add('skins','Skins',m+44,379,84,37)
  } else {
    add('pause','Pause',m+86,28,44,48)
    if(approach||phase==='air') {
      add('go',r.actionLabel,m,428,206,56)
      tricks.forEach(({name},i)=>add(i,name,m-75+50*i,367,50,54))
    }
  }
}
window.addEventListener('pointerup',e=>release(e.pointerId))
window.addEventListener('pointercancel',e=>release(e.pointerId,true))
main.addEventListener('lostpointercapture',e=>release(e.pointerId,true))
window.addEventListener('contextmenu',e=>e.preventDefault())
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey) return
  const k=e.code
  if(e.repeat) {
    if(k==='Space'||k==='Enter') e.preventDefault()
    return
  }
  if(k==='Tab') return
  if(k==='Enter'&&document.activeElement?.tagName==='BUTTON'&&!document.activeElement.hasAttribute('data-action')) return
  e.preventDefault()
  touch=false
  audio(sound)
  if(mode==='scores') return scores.key(k)
  if(k==='KeyL'&&(mode==='home'||(mode==='game'&&r.phase==='results'))) return act('scores')
  if(k==='KeyM') return toggle()
  if(k==='Escape'||k==='KeyP') {
    if(mode==='guide'||mode==='skins'||(mode==='game'&&r.phase==='results')) mode='home'
    else pause()
    return
  }
  if(k==='KeyH'&&mode==='home') return act('guide')
  if(k==='KeyK'&&(mode==='home'||(mode==='game'&&r.phase==='results'))) return act('skins')
  if(mode==='skins') {
    if(k==='ArrowLeft') act('prev')
    if(k==='ArrowRight') act('next')
    if(k==='Enter'||k==='Space') act(preview===skin?'start':'equip',k)
    return
  }
  if(k==='Enter'||k==='Space') {
    if(mode==='guide') return act('home')
    if(mode==='pause') return act('pause')
    if(mode==='home'||r.phase==='results') return act('start',k)
    press(k)
  }
  if(mode==='game') {
    const i=tricks.findIndex(trick=>k==='Key'+trick.key)
    if(i>=0) r.trick(i)
  }
})
window.addEventListener('keyup',e=>{
  if(e.code==='Space'||e.code==='Enter') release(e.code)
})
function blur(){
  if(mode==='game'&&['ski','air'].includes(r.phase)) pause()
  last=lastDraw=0
}
window.addEventListener('blur',blur)
document.addEventListener('visibilitychange',()=>{if(document.hidden) blur()})
function frame(now) {
  const dt=last?Math.min(.1,(now-last)/1000):0
  last=now
  if(mode!=='pause') t+=dt
  // Process input and movement at the display cadence even on frames
  // where we can skip the canvas upload. Keep active play at 60–90 Hz
  // on common 60/90/120/144/165 Hz screens.
  if(mode==='game') r.advance(dt)
  const active=mode==='game'&&r.phase!=='ready'&&r.phase!=='results'
  if(lastDraw&&now>lastDraw&&now-lastDraw<(active?10.5:30)&&layout) {
    requestAnimationFrame(frame)
    return
  }
  lastDraw=now
  motionSound(mode==='game'?r:null)
  if(t>expires) message=''
  const c=render.ctx,w=c.canvas.width,m=w/2
  const menu=mode==='home'||mode==='guide'||mode==='skins'||mode==='scores'
  const view=menu?null:courseView(r,w)
  world(render,t,menu?0:view.sky,menu?Math.sin(t*.29)*10:r.travel,menu,view?.rise)
  if(menu) {
    snow(c,t)
    lights(render,t)
    if(mode==='home') title(render,t,hero,best,skin)
    else if(mode==='scores') scores.draw(c,t)
    else if(mode==='skins') wardrobe(c,t,hero,best,skin,preview)
    else guide(c,touch)
  } else {
    if(mode!=='pause') course(render,t,r,touch,message,record,skier,view)
    if(mode==='pause') {
      sheet(c,'PAUSED')
      text(c,'ALTITUDE',m,146,1,ice)
      text(c,Math.floor(r.height)+' M',m,164,2)
      button(c,m,235,162,36,'RESUME','yellow')
      button(c,m,295,162,36,'RESTART')
      button(c,m,355,162,36,'MENU')
    }
  }
  if(mode!=='game') audioIcon(c,w-25,25,!sound)
  controls()
  render.present()
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
