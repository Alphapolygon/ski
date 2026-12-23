import {box,clamp,disc,line,mod,star,random,panel,text,ice,gold,ink} from './pixels.js'
import {button,snow,sheet} from './ui.js'
import {tricks,lip,landingSlope} from './run.js'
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
function lamp(render,x,y) {
  render.ctx.drawImage(tower.canvas,Math.round(x)-17,Math.round(y)-107)
  render.light(x,y-95,128,.48,.32,.11)
}
function rampY(z) {
  if(z<-140) return 48+(z+140)*.55
  if(z<-68) return 48+(z+140)*.55-(z+140)**2*.55/144
  return 67.8-(z+68)**2*67.8/(68*68)
}
function supports(c,lip,yAt) {
  const h=c.canvas.height
  for(let n=0;n<14;n++) {
    const x=lip-14-86*n
    const top=yAt(x)+27
    for(let y=top;y<h;y+=82) {
      for(const s of [-1,1]) {
        const start=s<0?x-86:x
        line(c,start,y,start-s*86,y+82,ink,8)
        line(c,start+2,y+2,start-s*86+2,y+84,'#344582',3)
      }
    }
    box(c,x-6,top,15,h-top,ink)
    box(c,x-4,top,4,h-top,'#40559a')
    for(let y=top+20;y<h;y+=82) {
      panel(c,x-8,y,19,10,'#202d6c',2)
      box(c,x-5,y+4,3,2,'#829adb')
    }
  }
}

function snowpack(c,x,y,z,height) {
  const d=Math.round(4*Math.sin(z*.042)+2*Math.sin(z*.081))
  box(c,x,y,1,height,'#16205b')
  box(c,x,y,1,46+d,'#304d9b')
  box(c,x,y,1,29+d,'#6686d8')
  box(c,x,y,1,16+d*.5,'#a1d6ff')
  box(c,x,y,1,7,'#f8feff')
  if(mod(z,19)<9) box(c,x,y+9,1,2,'#6fa7ec')
}

