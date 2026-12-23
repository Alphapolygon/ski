import {box,disc,line,star,panel,text,ice,gold,ink} from './pixels.js'
import {button,snow,sheet} from './ui.js'
import {tricks,lip,maxSpeed} from './run.js'
import {spray,wind} from './effects.js'
import {skierPose} from './skier.js'
import {drawSnow} from './snow.js'
import {gift} from './holiday.js'
import {finishArea} from './village.js'
import {sectionLength} from './terrain.js'
import {surface} from './renderer.js'

const tower=surface(34,112)
for(let i=0;i<5;i++){
  line(tower,9,23+17*i,23,40+17*i,'#252356',2)
  line(tower,9,40+17*i,23,23+17*i,'#252356',2)
}
for(const x of [8,23]) {
  box(tower,x,19,3,94,ink)
  box(tower,x,20,1,94,'#787eba')
}
panel(tower,0,0,34,25,ink,3)
for(let i=0;i<3;i++)for(let j=0;j<2;j++){
  disc(tower,7+i*10,7+j*10,4,'#ffb22a')
  disc(tower,7+i*10,7+j*10,3,'#ffffe4')
}
function lamp(render,x,y,s) {
  render.ctx.drawImage(tower.canvas,Math.round(x-17*s),Math.round(y-107*s),Math.round(34*s),Math.round(112*s))
  render.light(x,y-95*s,128*s,.48,.32,.11)
}
function speedometer(c,r,x) {
  const full=r.rampSpeed===maxSpeed
  const readout=String(Math.floor(r.rampSpeed)).padStart(3,'0')
  const label=r.inJumpZone?'JUMP':r.tucking?'TUCK':r.pushes?'SKATE':'SPEED'
  text(c,readout,x+33,15,3,full?gold:'white')
  text(c,'KM/H',x+33,39,1,ice)
  text(c,label,x+65,17,1,r.inJumpZone?gold:ice,'left')
  if(full) text(c,'MAX',x+149,17,1,gold,'right')
  const filled=Math.floor(15*r.rampSpeed/maxSpeed)
  for(let i=0;i<15;i++){
    const h=7+Math.floor(i*.7),left=x+65+i*6
    const color=i<6?'#38eeef':i<10?'#3eff9c':i<13?gold:'#ff605a'
    box(c,left,45-h,5,h,i<filled?color:'#303968')
    if(i<filled) box(c,left,45-h,5,2,'#fffada')
  }
}
function controls(c,r,touch,m,skier) {
  const air=r.phase==='air'
  if(!air&&r.phase!=='ready'&&r.phase!=='ski') return
  const label=r.actionLabel.toUpperCase()
  const down=air?r.brace!==null:r.pressedAt!==null
  if(r.phase==='ready'){
    text(c,touch?'TAP SKATE FOR SPEED':'TAP SKATE OR SPACE FOR SPEED',m,358,1,ice,'center','outline')
    text(c,'HOLD AND RELEASE ON GOLD',m,374,1,gold,'center','outline')
  }
  button(c,m,428,194,44,label,air||r.inJumpZone?'yellow':'teal','',down)
  if(!air) return
  for(let i=0;i<tricks.length;i++) {
    const x=m-75+i*50,active=r.active===i
    button(c,x,367,43,41,'',active?'pink':'blue','',active)
    if(touch) {
      c.save()
      c.translate(x,360+(active?2:0))
      c.scale(.31,.31)
      skier(c,tricks[i].name.toLowerCase(),[3,3,4,5][i],0,0)
      c.restore()
    } else text(c,tricks[i].key,x,354+(active?2:0),2)
    text(c,tricks[i].name,x,374+(active?2:0),1)
  }
}
function sleigh(c,x,y) {
  for(let i=0;i<6;i++) star(c,x+25+i*7,y+6+Math.sin(i*9)*5,i%3,gold)
  for(const s of [-1,1]) box(c,x+s*10,y,3,11,gold)
  line(c,x-24,y+10,x+20,y+10,gold,2)
  line(c,x-24,y+10,x-28,y+6,gold,2)
  gift(c,x+9,y-12,'#07be8a')
  gift(c,x-6,y-8,'#793cf1','#ffea58')
  panel(c,x-21,y-5,42,12,'#b20f41',4)
  panel(c,x+13,y-12,9,16,'#ea1939')
  box(c,x-22,y-5,41,4,'#ff3535')
  box(c,x-23,y-6,40,2,gold)
  star(c,x,y+1,3,gold)
}
function results(c,m,r,record) {
  sheet(c,r.result)
  const crash=r.landing==='crash'
  const rows=[
    ['PEAK',Math.floor(r.peak)+' M'],
    ['TRICKS X'+r.count,!crash&&r.trickPoints?'+'+r.trickPoints:'-'],
    ['MOON BONUS',r.moon&&!crash?'+5000':'-'],
    ['LANDING',crash?'WIPEOUT':r.landing==='perfect'?'+1500':'CLEAN']
  ]
  for(const side of [-1,1]) {
    for(let i=0;i<4;i++) for(let j=0;j<3;j++)
      box(c,m+side*79+i*4-8,94+j*4,4,4,(i+j)%2?ice:'#365097')
  }
  for(let i=0;i<rows.length;i++){
    text(c,rows[i][0],m-76,136+18*i,1,ice,'left')
    text(c,rows[i][1],m+76,136+18*i,1,'white','right')
  }
  box(c,m-76,209,152,1,'#33578b')
  if(record) for(const side of [-1,1]) star(c,m+side*40,224,4,gold)
  text(c,record?'NEW BEST!':'FINAL SCORE',m,221,1,gold)
  text(c,r.score,m,240,3)
  if(r.rewards.length) {
    const label=r.rewards.length===1?r.rewards[0].name+' UNLOCKED':r.rewards.length+' SKINS UNLOCKED'
    text(c,label,m,275,1,ice)
  } else if(r.nextSkin) text(c,r.nextSkin.name+' AT '+r.nextSkin.goal+' PTS',m,275,1,ice)
  button(c,m,305,162,27,'TRY AGAIN','yellow')
  button(c,m,342,162,27,crash||r.posted?'SCORES':'SUBMIT','blue','cup')
  button(c,m-44,379,74,27,'MENU','green')
  button(c,m+44,379,74,27,'SKINS','red')
  if(r.rewards.length) star(c,m+78,365,5,gold)
}
export function course(render,t,r,touch,msg,record,skier,view) {
  const c=render.ctx,w=c.canvas.width,m=Math.round(w/2)
  if(r.phase==='results') { results(c,m,r,record);return }
  if(view.sky<480) snow(c,t,view.sky)
  if(view.airborne) wind(c,r)
  if(view.sky>400) sleigh(c,Math.round(m+Math.min(w*.33,165)-(r.travel-lip)*.08),Math.round(108+(view.sky-795)*.83))
  finishArea(render,t,view)
  drawSnow(render,view,lamp)
  const {slope,clearance,scale:size}=view
  const airborne=r.phase==='air'
  const flatDistance=view.runout-view.knee-sectionLength
  const {pose,frame,angle,spin=0,pivot:base=26}=skierPose(r,slope,t,flatDistance)
  // Use the ski bases as the pivot when matching the landing face.
  const pivot=base*size
  const y=Math.round(view.feet-pivot*Math.cos(angle)-clearance)
  const x=Math.round(view.skierX+Math.sin(angle)*pivot)
  spray(render,r,view,x,y)
  c.save()
  c.translate(x,y)
  c.scale(1.2*size,1.2*size)
  skier(c,pose,frame,0,0,angle+spin)
  c.restore()
  panel(c,m-103,10,160,40,ink,4)
  if(r.phase==='ready'||r.phase==='ski') speedometer(c,r,m-103)
  else {
    text(c,'SCORE',m-94,17,1,ice,'left')
    text(c,String(r.score).padStart(6,'0'),m-94,29,2,'white','left')
    text(c,'ALT M',m+16,17,1,gold)
    const height=String(Math.floor(r.height))
    for(let i=0;i<height.length;i++) text(c,height[i],m+16+(i-(height.length-1)/2)*13,29,2)
  }
  panel(c,m+69,10,34,36,ink)
  for(const dx of [80,89]) box(c,m+dx,21,5,14,'white')
  if(airborne) {
    const elapsed=r.time-r.lastTrickAt
    if(r.move) {
      text(c,r.move.name,m,56,2,r.move.sequence?ice:gold,'center','outline')
    } else if(elapsed<.65) {
      const points=r.combo*r.last.points
      const prefix=r.combo>1?'X'+r.combo+' ':''
      text(c,prefix+'+'+points,m,58-Math.min(4,elapsed*24),2,'#83ffaf','center','outline')
    } else if(r.combo>1) text(c,'X'+r.combo+' COMBO',m,56,2,gold,'center','outline')
  }
  if(msg) text(c,msg,m,airborne?264:83,2,gold,'center','outline')
  controls(c,r,touch,m,skier)
}
