import {box,clamp,disc,line,mod,star,random,panel,text,ice,gold,ink} from './pixels.js'
import {button,snow,sheet} from './ui.js'
import {tricks,lip,maxSpeed} from './run.js'
import {rampY,takeoffGrade} from './terrain.js'
import {drawSnow} from './snow.js'
import {gift} from './holiday.js'
import {surface} from './renderer.js'

const rand=random(31)
const powder=Array.from({length:72},()=>[rand(),rand(),rand()])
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
  const rows=[['PEAK',Math.floor(r.peak)+' M'],['TRICKS',r.count],['MOON BONUS',r.moon&&r.landing!=='crash'?'+5000':'-'],['LANDING',r.landing==='crash'?'WIPEOUT':r.landing==='perfect'?'+1500':'CLEAN']]
  for(let i=0;i<rows.length;i++){
    text(c,rows[i][0],m-76,136+18*i,1,ice,'left')
    text(c,rows[i][1],m+76,136+18*i,1,'white','right')
  }
  text(c,record?'NEW BEST!':'FINAL SCORE',m,221,1,gold)
  text(c,r.score,m,240,3)
  if(r.rewards.length) {
    const label=r.rewards.length===1?r.rewards[0].name+' UNLOCKED':r.rewards.length+' SKINS UNLOCKED'
    text(c,label,m,275,1,ice)
  } else if(r.nextSkin) text(c,r.nextSkin.name+' AT '+r.nextSkin.goal+' PTS',m,275,1,ice)
  button(c,m,313,162,32,'TRY AGAIN','yellow')
  button(c,m-44,365,74,31,'MENU','green')
  button(c,m+44,365,74,31,'SKINS','red')
  if(r.rewards.length) star(c,m+78,350,5,gold)
}
export function course(render,t,r,touch,msg,record,skier,view) {
  const c=render.ctx,w=c.canvas.width,m=Math.round(w/2)
  if(r.phase==='results') { results(c,m,r,record);return }
  if(view.sky<480) snow(c,t,view.sky)
  if(view.sky>400) sleigh(c,Math.round(m+Math.min(w*.33,165)-(r.travel-lip)*.08),Math.round(108+(view.sky-795)*.83))
  drawSnow(render,view,lamp)
  const {slope,clearance,scale:size}=view
  const airborne=r.phase==='air'
  const finished=r.phase==='finish'
  const crashed=r.result==='CRASH'
  const z=r.travel-lip
  const leaving=airborne&&r.active<0&&r.brace===null?clamp(1-r.time/.22):0
  const angle=airborne?r.pitch-Math.atan(takeoffGrade)*leaving**2:slope
  // Use the ski bases as the pivot when matching the landing face.
  const pivot=(crashed?12:26)*size
  const y=Math.round(view.feet-pivot*Math.cos(angle)-clearance)
  const x=Math.round(view.skierX+Math.sin(angle)*pivot)
  let pose=r.tucking?'tuck':finished?crashed?'crash':'land':'ski'
  let frame=Math.floor(t*11)%8
  const stroke=(r.time-r.lastPush)/.18
  if(r.phase==='ski'&&!r.tucking&&stroke<1){
    pose=r.pushes%2?'pushL':'pushR'
    frame=Math.floor(stroke*8)
  }
  if(airborne) {
    pose=r.move?r.move.pose??r.move.name.toLowerCase():r.brace!==null?'land':'air'
    if(r.move) frame=Math.min(7,Math.floor(r.age/r.move.time*8))
  }
  if(r.phase!=='ready' && !crashed) {
    // Kick powder off the ski tails, following the snow through the bend.
    const tailX=airborne?x-9:view.skierX-28*Math.cos(slope)
    const grade=Math.tan(slope)
    const tailY=airborne?y+17*size:view.feet-2+(finished?-28*Math.sin(slope):rampY(z-28*Math.cos(slope))-rampY(z))
    const drift=airborne?r.speed*.105:-19-44*grade
    const spray=r.phase==='ski'?Math.min(1,r.rampSpeed/maxSpeed+.5*Math.max(0,1-stroke)):1
    for(const [a,d,z] of powder) {
      if(z>spray) continue
      const p=mod(t*1.6+a,1)
      const dx=p*(airborne?72:44)
      const dy=p*(drift+(d-.5)*36)
      box(c,tailX-dx,tailY+dy,z*2+1,z*2+1,r.move?(a<.45?gold:'#ff7796'):'#aafaff')
    }
    if(r.move) render.light(x-18,y+12,88,.23,.09,.04)
    if(r.move?.sequence) {
      const progress=r.age/r.move.time
      const radius=48*size*Math.sin(Math.PI*progress)
      for(let i=0;i<8;i++){
        const a=(progress+i/8)*Math.PI*2
        star(c,x+radius*Math.cos(a),y+radius*Math.sin(a),i%2?2:4,i%2?ice:gold)
      }
    }
  }
  c.save()
  c.translate(x,y)
  c.scale(1.2*size,1.2*size)
  skier(c,pose,frame,0,0,angle)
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
    const multiplier=r.combo>1?'X'+r.combo+' ':''
    if(r.move||multiplier) text(c,multiplier+(r.move?.name??'COMBO'),m,61,2,r.move?.sequence?ice:gold,'center','outline')
  }
  if(msg) text(c,msg,m,airborne?264:83,2,gold,'center','outline')
  controls(c,r,touch,m,skier)
}