// Cache the whole inrun in world coordinates. Only its origin and lamp
// positions need updating while the camera follows the skier.
const rampWidth=1112,rampTop=500
function makeRamp() {
  const lip=rampWidth,c=surface(lip+28,800)
  const yAt=x=>Math.round(rampTop+rampY(x-lip))
  supports(c,lip,yAt)
  for(let x=0;x<=lip;x++) {
    const y=yAt(x)
    snowpack(c,x,y,x,57)
    if(x>lip-80) {
      box(c,x,y+38,1,19,ink)
      box(c,x,y+26,1,13,mod(x-lip+y*.5,20)<10?'#ff3e59':'#fff3cf')
    }
  }
  for(let i=0;i<24;i++) {
    const x=lip-100-i*42,y=yAt(x)+39
    for(let j=0;j<2;j++) {
      const dx=j*7
      line(c,x+dx,y-6,x+dx+5,y,ice,2)
      line(c,x+dx+5,y,x+dx,y+6,ice,2)
    }
  }
  for(let i=0;i<68;i++){
    const x=lip-16*i-5,y=yAt(x)+56
    const color=['#f94264','#ffd736','#19faad','#fffdea'][i%4]
    box(c,x-1,y,2,6,ink)
    disc(c,x,y+7,5,color+'40')
    disc(c,x,y+7,3,color)
    box(c,x,y+5,2,2,'#fffbd9')
  }
  box(c,lip-6,rampTop-59,2,60,ink)
  for(let j=0;j<28;j++) box(c,lip-4+j,rampTop-58+Math.floor(j/3),1,19-Math.floor(j/1.5),'#ff3455')
  box(c,lip-6,rampTop-60,2,26,'#fffada')
  return c.canvas
}
const ramp=makeRamp()
function track(render,run,m) {
  const c=render.ctx,w=c.canvas.width
  const onRamp=run.phase==='ready'||run.phase==='ski'
  const distance=lip-run.travel
  const edge=Math.round(m+distance-(onRamp?0:run.time*80))
  if(onRamp||run.phase==='air'&&edge>-28) {
    const y=Math.round(268+(onRamp?-rampY(-distance):run.height*1.6))
    if(y<740) {
      for(let i=0;i<7;i++) {
        const x=edge-99-i*154
        if(x>-20&&x<w+20) lamp(render,x,y+rampY(x-edge))
      }
      c.drawImage(ramp,edge-rampWidth,y-rampTop)
    }
  }
  if(onRamp) return Math.atan((rampY(2-distance)-rampY(-2-distance))/4)
  // Keep the landing hill visible behind the controls on fast descents.
  // Slope position follows distance travelled. Trick impulses must never
  // move a visible piece of the course backwards.
  const flying=run.phase==='air'
  const ground=268+run.height*.46+(flying?380*clamp(1+run.speed/75)**2:0)
  if(ground>710) return landingSlope
  const first=Math.max(0,Math.round(m+86-(run.travel-lip)))
  const landing=x=>Math.round(ground+Math.tan(landingSlope)*(x-m))
  for(let x=mod(120-run.travel,208);x<w+18;x+=208) {
    if(x>=first) lamp(render,x,landing(x))
  }
  for(let x=first;x<w;x++){
    const y=landing(x)
    if(y<480) snowpack(c,x,y,x+run.travel,480-y)
  }
  return landingSlope
}
function controls(c,r,touch,m,skier) {
  const air=r.phase==='air'
  if(!air&&r.phase!=='ready'&&r.phase!=='ski') return
  const label=air?(touch?'LAND':'SPACE'):(touch?'HOLD TO SKI':'HOLD SPACE')
  const down=air?r.brace!==null:r.phase==='ski'&&r.release===null
  button(c,m,428,194,44,label,'yellow','',down)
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
export function course(render,t,r,touch,msg,record,skier) {
  const c=render.ctx,w=c.canvas.width,m=Math.round(w/2)
  if(r.phase==='results') { results(c,m,r,record);return }
  if(r.height<230) snow(c,t,r.height)
  if(r.height>400) sleigh(c,Math.round(m+176-mod(r.travel*.21,390)),Math.round(108+(r.height-795)*.83))
  const slope=track(render,r,m)
  const airborne=r.phase==='air'
  const finished=['finish','results'].includes(r.phase)
  const crashed=r.result==='CRASH'
  const lift=clamp(r.height/104)
  const y=Math.round(241-lift*37+(crashed?13:airborne?0:24*(1-Math.cos(slope))))
  const x=Math.round(m+(airborne?0:Math.sin(slope)*24))
  let pose=r.phase==='ski'&&r.release===null?'tuck':finished?crashed?'crash':'land':'ski'
  let frame=Math.floor(t*11)%8
  if(airborne) {
    pose=r.active>=0?tricks[r.active].name.toLowerCase():r.brace!==null?'land':'air'
    if(r.active>=0) frame=Math.min(7,Math.floor(r.age/tricks[r.active].time*8))
  }
  if(r.phase!=='ready' && !crashed) {
    const b=r.active>=0
    for(const [a,d,z] of powder) {
      const p=mod(t*1.6+a,1)
      const dx=p*(airborne?72:44)
      const dy=p*(airborne?r.speed*.105:-19)+p*(d-.5)*36
      box(c,x-9-dx,y+17+dy,z*2+1,z*2+1,b?(a<.45?gold:'#ff7796'):'#aafaff')
    }
    if(b) render.light(x-18,y+12,88,.23,.09,.04)
  }
  c.save()
  c.translate(x,y)
  c.scale(1.2,1.2)
  skier(c,pose,frame,0,0,airborne?r.pitch:crashed?0:slope)
  c.restore()
  panel(c,m-103,10,160,40,ink,4)
  text(c,'SCORE',m-94,17,1,ice,'left')
  text(c,String(r.score).padStart(6,'0'),m-94,29,2,'white','left')
  text(c,'ALT M',m+16,17,1,gold)
  // Reuse the ten digit glyphs throughout the flight.
  const height=String(Math.floor(r.height))
  for(let i=0;i<height.length;i++) text(c,height[i],m+16+(i-(height.length-1)/2)*13,29,2)
  panel(c,m+69,10,34,36,ink)
  for(const dx of [80,89]) box(c,m+dx,21,5,14,'white')
  if(airborne) {
    if(r.active>=0) text(c,tricks[r.active].name,m,121,2,gold,'center','outline')
    if(r.combo>1) text(c,'X'+r.combo+' COMBO',m,61,2,gold,'center','outline')
  }
  if(msg) text(c,msg,m,83,2,gold,'center','outline')
  controls(c,r,touch,m,skier)
}
